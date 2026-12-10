import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrganizationService } from '../../organization/services/organization.service';
import { AgentKey } from '../constants/canonical-agents';
import { buildAgentSecretAad } from '../crypto/agent-secret-aad.util';
import { SecretsCipherPort } from '../crypto/secrets-cipher.port';
import { AgentConfigVersionRepository } from '../repositories/agent-config-version.repository';
import { AgentConfigRepository } from '../repositories/agent-config.repository';
import { AiExecutionLogRepository } from '../repositories/ai-execution-log.repository';
import { ResolvedAgentRuntimeConfig } from '../schemas/models/agent-config.interface';

export interface ResolveRuntimeAgentContext {
  companyId?: string;
  brandId?: string;
  projectId?: string;
  userId?: string;
}

export type AgentExecutionDecision =
  { mode: 'stub' } | { mode: 'llm'; config: ResolvedAgentRuntimeConfig };

const GENERIC_AI_UNAVAILABLE_MESSAGE =
  'Serviço de IA temporariamente indisponível.';

@Injectable()
export class AgentRuntimeConfigService {
  private readonly logger = new Logger(AgentRuntimeConfigService.name);

  constructor(
    private readonly organizationService: OrganizationService,
    private readonly agentConfigRepo: AgentConfigRepository,
    private readonly versionRepo: AgentConfigVersionRepository,
    private readonly aiExecutionLogRepo: AiExecutionLogRepository,
    private readonly secretsCipher: SecretsCipherPort,
    private readonly configService: ConfigService,
  ) {}

  isLlmExecutionEnabled(): boolean {
    const raw =
      this.configService?.get<string>('LLM_EXECUTION_ENABLED') ??
      process.env.LLM_EXECUTION_ENABLED;
    return (
      String(raw || '')
        .trim()
        .toLowerCase() === 'true'
    );
  }

  private async logBlockedExecution(
    agentKey: AgentKey,
    versionNumber: number | null,
    errorCode: string,
    context?: ResolveRuntimeAgentContext,
  ): Promise<void> {
    try {
      await this.aiExecutionLogRepo.create({
        companyId: context?.companyId,
        brandId: context?.brandId,
        projectId: context?.projectId,
        triggeredByUserId: context?.userId,
        agentKey,
        versionNumber,
        executionMode: 'llm',
        latencyMs: 0,
        status: 'BLOCKED_UNCONFIGURED',
        errorCode,
      });
    } catch {
      this.logger.warn(
        `Falha ao gravar AiExecutionLog (${errorCode}) para ${agentKey}.`,
      );
    }
  }

  async resolveExecutionDecision(
    agentKey: AgentKey,
    context?: ResolveRuntimeAgentContext,
  ): Promise<AgentExecutionDecision> {
    if (!this.isLlmExecutionEnabled()) {
      return { mode: 'stub' };
    }

    const startedOrg =
      await this.organizationService.getCanonicalAltaireOrganization();
    const organizationId = String(startedOrg._id);

    const config = await this.agentConfigRepo.findGlobalByOrgAndKey(
      organizationId,
      agentKey,
    );

    if (!config || config.llmExecutionMode !== 'llm') {
      return { mode: 'stub' };
    }

    const resolved = await this.resolveActiveAgent(agentKey, context);
    return { mode: 'llm', config: resolved };
  }

  async resolveActiveAgent(
    agentKey: AgentKey,
    context?: ResolveRuntimeAgentContext,
  ): Promise<ResolvedAgentRuntimeConfig> {
    const startedOrg =
      await this.organizationService.getCanonicalAltaireOrganization();
    const organizationId = String(startedOrg._id);

    const config = await this.agentConfigRepo.findGlobalByOrgAndKey(
      organizationId,
      agentKey,
    );

    if (!config || !config.isActive || !config.publishedVersionId) {
      await this.logBlockedExecution(
        agentKey,
        config?.publishedVersionNumber ?? null,
        !config
          ? 'AGENT_NOT_FOUND'
          : !config.isActive
            ? 'AGENT_INACTIVE'
            : 'AGENT_UNPUBLISHED',
        context,
      );
      throw new ServiceUnavailableException(GENERIC_AI_UNAVAILABLE_MESSAGE);
    }

    const version = await this.versionRepo.findById(config.publishedVersionId);
    if (!version || !version.encryptedInstructions) {
      await this.logBlockedExecution(
        agentKey,
        config.publishedVersionNumber ?? null,
        'PUBLISHED_VERSION_MISSING',
        context,
      );
      throw new ServiceUnavailableException(GENERIC_AI_UNAVAILABLE_MESSAGE);
    }

    const aad = buildAgentSecretAad({
      organizationId,
      agentKey,
      recordType: 'version',
      versionNumber: version.versionNumber,
    });

    try {
      const systemPrompt = this.secretsCipher.decrypt(
        version.encryptedInstructions,
        aad,
      );

      return {
        agentKey,
        versionNumber: version.versionNumber,
        systemPrompt,
        llmParams: version.llmParams ?? config.publishedLlmParams,
        llmExecutionMode: config.llmExecutionMode || 'stub',
      };
    } catch {
      this.logger.error(
        `Falha de descriptografia para o agente "${agentKey}" v${version.versionNumber}.`,
      );
      await this.logBlockedExecution(
        agentKey,
        version.versionNumber,
        'DECRYPTION_FAILED',
        context,
      );
      throw new ServiceUnavailableException(GENERIC_AI_UNAVAILABLE_MESSAGE);
    }
  }
}
