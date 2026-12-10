import {
  AgentKey,
  AgentLlmExecutionMode,
  CanonicalAgentDefinition,
} from '../constants/canonical-agents';
import {
  AgentDraftRecord,
  AgentLlmParams,
  IAgentConfig,
} from '../schemas/models/agent-config.interface';

export abstract class AgentConfigRepository {
  abstract upsertCanonicalAgent(
    organizationId: string,
    definition: CanonicalAgentDefinition,
  ): Promise<IAgentConfig>;

  abstract findAllGlobalByOrg(organizationId: string): Promise<IAgentConfig[]>;

  abstract findGlobalByOrgAndKey(
    organizationId: string,
    agentKey: AgentKey,
  ): Promise<IAgentConfig | null>;

  abstract updateMetadata(
    agentConfigId: string,
    data: {
      name?: string;
      description?: string;
      skillSummary?: string;
      isActive?: boolean;
      llmExecutionMode?: AgentLlmExecutionMode;
      updatedBy: string;
      updatedByEmail: string;
    },
  ): Promise<IAgentConfig | null>;

  abstract saveDraft(
    agentConfigId: string,
    draft: AgentDraftRecord,
  ): Promise<IAgentConfig | null>;

  abstract clearDraft(
    agentConfigId: string,
    updatedBy: string,
    updatedByEmail: string,
  ): Promise<IAgentConfig | null>;

  abstract setPublishedVersion(
    agentConfigId: string,
    data: {
      publishedVersionId: string;
      publishedVersionNumber: number;
      publishedLlmParams?: AgentLlmParams;
      isActive?: boolean;
      clearDraft?: boolean;
      updatedBy: string;
      updatedByEmail: string;
    },
  ): Promise<IAgentConfig | null>;
}
