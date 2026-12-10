import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { CANONICAL_AGENT_DEFINITIONS } from '../constants/canonical-agents';
import { AesGcmSecretsCipherService } from '../crypto/aes-gcm-secrets-cipher.service';
import { AgentConfigAuditLogRepository } from '../repositories/agent-config-audit-log.repository';
import { AgentConfigVersionRepository } from '../repositories/agent-config-version.repository';
import { AgentConfigRepository } from '../repositories/agent-config.repository';
import {
  AltaireAdminActor,
  IAgentConfig,
  IAgentConfigVersion,
} from '../schemas/models/agent-config.interface';
import { AgentConfigService } from './agent-config.service';

describe('AgentConfigService', () => {
  const orgId = '507f1f77bcf86cd799439011';
  const actor: AltaireAdminActor = {
    organizationId: orgId,
    userId: '507f1f77bcf86cd799439012',
    email: 'admin@altaire.com',
    role: 'ADMIN',
  };

  let cipher: AesGcmSecretsCipherService;
  let storedConfigs: Map<string, IAgentConfig>;
  let storedVersions: IAgentConfigVersion[];
  let storedAudits: any[];
  let agentConfigRepo: jest.Mocked<AgentConfigRepository>;
  let versionRepo: jest.Mocked<AgentConfigVersionRepository>;
  let auditLogRepo: jest.Mocked<AgentConfigAuditLogRepository>;
  let service: AgentConfigService;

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

    storedConfigs = new Map();
    storedVersions = [];
    storedAudits = [];

    let seq = 1;
    agentConfigRepo = {
      upsertCanonicalAgent: jest.fn(async (organizationId, def) => {
        const existing = storedConfigs.get(def.agentKey);
        if (existing) return existing;
        const created: IAgentConfig = {
          _id: `507f1f77bcf86cd7994390${String(seq++).padStart(2, '0')}`,
          organizationId,
          scopeType: 'GLOBAL',
          companyId: null,
          brandId: null,
          agentKey: def.agentKey,
          name: def.name,
          description: def.description,
          category: def.category,
          skillSummary: def.skillSummary,
          isActive: false,
          llmExecutionMode: 'stub',
          publishedVersionNumber: null,
          publishedVersionId: null,
          draft: null,
        };
        storedConfigs.set(def.agentKey, created);
        return created;
      }),
      findAllGlobalByOrg: jest.fn(async (_organizationId: string) => {
        void _organizationId;
        return Array.from(storedConfigs.values());
      }),
      findGlobalByOrgAndKey: jest.fn(
        async (_orgId, agentKey) => storedConfigs.get(agentKey) ?? null,
      ),
      updateMetadata: jest.fn(async (id, data) => {
        for (const [k, v] of storedConfigs.entries()) {
          if (v._id === id) {
            const updated = { ...v, ...data };
            storedConfigs.set(k, updated);
            return updated;
          }
        }
        return null;
      }),
      saveDraft: jest.fn(async (id, draft) => {
        for (const [k, v] of storedConfigs.entries()) {
          if (v._id === id) {
            const updated = { ...v, draft };
            storedConfigs.set(k, updated);
            return updated;
          }
        }
        return null;
      }),
      clearDraft: jest.fn(
        async (id: string, _updatedBy: string, _updatedByEmail: string) => {
          void _updatedBy;
          void _updatedByEmail;
          for (const [k, v] of storedConfigs.entries()) {
            if (v._id === id) {
              const updated = { ...v, draft: null };
              storedConfigs.set(k, updated);
              return updated;
            }
          }
          return null;
        },
      ),
      setPublishedVersion: jest.fn(async (id, data) => {
        for (const [k, v] of storedConfigs.entries()) {
          if (v._id === id) {
            const updated: IAgentConfig = {
              ...v,
              publishedVersionId: data.publishedVersionId,
              publishedVersionNumber: data.publishedVersionNumber,
              publishedLlmParams: data.publishedLlmParams,
              isActive:
                data.isActive !== undefined ? data.isActive : v.isActive,
              draft: data.clearDraft ? null : v.draft,
            };
            storedConfigs.set(k, updated);
            return updated;
          }
        }
        return null;
      }),
    };

    let versionIdSeq = 10;
    versionRepo = {
      createVersion: jest.fn(
        async (
          data: Omit<
            IAgentConfigVersion,
            '_id' | 'id' | 'createdAt' | 'updatedAt'
          >,
        ) => {
          const created: IAgentConfigVersion = {
            ...data,
            _id: `607f1f77bcf86cd7994390${versionIdSeq++}`,
          };
          storedVersions.push(created);
          return created;
        },
      ),
      findById: jest.fn(
        async (id) => storedVersions.find((v) => v._id === id) ?? null,
      ),
      findByAgentConfigId: jest.fn(async (agentConfigId) =>
        storedVersions
          .filter((v) => v.agentConfigId === agentConfigId)
          .sort((a, b) => b.versionNumber - a.versionNumber),
      ),
      findByAgentConfigIdAndVersion: jest.fn(
        async (agentConfigId, versionNumber) =>
          storedVersions.find(
            (v) =>
              v.agentConfigId === agentConfigId &&
              v.versionNumber === versionNumber,
          ) ?? null,
      ),
      getNextVersionNumber: jest.fn(async (agentConfigId) => {
        const matching = storedVersions.filter(
          (v) => v.agentConfigId === agentConfigId,
        );
        return matching.length
          ? Math.max(...matching.map((v) => v.versionNumber)) + 1
          : 1;
      }),
    };

    auditLogRepo = {
      create: jest.fn(async (data) => {
        const created = {
          ...data,
          _id: `707f1f77bcf86cd7994390${storedAudits.length + 1}`,
          createdAt: new Date(),
        };
        storedAudits.push(created);
        return created;
      }),
      findRecentByAgentKey: jest.fn(async (_orgId, agentKey) =>
        storedAudits.filter((a) => a.agentKey === agentKey),
      ),
    };

    service = new AgentConfigService(
      agentConfigRepo,
      versionRepo,
      auditLogRepo,
      cipher,
    );
  });

  it('encrypts draft instructions, never exposes secrets in listAgents, and supports publish + reveal + rollback', async () => {
    const secretV1 = 'INSTRUCAO SECRETA V1: Gere roteiros de alta retencao.';
    const decryptSpy = jest.spyOn(cipher, 'decrypt');

    await service.saveDraft(actor, 'script_writer', {
      instructions: secretV1,
      llmParams: { model: 'openai/gpt-4o-mini', temperature: 0.4 },
      notes: 'Primeira versão',
    });

    const savedDoc = storedConfigs.get('script_writer')!;
    expect(savedDoc.draft?.encryptedInstructions.ciphertext).toBeTruthy();
    expect(JSON.stringify(savedDoc)).not.toContain(secretV1);

    const listResult = await service.listAgents(actor);
    expect(listResult.agents).toHaveLength(CANONICAL_AGENT_DEFINITIONS.length);
    expect(decryptSpy).not.toHaveBeenCalled();
    expect(JSON.stringify(listResult)).not.toContain(secretV1);

    const publishedDetail = await service.publishDraft(actor, 'script_writer', {
      changeSummary: 'Publicação inicial',
    });
    expect(publishedDetail.agent.publishedVersionNumber).toBe(1);
    expect(publishedDetail.agent.isActive).toBe(true);
    expect(publishedDetail.agent.hasDraft).toBe(false);

    const revealed = await service.revealSecrets(actor, 'script_writer');
    expect(revealed.published?.versionNumber).toBe(1);
    expect(revealed.published?.instructions).toBe(secretV1);

    const secretV2 = 'INSTRUCAO SECRETA V2: Novo formato de gancho.';
    await service.saveDraft(actor, 'script_writer', { instructions: secretV2 });
    await service.publishDraft(actor, 'script_writer', { changeSummary: 'v2' });

    const rolledBack = await service.rollbackVersion(actor, 'script_writer', {
      targetVersionNumber: 1,
    });
    expect(rolledBack.agent.publishedVersionNumber).toBe(3);

    const revealedAfterRollback = await service.revealSecrets(
      actor,
      'script_writer',
    );
    expect(revealedAfterRollback.published?.instructions).toBe(secretV1);

    expect(
      storedAudits.every(
        (log) =>
          !JSON.stringify(log).includes(secretV1) &&
          !JSON.stringify(log).includes(secretV2),
      ),
    ).toBe(true);
    expect(storedAudits.map((a) => a.action)).toEqual([
      'SAVE_DRAFT',
      'PUBLISH_VERSION',
      'REVEAL_SECRET',
      'SAVE_DRAFT',
      'PUBLISH_VERSION',
      'ROLLBACK_VERSION',
      'REVEAL_SECRET',
    ]);
  });

  it('rejects activating an agent that has no published version yet', async () => {
    await expect(
      service.updateMetadata(actor, 'icp_extractor', { isActive: true }),
    ).rejects.toThrow(BadRequestException);
  });
});
