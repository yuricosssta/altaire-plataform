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

describe('AgentRuntimeConfigService (fail-closed)', () => {
  const orgId = '507f1f77bcf86cd799439011';
  const companyId = '507f1f77bcf86cd799439022';
  const userId = '507f1f77bcf86cd799439033';

  let cipher: AesGcmSecretsCipherService;
  let orgService: { getCanonicalAltaireOrganization: jest.Mock };
  let agentConfigRepo: { findGlobalByOrgAndKey: jest.Mock };
  let versionRepo: { findById: jest.Mock };
  let aiExecutionLogRepo: { create: jest.Mock };
  let service: AgentRuntimeConfigService;

  beforeEach(() => {
    const keyBase64 = randomBytes(32).toString('base64');
    cipher = new AesGcmSecretsCipherService({
      get: (k: string) =>
        k === 'AGENT_CONFIG_ENCRYPTION_KEYS'
          ? `v1:${keyBase64}`
          : k === 'AGENT_CONFIG_ACTIVE_KEY_VERSION'
            ? 'v1'
            : undefined,
    } as unknown as ConfigService);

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
    );
  });

  it('returns decrypted systemPrompt in memory when agent is active and published', async () => {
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

    const resolved = await service.resolveActiveAgent('theme_generator', {
      companyId,
      userId,
    });

    expect(resolved.systemPrompt).toBe('Prompt secreto de temas');
    expect(resolved.versionNumber).toBe(2);
    expect(resolved.llmParams?.model).toBe('openai/gpt-4o-mini');
  });

  it('fails closed with generic error when agent is inactive or unpublished', async () => {
    agentConfigRepo.findGlobalByOrgAndKey.mockResolvedValue({
      _id: 'cfg1',
      organizationId: orgId,
      agentKey: 'icp_extractor',
      isActive: false,
      publishedVersionId: null,
      publishedVersionNumber: null,
    });

    await expect(
      service.resolveActiveAgent('icp_extractor', { companyId, userId }),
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
