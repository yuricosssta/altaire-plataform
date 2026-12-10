import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AgentKey,
  CANONICAL_AGENT_DEFINITIONS,
  getCanonicalAgentDefinition,
} from '../constants/canonical-agents';
import { buildAgentSecretAad } from '../crypto/agent-secret-aad.util';
import {
  SecretDecryptionError,
  SecretEncryptionNotConfiguredError,
} from '../crypto/aes-gcm-secrets-cipher.service';
import { SecretsCipherPort } from '../crypto/secrets-cipher.port';
import { AgentConfigAuditLogRepository } from '../repositories/agent-config-audit-log.repository';
import { AgentConfigVersionRepository } from '../repositories/agent-config-version.repository';
import { AgentConfigRepository } from '../repositories/agent-config.repository';
import {
  AgentAuditAction,
  AgentAuditLogSummaryDto,
  AgentDetailDto,
  AgentListItemDto,
  AgentRevealedSecretsDto,
  AgentVersionSummaryDto,
  AltaireAdminActor,
  IAgentConfig,
  IAgentConfigAuditLog,
  IAgentConfigVersion,
} from '../schemas/models/agent-config.interface';
import {
  PublishAgentDto,
  RollbackAgentDto,
  SaveAgentDraftDto,
  UpdateAgentMetadataDto,
} from '../validations/agent-config.zod';

@Injectable()
export class AgentConfigService {
  constructor(
    private readonly agentConfigRepo: AgentConfigRepository,
    private readonly versionRepo: AgentConfigVersionRepository,
    private readonly auditLogRepo: AgentConfigAuditLogRepository,
    private readonly secretsCipher: SecretsCipherPort,
  ) {}

  async ensureCanonicalAgentsSeeded(
    organizationId: string,
  ): Promise<IAgentConfig[]> {
    const existing =
      await this.agentConfigRepo.findAllGlobalByOrg(organizationId);
    const existingByKey = new Map(
      existing.map((item) => [item.agentKey, item]),
    );

    for (const def of CANONICAL_AGENT_DEFINITIONS) {
      if (!existingByKey.has(def.agentKey)) {
        const created = await this.agentConfigRepo.upsertCanonicalAgent(
          organizationId,
          def,
        );
        existingByKey.set(def.agentKey, created);
      }
    }

    return CANONICAL_AGENT_DEFINITIONS.map((def) =>
      existingByKey.get(def.agentKey)!,
    );
  }

  private toListItemDto(config: IAgentConfig): AgentListItemDto {
    const def = getCanonicalAgentDefinition(config.agentKey);
    return {
      agentKey: config.agentKey,
      name: config.name,
      description: config.description,
      category: config.category,
      skillSummary: config.skillSummary,
      targetPort: def.targetPort,
      isActive: Boolean(config.isActive),
      llmExecutionMode: config.llmExecutionMode || 'stub',
      hasPublishedVersion: Boolean(config.publishedVersionId),
      publishedVersionNumber: config.publishedVersionNumber ?? null,
      publishedLlmParams: config.publishedLlmParams,
      hasDraft: Boolean(config.draft?.encryptedInstructions),
      draftUpdatedAt: config.draft?.updatedAt ?? null,
      draftUpdatedByEmail: config.draft?.updatedByEmail ?? null,
      updatedAt: config.updatedAt,
    };
  }

  private toVersionSummaryDto(
    version: IAgentConfigVersion,
  ): AgentVersionSummaryDto {
    return {
      versionNumber: version.versionNumber,
      llmParams: version.llmParams,
      changeSummary: version.changeSummary,
      sourceAction: version.sourceAction,
      rolledBackFromVersion: version.rolledBackFromVersion ?? null,
      publishedByEmail: version.publishedByEmail,
      publishedAt: version.publishedAt,
      keyVersion: version.encryptedInstructions.keyVersion,
    };
  }

  private toAuditSummaryDto(
    log: IAgentConfigAuditLog,
  ): AgentAuditLogSummaryDto {
    return {
      id: String(log._id || log.id || ''),
      action: log.action,
      actorEmail: log.actorEmail,
      actorRole: log.actorRole,
      versionNumber: log.versionNumber,
      keyVersion: log.keyVersion,
      createdAt: log.createdAt,
    };
  }

  private async getOrSeedAgent(
    organizationId: string,
    agentKey: AgentKey,
  ): Promise<IAgentConfig> {
    const existing = await this.agentConfigRepo.findGlobalByOrgAndKey(
      organizationId,
      agentKey,
    );
    if (existing) return existing;

    const definition = getCanonicalAgentDefinition(agentKey);
    return this.agentConfigRepo.upsertCanonicalAgent(
      organizationId,
      definition,
    );
  }

  private async recordAudit(params: {
    actor: AltaireAdminActor;
    agentKey: AgentKey;
    action: AgentAuditAction;
    versionNumber?: number;
    keyVersion?: string;
    ipHash?: string;
  }): Promise<void> {
    await this.auditLogRepo.create({
      organizationId: params.actor.organizationId,
      agentKey: params.agentKey,
      actorUserId: params.actor.userId,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: params.action,
      versionNumber: params.versionNumber,
      keyVersion: params.keyVersion,
      ipHash: params.ipHash,
    });
  }

  private assertEncryptionConfigured(): void {
    if (!this.secretsCipher.isConfigured()) {
      throw new ServiceUnavailableException(
        'Criptografia de agentes não configurada no ambiente.',
      );
    }
  }

  private decryptSafely(
    envelope: IAgentConfigVersion['encryptedInstructions'],
    aad: string,
  ): string {
    try {
      return this.secretsCipher.decrypt(envelope, aad);
    } catch (error) {
      if (
        error instanceof SecretDecryptionError ||
        error instanceof SecretEncryptionNotConfiguredError
      ) {
        throw new ServiceUnavailableException(
          'Não foi possível descriptografar as instruções com as chaves configuradas.',
        );
      }
      throw new ServiceUnavailableException(
        'Erro interno ao processar instruções protegidas.',
      );
    }
  }

  async listAgents(actor: AltaireAdminActor): Promise<{
    agents: AgentListItemDto[];
    encryptionConfigured: boolean;
  }> {
    const configs = await this.ensureCanonicalAgentsSeeded(
      actor.organizationId,
    );
    return {
      agents: configs.map((config) => this.toListItemDto(config)),
      encryptionConfigured: this.secretsCipher.isConfigured(),
    };
  }

  async getAgentDetail(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
  ): Promise<AgentDetailDto> {
    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    const configId = String(config._id || config.id);

    const [versions, auditLogs] = await Promise.all([
      this.versionRepo.findByAgentConfigId(configId),
      this.auditLogRepo.findRecentByAgentKey(
        actor.organizationId,
        agentKey,
        20,
      ),
    ]);

    return {
      agent: this.toListItemDto(config),
      versions: versions.map((v) => this.toVersionSummaryDto(v)),
      auditLogs: auditLogs.map((log) => this.toAuditSummaryDto(log)),
      encryptionConfigured: this.secretsCipher.isConfigured(),
    };
  }

  async revealSecrets(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    opts?: { versionNumber?: number; ipHash?: string },
  ): Promise<AgentRevealedSecretsDto> {
    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    const configId = String(config._id || config.id);

    let publishedPayload: AgentRevealedSecretsDto['published'] = undefined;
    let draftPayload: AgentRevealedSecretsDto['draft'] = undefined;
    let auditVersionNumber: number | undefined = undefined;
    let auditKeyVersion: string | undefined = undefined;

    if (opts?.versionNumber !== undefined) {
      const targetVersion =
        await this.versionRepo.findByAgentConfigIdAndVersion(
          configId,
          opts.versionNumber,
        );
      if (!targetVersion) {
        throw new NotFoundException(
          `Versão v${opts.versionNumber} não encontrada para este agente.`,
        );
      }
      const aad = buildAgentSecretAad({
        organizationId: actor.organizationId,
        agentKey,
        recordType: 'version',
        versionNumber: targetVersion.versionNumber,
      });
      const instructions = this.decryptSafely(
        targetVersion.encryptedInstructions,
        aad,
      );
      publishedPayload = {
        versionNumber: targetVersion.versionNumber,
        instructions,
        llmParams: targetVersion.llmParams,
        keyVersion: targetVersion.encryptedInstructions.keyVersion,
        publishedAt: targetVersion.publishedAt,
      };
      auditVersionNumber = targetVersion.versionNumber;
      auditKeyVersion = targetVersion.encryptedInstructions.keyVersion;
    } else if (config.publishedVersionId) {
      const currentVersion = await this.versionRepo.findById(
        config.publishedVersionId,
      );
      if (currentVersion) {
        const aad = buildAgentSecretAad({
          organizationId: actor.organizationId,
          agentKey,
          recordType: 'version',
          versionNumber: currentVersion.versionNumber,
        });
        const instructions = this.decryptSafely(
          currentVersion.encryptedInstructions,
          aad,
        );
        publishedPayload = {
          versionNumber: currentVersion.versionNumber,
          instructions,
          llmParams: currentVersion.llmParams,
          keyVersion: currentVersion.encryptedInstructions.keyVersion,
          publishedAt: currentVersion.publishedAt,
        };
        auditVersionNumber = currentVersion.versionNumber;
        auditKeyVersion = currentVersion.encryptedInstructions.keyVersion;
      }
    }

    if (config.draft?.encryptedInstructions) {
      const draftAad = buildAgentSecretAad({
        organizationId: actor.organizationId,
        agentKey,
        recordType: 'draft',
      });
      const draftInstructions = this.decryptSafely(
        config.draft.encryptedInstructions,
        draftAad,
      );
      draftPayload = {
        instructions: draftInstructions,
        llmParams: config.draft.llmParams,
        notes: config.draft.notes,
        keyVersion: config.draft.encryptedInstructions.keyVersion,
        updatedAt: config.draft.updatedAt,
      };
      if (!auditKeyVersion) {
        auditKeyVersion = config.draft.encryptedInstructions.keyVersion;
      }
    }

    await this.recordAudit({
      actor,
      agentKey,
      action: 'REVEAL_SECRET',
      versionNumber: auditVersionNumber,
      keyVersion: auditKeyVersion,
      ipHash: opts?.ipHash,
    });

    return {
      agentKey,
      published: publishedPayload,
      draft: draftPayload,
    };
  }

  async updateMetadata(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    dto: UpdateAgentMetadataDto,
    ipHash?: string,
  ): Promise<AgentListItemDto> {
    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);

    if (dto.isActive === true && !config.publishedVersionId) {
      throw new BadRequestException(
        'Não é possível ativar um agente antes de publicar uma versão de instruções.',
      );
    }

    const updated = await this.agentConfigRepo.updateMetadata(
      String(config._id || config.id),
      {
        ...dto,
        updatedBy: actor.userId,
        updatedByEmail: actor.email,
      },
    );

    if (!updated) {
      throw new NotFoundException('Agente não encontrado.');
    }

    const hasOnlyActiveChange =
      dto.isActive !== undefined &&
      dto.name === undefined &&
      dto.description === undefined &&
      dto.skillSummary === undefined &&
      dto.llmExecutionMode === undefined;

    await this.recordAudit({
      actor,
      agentKey,
      action: hasOnlyActiveChange ? 'TOGGLE_ACTIVE' : 'UPDATE_METADATA',
      versionNumber: updated.publishedVersionNumber ?? undefined,
      ipHash,
    });

    return this.toListItemDto(updated);
  }

  async saveDraft(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    dto: SaveAgentDraftDto,
    ipHash?: string,
  ): Promise<AgentListItemDto> {
    this.assertEncryptionConfigured();

    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    const aad = buildAgentSecretAad({
      organizationId: actor.organizationId,
      agentKey,
      recordType: 'draft',
    });

    const encryptedInstructions = this.secretsCipher.encrypt(
      dto.instructions,
      aad,
    );

    const updated = await this.agentConfigRepo.saveDraft(
      String(config._id || config.id),
      {
        encryptedInstructions,
        llmParams: dto.llmParams,
        notes: dto.notes,
        updatedBy: actor.userId,
        updatedByEmail: actor.email,
        updatedAt: new Date(),
      },
    );

    if (!updated) {
      throw new NotFoundException('Agente não encontrado.');
    }

    await this.recordAudit({
      actor,
      agentKey,
      action: 'SAVE_DRAFT',
      keyVersion: encryptedInstructions.keyVersion,
      ipHash,
    });

    return this.toListItemDto(updated);
  }

  async discardDraft(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    ipHash?: string,
  ): Promise<AgentListItemDto> {
    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    if (!config.draft) {
      return this.toListItemDto(config);
    }

    const updated = await this.agentConfigRepo.clearDraft(
      String(config._id || config.id),
      actor.userId,
      actor.email,
    );

    if (!updated) {
      throw new NotFoundException('Agente não encontrado.');
    }

    await this.recordAudit({
      actor,
      agentKey,
      action: 'DISCARD_DRAFT',
      ipHash,
    });

    return this.toListItemDto(updated);
  }

  async publishDraft(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    dto: PublishAgentDto,
    ipHash?: string,
  ): Promise<AgentDetailDto> {
    this.assertEncryptionConfigured();

    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    if (!config.draft?.encryptedInstructions) {
      throw new BadRequestException(
        'Nenhum rascunho pendente para publicação.',
      );
    }

    const configId = String(config._id || config.id);
    const draftAad = buildAgentSecretAad({
      organizationId: actor.organizationId,
      agentKey,
      recordType: 'draft',
    });
    const plaintext = this.decryptSafely(
      config.draft.encryptedInstructions,
      draftAad,
    );

    const nextVersionNumber =
      await this.versionRepo.getNextVersionNumber(configId);
    const versionAad = buildAgentSecretAad({
      organizationId: actor.organizationId,
      agentKey,
      recordType: 'version',
      versionNumber: nextVersionNumber,
    });
    const encryptedForVersion = this.secretsCipher.encrypt(
      plaintext,
      versionAad,
    );

    const createdVersion = await this.versionRepo.createVersion({
      organizationId: actor.organizationId,
      agentConfigId: configId,
      agentKey,
      versionNumber: nextVersionNumber,
      encryptedInstructions: encryptedForVersion,
      llmParams: config.draft.llmParams,
      changeSummary: dto.changeSummary || config.draft.notes,
      sourceAction: 'PUBLISH',
      rolledBackFromVersion: null,
      publishedBy: actor.userId,
      publishedByEmail: actor.email,
      publishedAt: new Date(),
    });

    const shouldActivate =
      dto.activateOnPublish !== undefined
        ? dto.activateOnPublish
        : !config.publishedVersionId
          ? true
          : config.isActive;

    await this.agentConfigRepo.setPublishedVersion(configId, {
      publishedVersionId: String(createdVersion._id || createdVersion.id),
      publishedVersionNumber: createdVersion.versionNumber,
      publishedLlmParams: createdVersion.llmParams,
      isActive: shouldActivate,
      clearDraft: true,
      updatedBy: actor.userId,
      updatedByEmail: actor.email,
    });

    await this.recordAudit({
      actor,
      agentKey,
      action: 'PUBLISH_VERSION',
      versionNumber: createdVersion.versionNumber,
      keyVersion: encryptedForVersion.keyVersion,
      ipHash,
    });

    return this.getAgentDetail(actor, agentKey);
  }

  async rollbackVersion(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
    dto: RollbackAgentDto,
    ipHash?: string,
  ): Promise<AgentDetailDto> {
    this.assertEncryptionConfigured();

    const config = await this.getOrSeedAgent(actor.organizationId, agentKey);
    const configId = String(config._id || config.id);

    const targetVersion = await this.versionRepo.findByAgentConfigIdAndVersion(
      configId,
      dto.targetVersionNumber,
    );
    if (!targetVersion) {
      throw new NotFoundException(
        `Versão v${dto.targetVersionNumber} não encontrada para rollback.`,
      );
    }

    const sourceAad = buildAgentSecretAad({
      organizationId: actor.organizationId,
      agentKey,
      recordType: 'version',
      versionNumber: targetVersion.versionNumber,
    });
    const plaintext = this.decryptSafely(
      targetVersion.encryptedInstructions,
      sourceAad,
    );

    const nextVersionNumber =
      await this.versionRepo.getNextVersionNumber(configId);
    const nextAad = buildAgentSecretAad({
      organizationId: actor.organizationId,
      agentKey,
      recordType: 'version',
      versionNumber: nextVersionNumber,
    });
    const reEncrypted = this.secretsCipher.encrypt(plaintext, nextAad);

    const createdVersion = await this.versionRepo.createVersion({
      organizationId: actor.organizationId,
      agentConfigId: configId,
      agentKey,
      versionNumber: nextVersionNumber,
      encryptedInstructions: reEncrypted,
      llmParams: targetVersion.llmParams,
      changeSummary:
        dto.changeSummary || `Rollback para v${targetVersion.versionNumber}`,
      sourceAction: 'ROLLBACK',
      rolledBackFromVersion: targetVersion.versionNumber,
      publishedBy: actor.userId,
      publishedByEmail: actor.email,
      publishedAt: new Date(),
    });

    await this.agentConfigRepo.setPublishedVersion(configId, {
      publishedVersionId: String(createdVersion._id || createdVersion.id),
      publishedVersionNumber: createdVersion.versionNumber,
      publishedLlmParams: createdVersion.llmParams,
      clearDraft: false,
      updatedBy: actor.userId,
      updatedByEmail: actor.email,
    });

    await this.recordAudit({
      actor,
      agentKey,
      action: 'ROLLBACK_VERSION',
      versionNumber: createdVersion.versionNumber,
      keyVersion: reEncrypted.keyVersion,
      ipHash,
    });

    return this.getAgentDetail(actor, agentKey);
  }

  async getAuditLogs(
    actor: AltaireAdminActor,
    agentKey: AgentKey,
  ): Promise<AgentAuditLogSummaryDto[]> {
    await this.getOrSeedAgent(actor.organizationId, agentKey);
    const logs = await this.auditLogRepo.findRecentByAgentKey(
      actor.organizationId,
      agentKey,
      50,
    );
    return logs.map((log) => this.toAuditSummaryDto(log));
  }
}
