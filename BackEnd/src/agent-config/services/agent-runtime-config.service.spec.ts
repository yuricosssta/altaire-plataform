import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { OrganizationService } from '../../organization/services/organization.service';
import { AesGcmSecretsCipherService } from '../crypto/aes-gcm-secrets-cipher.service';
import { buildAgentSecretAad } from '../crypto/agent-secret-aad.util';
import { AgentConfigVersionRepository } from '../repositories/agent-config-version.repository';
import { AgentConfigRepository } from '../repositories/agent-config.repository';
import { AiExecutionLogRepository } from '../repositories/ai-execution-log.repository';
import { AgentRuntimeConfigService } from './agent-runtime-config.service';

describe('AgentRuntimeConfigService (fail-closed & rollout)', () => {
  const orgId = '507f1f77bcf86cd799439011';
  const companyId = '507f1f77bcf86cd799439022';
  const userId = '507f1f77bcf86cd799439033';

  let envMap: Record<string, string | undefined>;
  let cipher: AesGcmSecretsCipherService;
  let orgService: { getCanonicalAltaireOrganization: jest.Mock };
  let agentConfigRepo: { findGlobalByOrgAndKey: jest.Mock };
  let versionRepo: { findById: jest.Mock };
  let aiExecutionLogRepo: { create: jest.Mock };
  let configService: ConfigService;
  let service: AgentRuntimeConfigService;

  beforeEach(() => {
    const keyBase64 = randomBytes(32).toString('base64');
    envMap = {
      AGENT_CONFIG_ENCRYPTION_KEYS: `v1:${keyBase64}`,
      AGENT_CONFIG_ACTIVE_KEY_VERSION: 'v1',
      LLM_EXECUTION_ENABLED: 'true',
    };
    configService = {
      get: jest.fn((k: string) => envMap[k]),
    } as unknown as ConfigService;

    cipher = new AesGcmSecretsCipherService(configService);

    orgService = {
      getCanonicalAltaireOrganization: jest.fn().mockResolvedValue({
        _id: orgId,
        name: 'Altaire',
        slug: 'altaire',
        acronym: 'ALT',
      }),
    };
    agentConfigRepo = { findGlobalByOrgAndKey: jest.fn() };
    versionRepo = { findById: jest.fn() };
    aiExecutionLogRepo = { create: jest.fn().mockResolvedValue({}) };

    service = new AgentRuntimeConfigService(
      orgService as unknown as OrganizationService,
      agentConfigRepo as unknown as AgentConfigRepository,
      versionRepo as unknown as AgentConfigVersionRepository,
      aiExecutionLogRepo as unknown as AiExecutionLogRepository,
      cipher,
      configService,
    );
  });

  it('returns stub decision immediately when LLM_EXECUTION_ENABLED is not true', async () => {
    envMap.LLM_EXECUTION_ENABLED = 'false';

    const decision = await service.resolveExecutionDecision('theme_generator');

    expect(decision).toEqual({ mode: 'stub' });
    expect(agentConfigRepo.findGlobalByOrgAndKey).not.toHaveBeenCalled();
  });

  it('returns stub decision when agent llmExecutionMode is stub even if global flag is true', async () => {
    agentConfigRepo.findGlobalByOrgAndKey.mockResolvedValue({
      _id: 'cfg1',
      organizationId: orgId,
      agentKey: 'theme_generator',
      isActive: true,
      llmExecutionMode: 'stub',
      publishedVersionId: 'ver2',
      publishedVersionNumber: 2,
    });

    const decision = await service.resolveExecutionDecision('theme_generator');

    expect(decision).toEqual({ mode: 'stub' });
    expect(versionRepo.findById).not.toHaveBeenCalled();
  });

  it('returns llm decision with decrypted prompt when flag is true, mode is llm, and agent is active', async () => {
    const aad = buildAgentSecretAad({
      organizationId: orgId,
      agentKey: 'theme_generator',
      recordType: 'version',
      versionNumber: 2,
    });
    const encrypted = cipher.encrypt('Prompt secreto de temas', aad);

    agentConfigRepo.findGlobalByOrgAndKey.mockResolvedValue({
      _id: 'cfg1',
      organizationId: orgId,
      agentKey: 'theme_generator',
      isActive: true,
      llmExecutionMode: 'llm',
      publishedVersionId: 'ver2',
      publishedVersionNumber: 2,
    });
    versionRepo.findById.mockResolvedValue({
      _id: 'ver2',
      versionNumber: 2,
      encryptedInstructions: encrypted,
      llmParams: { model: 'openai/gpt-4o-mini', temperature: 0.5 },
    });

    const decision = await service.resolveExecutionDecision('theme_generator', {
      companyId,
      userId,
    });

    expect(decision.mode).toBe('llm');
    if (decision.mode === 'llm') {
      expect(decision.config.systemPrompt).toBe('Prompt secreto de temas');
      expect(decision.config.versionNumber).toBe(2);
      expect(decision.config.llmParams?.model).toBe('openai/gpt-4o-mini');
    }
  });

  it('fails closed when agent llmExecutionMode is llm but agent is inactive or unpublished', async () => {
    agentConfigRepo.findGlobalByOrgAndKey.mockResolvedValue({
      _id: 'cfg1',
      organizationId: orgId,
      agentKey: 'icp_extractor',
      isActive: false,
      llmExecutionMode: 'llm',
      publishedVersionId: null,
      publishedVersionNumber: null,
    });

    await expect(
      service.resolveExecutionDecision('icp_extractor', { companyId, userId }),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(aiExecutionLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        agentKey: 'icp_extractor',
        status: 'BLOCKED_UNCONFIGURED',
        errorCode: 'AGENT_INACTIVE',
      }),
    );
  });

  it('fails closed without leaking cipher details when decryption fails', async () => {
    agentConfigRepo.findGlobalByOrgAndKey.mockResolvedValue({
      _id: 'cfg1',
      organizationId: orgId,
      agentKey: 'strategic_map',
      isActive: true,
      llmExecutionMode: 'llm',
      publishedVersionId: 'ver1',
      publishedVersionNumber: 1,
    });
    versionRepo.findById.mockResolvedValue({
      _id: 'ver1',
      versionNumber: 1,
      encryptedInstructions: {
        alg: 'aes-256-gcm',
        keyVersion: 'missing-key',
        iv: Buffer.alloc(12).toString('base64'),
        authTag: Buffer.alloc(16).toString('base64'),
        ciphertext: Buffer.from('corrupted').toString('base64'),
      },
    });

    await expect(
      service.resolveActiveAgent('strategic_map', { companyId, userId }),
    ).rejects.toThrow('Serviço de IA temporariamente indisponível.');

    expect(aiExecutionLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        agentKey: 'strategic_map',
        status: 'BLOCKED_UNCONFIGURED',
        errorCode: 'DECRYPTION_FAILED',
      }),
    );
  });
});
