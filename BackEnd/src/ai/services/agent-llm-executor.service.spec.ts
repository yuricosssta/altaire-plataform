import { ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import { AiExecutionLogRepository } from '../../agent-config/repositories/ai-execution-log.repository';
import { AgentRuntimeConfigService } from '../../agent-config/services/agent-runtime-config.service';
import { LlmTimeoutError } from '../errors/llm.errors';
import { LlmClientPort } from '../ports/llm-client.port';
import { AgentLlmExecutorService } from './agent-llm-executor.service';

describe('AgentLlmExecutorService', () => {
  const outputSchema = z.object({
    title: z.string().min(1),
    count: z.number().int().positive(),
  });

  let runtimeConfigService: { resolveExecutionDecision: jest.Mock };
  let llmClient: { completeJson: jest.Mock };
  let aiExecutionLogRepo: { create: jest.Mock };
  let executor: AgentLlmExecutorService;

  beforeEach(() => {
    runtimeConfigService = {
      resolveExecutionDecision: jest.fn(),
    };
    llmClient = {
      completeJson: jest.fn(),
    };
    aiExecutionLogRepo = {
      create: jest.fn().mockResolvedValue({}),
    };

    executor = new AgentLlmExecutorService(
      runtimeConfigService as unknown as AgentRuntimeConfigService,
      llmClient as unknown as LlmClientPort,
      aiExecutionLogRepo as unknown as AiExecutionLogRepository,
    );
  });

  it('delegates to stub fallback without calling LLM when decision is stub', async () => {
    runtimeConfigService.resolveExecutionDecision.mockResolvedValue({
      mode: 'stub',
    });
    const fallbackStub = jest
      .fn()
      .mockResolvedValue({ title: 'Stub output', count: 3 });

    const result = await executor.executeStructured({
      agentKey: 'theme_generator',
      taskDescription: 'Gerar temas',
      userContext: { niche: 'Tech' },
      outputContractDescription: '{ title, count }',
      outputSchema,
      fallbackStub,
    });

    expect(result).toEqual({ title: 'Stub output', count: 3 });
    expect(fallbackStub).toHaveBeenCalledTimes(1);
    expect(llmClient.completeJson).not.toHaveBeenCalled();
  });

  it('executes LLM, parses fenced JSON, validates with Zod, and logs telemetry without storing prompt', async () => {
    const secretPrompt = 'INSTRUCAO_SECRETA_ALTAIRE_NAO_VAZAR';
    runtimeConfigService.resolveExecutionDecision.mockResolvedValue({
      mode: 'llm',
      config: {
        agentKey: 'theme_generator',
        versionNumber: 4,
        systemPrompt: secretPrompt,
        llmParams: { model: 'openai/gpt-4o-mini', temperature: 0.4 },
        llmExecutionMode: 'llm',
      },
    });

    llmClient.completeJson.mockResolvedValue({
      content: '```json\n{"title":"Tema validado","count":5}\n```',
      provider: 'openrouter',
      model: 'openai/gpt-4o-mini',
      promptTokens: 300,
      completionTokens: 50,
      totalTokens: 350,
      latencyMs: 820,
    });

    const result = await executor.executeStructured({
      agentKey: 'theme_generator',
      taskDescription: 'Gerar temas',
      userContext: { niche: 'Saúde' },
      outputContractDescription: '{ title, count }',
      outputSchema,
      telemetry: {
        companyId: '507f1f77bcf86cd799439011',
        projectId: '507f1f77bcf86cd799439022',
        userId: '507f1f77bcf86cd799439033',
      },
      fallbackStub: jest.fn(),
    });

    expect(result).toEqual({ title: 'Tema validado', count: 5 });
    expect(llmClient.completeJson).toHaveBeenCalledWith(
      expect.objectContaining({
        systemPrompt: secretPrompt,
        model: 'openai/gpt-4o-mini',
        temperature: 0.4,
      }),
    );

    const loggedPayload = aiExecutionLogRepo.create.mock.calls[0][0];
    expect(loggedPayload).toMatchObject({
      agentKey: 'theme_generator',
      versionNumber: 4,
      provider: 'openrouter',
      totalTokens: 350,
      latencyMs: 820,
      status: 'SUCCESS',
    });
    expect(JSON.stringify(loggedPayload)).not.toContain(secretPrompt);
  });

  it('fails closed with SCHEMA_INVALID log when model returns invalid JSON or mismatched schema', async () => {
    runtimeConfigService.resolveExecutionDecision.mockResolvedValue({
      mode: 'llm',
      config: {
        agentKey: 'icp_extractor',
        versionNumber: 1,
        systemPrompt: 'SECRET',
        llmExecutionMode: 'llm',
      },
    });

    llmClient.completeJson.mockResolvedValue({
      content: '{"title":"","count":-2}',
      provider: 'openrouter',
      model: 'openai/gpt-4o-mini',
      latencyMs: 500,
    });

    await expect(
      executor.executeStructured({
        agentKey: 'icp_extractor',
        taskDescription: 'Extrair ICP',
        userContext: {},
        outputContractDescription: '{ title, count }',
        outputSchema,
        fallbackStub: jest.fn(),
      }),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(aiExecutionLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        agentKey: 'icp_extractor',
        status: 'SCHEMA_INVALID',
        errorCode: 'LLM_SCHEMA_INVALID',
      }),
    );
  });

  it('fails closed with TIMEOUT log when provider times out', async () => {
    runtimeConfigService.resolveExecutionDecision.mockResolvedValue({
      mode: 'llm',
      config: {
        agentKey: 'script_writer',
        versionNumber: 2,
        systemPrompt: 'SECRET',
        llmExecutionMode: 'llm',
      },
    });
    llmClient.completeJson.mockRejectedValue(new LlmTimeoutError());

    await expect(
      executor.executeStructured({
        agentKey: 'script_writer',
        taskDescription: 'Gerar roteiro',
        userContext: {},
        outputContractDescription: '{ title, count }',
        outputSchema,
        fallbackStub: jest.fn(),
      }),
    ).rejects.toThrow('Serviço de IA temporariamente indisponível.');

    expect(aiExecutionLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        agentKey: 'script_writer',
        status: 'TIMEOUT',
        errorCode: 'LLM_TIMEOUT',
      }),
    );
  });
});
