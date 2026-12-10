import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ZodType } from 'zod';
import { AgentKey } from '../../agent-config/constants/canonical-agents';
import { AiExecutionLogRepository } from '../../agent-config/repositories/ai-execution-log.repository';
import { AiExecutionStatus } from '../../agent-config/schemas/models/agent-config.interface';
import {
  AgentRuntimeConfigService,
  ResolveRuntimeAgentContext,
} from '../../agent-config/services/agent-runtime-config.service';
import { LlmClientError, LlmSchemaValidationError } from '../errors/llm.errors';
import { LlmClientPort, LlmProviderType } from '../ports/llm-client.port';

export interface ExecuteStructuredAgentParams<T> {
  agentKey: AgentKey;
  taskDescription: string;
  userContext: Record<string, unknown>;
  outputContractDescription: string;
  outputSchema: ZodType<T>;
  telemetry?: ResolveRuntimeAgentContext;
  fallbackStub: () => Promise<T>;
}

const GENERIC_AI_UNAVAILABLE_MESSAGE =
  'Serviço de IA temporariamente indisponível.';

@Injectable()
export class AgentLlmExecutorService {
  private readonly logger = new Logger(AgentLlmExecutorService.name);

  constructor(
    private readonly runtimeConfigService: AgentRuntimeConfigService,
    private readonly llmClient: LlmClientPort,
    private readonly aiExecutionLogRepo: AiExecutionLogRepository,
  ) {}

  private extractJsonString(rawContent: string): string {
    const trimmed = rawContent.trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fenceMatch && fenceMatch[1]) {
      return fenceMatch[1].trim();
    }
    return trimmed;
  }

  private buildUserPrompt(
    taskDescription: string,
    userContext: Record<string, unknown>,
    outputContractDescription: string,
  ): string {
    return [
      '### TAREFA',
      taskDescription.trim(),
      '',
      '### CONTEXTO DA EMPRESA / MARCA / PROJETO (JSON)',
      JSON.stringify(userContext),
      '',
      '### CONTRATO DE SAÍDA OBRIGATÓRIO (JSON VÁLIDO)',
      outputContractDescription.trim(),
      'Responda exclusivamente com um objeto JSON válido, sem markdown ou texto fora do JSON.',
    ].join('\n');
  }

  private async safeWriteExecutionLog(params: {
    telemetry?: ResolveRuntimeAgentContext;
    agentKey: AgentKey;
    versionNumber: number | null;
    provider?: LlmProviderType;
    model?: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    latencyMs: number;
    status: AiExecutionStatus;
    errorCode?: string;
  }): Promise<void> {
    try {
      await this.aiExecutionLogRepo.create({
        companyId: params.telemetry?.companyId,
        brandId: params.telemetry?.brandId,
        projectId: params.telemetry?.projectId,
        triggeredByUserId: params.telemetry?.userId,
        agentKey: params.agentKey,
        versionNumber: params.versionNumber,
        executionMode: 'llm',
        provider: params.provider,
        model: params.model,
        promptTokens: params.promptTokens,
        completionTokens: params.completionTokens,
        totalTokens: params.totalTokens,
        latencyMs: params.latencyMs,
        status: params.status,
        errorCode: params.errorCode,
      });
    } catch {
      this.logger.warn(
        `Falha ao gravar telemetria de execução (${params.status}) para ${params.agentKey}.`,
      );
    }
  }

  async executeStructured<T>(
    params: ExecuteStructuredAgentParams<T>,
  ): Promise<T> {
    const decision = await this.runtimeConfigService.resolveExecutionDecision(
      params.agentKey,
      params.telemetry,
    );

    if (decision.mode === 'stub') {
      return params.fallbackStub();
    }

    const { config } = decision;
    const userPrompt = this.buildUserPrompt(
      params.taskDescription,
      params.userContext,
      params.outputContractDescription,
    );

    const startedAt = Date.now();
    let provider: LlmProviderType | undefined;
    let model = config.llmParams?.model;
    let promptTokens: number | undefined;
    let completionTokens: number | undefined;
    let totalTokens: number | undefined;

    try {
      const response = await this.llmClient.completeJson({
        systemPrompt: config.systemPrompt,
        userPrompt,
        model: config.llmParams?.model,
        temperature: config.llmParams?.temperature,
        maxTokens: config.llmParams?.maxTokens,
      });

      provider = response.provider;
      model = response.model;
      promptTokens = response.promptTokens;
      completionTokens = response.completionTokens;
      totalTokens = response.totalTokens;

      const jsonText = this.extractJsonString(response.content);
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(jsonText);
      } catch {
        throw new LlmSchemaValidationError(
          'JSON inválido retornado pelo modelo.',
        );
      }

      const validation = params.outputSchema.safeParse(parsedJson);
      if (!validation.success) {
        throw new LlmSchemaValidationError();
      }

      await this.safeWriteExecutionLog({
        telemetry: params.telemetry,
        agentKey: params.agentKey,
        versionNumber: config.versionNumber,
        provider,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs: response.latencyMs,
        status: 'SUCCESS',
      });

      return validation.data;
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      let status: AiExecutionStatus = 'FAILED';
      let errorCode = 'LLM_EXECUTION_FAILED';

      if (error instanceof LlmClientError) {
        errorCode = error.errorCode;
        if (error.errorCode === 'LLM_TIMEOUT') {
          status = 'TIMEOUT';
        } else if (error.errorCode === 'LLM_SCHEMA_INVALID') {
          status = 'SCHEMA_INVALID';
        }
      }

      this.logger.error(
        `Falha na execução LLM de "${params.agentKey}" v${config.versionNumber}: ${errorCode}`,
      );

      await this.safeWriteExecutionLog({
        telemetry: params.telemetry,
        agentKey: params.agentKey,
        versionNumber: config.versionNumber,
        provider,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs,
        status,
        errorCode,
      });

      throw new ServiceUnavailableException(GENERIC_AI_UNAVAILABLE_MESSAGE);
    }
  }
}
