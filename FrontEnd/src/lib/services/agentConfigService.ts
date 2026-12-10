import axios from "axios";
import type {
  AgentAuditLogSummary,
  AgentConfigListItem,
  AgentDetailResponse,
  AgentKey,
  AgentListResponse,
  AgentLlmExecutionMode,
  AgentLlmParams,
  AgentRevealedSecrets,
} from "@/types/agentConfig";

const agentAdminClient = axios.create({
  baseURL: "/api/admin/agents",
  headers: {
    "Cache-Control": "no-store",
  },
});

agentAdminClient.interceptors.request.use(
  async (config) => {
    const { store } = await import("@/lib/redux/store");
    const token = store.getState().auth?.token;
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (err) => Promise.reject(err),
);

export const agentConfigService = {
  async listAgents(): Promise<AgentListResponse> {
    const res = await agentAdminClient.get<AgentListResponse>("");
    return res.data;
  },

  async getAgentDetail(agentKey: AgentKey): Promise<AgentDetailResponse> {
    const res = await agentAdminClient.get<AgentDetailResponse>(
      `/${encodeURIComponent(agentKey)}`,
    );
    return res.data;
  },

  async revealSecrets(
    agentKey: AgentKey,
    versionNumber?: number,
  ): Promise<AgentRevealedSecrets> {
    const res = await agentAdminClient.post<AgentRevealedSecrets>(
      `/${encodeURIComponent(agentKey)}/reveal`,
      versionNumber !== undefined ? { versionNumber } : {},
    );
    return res.data;
  },

  async updateMetadata(
    agentKey: AgentKey,
    payload: {
      name?: string;
      description?: string;
      skillSummary?: string;
      isActive?: boolean;
      llmExecutionMode?: AgentLlmExecutionMode;
    },
  ): Promise<AgentConfigListItem> {
    const res = await agentAdminClient.patch<AgentConfigListItem>(
      `/${encodeURIComponent(agentKey)}/metadata`,
      payload,
    );
    return res.data;
  },

  async saveDraft(
    agentKey: AgentKey,
    payload: {
      instructions: string;
      llmParams?: AgentLlmParams;
      notes?: string;
    },
  ): Promise<AgentConfigListItem> {
    const res = await agentAdminClient.put<AgentConfigListItem>(
      `/${encodeURIComponent(agentKey)}/draft`,
      payload,
    );
    return res.data;
  },

  async discardDraft(agentKey: AgentKey): Promise<AgentConfigListItem> {
    const res = await agentAdminClient.delete<AgentConfigListItem>(
      `/${encodeURIComponent(agentKey)}/draft`,
    );
    return res.data;
  },

  async publishDraft(
    agentKey: AgentKey,
    payload?: { changeSummary?: string; activateOnPublish?: boolean },
  ): Promise<AgentDetailResponse> {
    const res = await agentAdminClient.post<AgentDetailResponse>(
      `/${encodeURIComponent(agentKey)}/publish`,
      payload ?? {},
    );
    return res.data;
  },

  async rollbackVersion(
    agentKey: AgentKey,
    payload: { targetVersionNumber: number; changeSummary?: string },
  ): Promise<AgentDetailResponse> {
    const res = await agentAdminClient.post<AgentDetailResponse>(
      `/${encodeURIComponent(agentKey)}/rollback`,
      payload,
    );
    return res.data;
  },

  async getAuditLogs(agentKey: AgentKey): Promise<AgentAuditLogSummary[]> {
    const res = await agentAdminClient.get<AgentAuditLogSummary[]>(
      `/${encodeURIComponent(agentKey)}/audit`,
    );
    return res.data;
  },
};
