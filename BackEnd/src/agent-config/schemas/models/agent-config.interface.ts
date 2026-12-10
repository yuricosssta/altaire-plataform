import {
  AgentCategory,
  AgentKey,
  AgentLlmExecutionMode,
  AgentScopeType,
} from '../../constants/canonical-agents';

export interface EncryptedSecretEnvelope {
  alg: 'aes-256-gcm';
  keyVersion: string;
  iv: string;
  authTag: string;
  ciphertext: string;
}

export interface AgentLlmParams {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AgentDraftRecord {
  encryptedInstructions: EncryptedSecretEnvelope;
  llmParams?: AgentLlmParams;
  notes?: string;
  updatedBy: string;
  updatedByEmail?: string;
  updatedAt: Date;
}

export interface IAgentConfig {
  _id?: string;
  id?: string;
  organizationId: string;
  scopeType: AgentScopeType;
  companyId?: string | null;
  brandId?: string | null;
  agentKey: AgentKey;
  name: string;
  description: string;
  category: AgentCategory;
  skillSummary: string;
  isActive: boolean;
  llmExecutionMode: AgentLlmExecutionMode;
  publishedVersionNumber: number | null;
  publishedVersionId: string | null;
  publishedLlmParams?: AgentLlmParams;
  draft?: AgentDraftRecord | null;
  updatedBy?: string;
  updatedByEmail?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type VersionSourceAction = 'PUBLISH' | 'ROLLBACK';

export interface IAgentConfigVersion {
  _id?: string;
  id?: string;
  organizationId: string;
  agentConfigId: string;
  agentKey: AgentKey;
  versionNumber: number;
  encryptedInstructions: EncryptedSecretEnvelope;
  llmParams?: AgentLlmParams;
  changeSummary?: string;
  sourceAction: VersionSourceAction;
  rolledBackFromVersion?: number | null;
  publishedBy: string;
  publishedByEmail?: string;
  publishedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export type AgentAuditAction =
  | 'REVEAL_SECRET'
  | 'SAVE_DRAFT'
  | 'DISCARD_DRAFT'
  | 'PUBLISH_VERSION'
  | 'ROLLBACK_VERSION'
  | 'TOGGLE_ACTIVE'
  | 'UPDATE_METADATA';

export interface IAgentConfigAuditLog {
  _id?: string;
  id?: string;
  organizationId: string;
  agentKey: AgentKey;
  actorUserId: string;
  actorEmail: string;
  actorRole: 'OWNER' | 'ADMIN';
  action: AgentAuditAction;
  versionNumber?: number;
  keyVersion?: string;
  ipHash?: string;
  createdAt?: Date;
}

export type AiExecutionStatus =
  'SUCCESS' | 'FAILED' | 'BLOCKED_UNCONFIGURED' | 'TIMEOUT' | 'SCHEMA_INVALID';

export interface IAiExecutionLog {
  _id?: string;
  id?: string;
  companyId?: string;
  brandId?: string;
  projectId?: string;
  triggeredByUserId?: string;
  agentKey: AgentKey;
  versionNumber: number | null;
  executionMode: AgentLlmExecutionMode;
  provider?: 'openrouter' | 'openai';
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  latencyMs: number;
  status: AiExecutionStatus;
  errorCode?: string;
  createdAt?: Date;
}

export interface AltaireAdminActor {
  organizationId: string;
  userId: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
}

export interface ResolvedAgentRuntimeConfig {
  agentKey: AgentKey;
  versionNumber: number;
  systemPrompt: string;
  llmParams?: AgentLlmParams;
  llmExecutionMode: AgentLlmExecutionMode;
}

export interface AgentListItemDto {
  agentKey: AgentKey;
  name: string;
  description: string;
  category: AgentCategory;
  skillSummary: string;
  targetPort: string;
  isActive: boolean;
  llmExecutionMode: AgentLlmExecutionMode;
  hasPublishedVersion: boolean;
  publishedVersionNumber: number | null;
  publishedLlmParams?: AgentLlmParams;
  hasDraft: boolean;
  draftUpdatedAt?: Date | null;
  draftUpdatedByEmail?: string | null;
  updatedAt?: Date;
}

export interface AgentVersionSummaryDto {
  versionNumber: number;
  llmParams?: AgentLlmParams;
  changeSummary?: string;
  sourceAction: VersionSourceAction;
  rolledBackFromVersion?: number | null;
  publishedByEmail?: string;
  publishedAt: Date;
  keyVersion: string;
}

export interface AgentAuditLogSummaryDto {
  id: string;
  action: AgentAuditAction;
  actorEmail: string;
  actorRole: 'OWNER' | 'ADMIN';
  versionNumber?: number;
  keyVersion?: string;
  createdAt?: Date;
}

export interface AgentDetailDto {
  agent: AgentListItemDto;
  versions: AgentVersionSummaryDto[];
  auditLogs: AgentAuditLogSummaryDto[];
  encryptionConfigured: boolean;
}

export interface AgentRevealedSecretsDto {
  agentKey: AgentKey;
  published?: {
    versionNumber: number;
    instructions: string;
    llmParams?: AgentLlmParams;
    keyVersion: string;
    publishedAt: Date;
  };
  draft?: {
    instructions: string;
    llmParams?: AgentLlmParams;
    notes?: string;
    keyVersion: string;
    updatedAt: Date;
  };
}
