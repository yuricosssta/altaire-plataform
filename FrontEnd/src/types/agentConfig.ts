export type AgentCategory =
  | "estrategia"
  | "temas"
  | "producao"
  | "operacao"
  | "metricas";

export type AgentKey =
  | "icp_extractor"
  | "strategic_map"
  | "calendar_planner"
  | "calendar_reviewer"
  | "theme_generator"
  | "script_writer"
  | "workspace_advisor";

export type AgentLlmExecutionMode = "stub" | "llm";

export interface AgentLlmParams {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AgentConfigListItem {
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
  draftUpdatedAt?: string | null;
  draftUpdatedByEmail?: string | null;
  updatedAt?: string;
}

export interface AgentVersionSummary {
  versionNumber: number;
  llmParams?: AgentLlmParams;
  changeSummary?: string;
  sourceAction: "PUBLISH" | "ROLLBACK";
  rolledBackFromVersion?: number | null;
  publishedByEmail?: string;
  publishedAt: string;
  keyVersion: string;
}

export type AgentAuditAction =
  | "REVEAL_SECRET"
  | "SAVE_DRAFT"
  | "DISCARD_DRAFT"
  | "PUBLISH_VERSION"
  | "ROLLBACK_VERSION"
  | "TOGGLE_ACTIVE"
  | "UPDATE_METADATA";

export interface AgentAuditLogSummary {
  id: string;
  action: AgentAuditAction;
  actorEmail: string;
  actorRole: "OWNER" | "ADMIN";
  versionNumber?: number;
  keyVersion?: string;
  createdAt?: string;
}

export interface AgentListResponse {
  agents: AgentConfigListItem[];
  encryptionConfigured: boolean;
}

export interface AgentDetailResponse {
  agent: AgentConfigListItem;
  versions: AgentVersionSummary[];
  auditLogs: AgentAuditLogSummary[];
  encryptionConfigured: boolean;
}

export interface AgentRevealedSecrets {
  agentKey: AgentKey;
  published?: {
    versionNumber: number;
    instructions: string;
    llmParams?: AgentLlmParams;
    keyVersion: string;
    publishedAt: string;
  };
  draft?: {
    instructions: string;
    llmParams?: AgentLlmParams;
    notes?: string;
    keyVersion: string;
    updatedAt: string;
  };
}
