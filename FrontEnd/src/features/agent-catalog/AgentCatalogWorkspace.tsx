"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { selectCurrentOrg } from "@/lib/redux/slices/organizationSlice";
import type { RootState } from "@/lib/redux/store";
import { agentConfigService } from "@/lib/services/agentConfigService";
import type { AgentConfigListItem } from "@/types/agentConfig";
import { AgentCatalog } from "./AgentCatalog";
import type { CatalogState } from "./catalog";

export function AgentCatalogWorkspace() {
  const token = useSelector((state: RootState) => state.auth?.token);
  const authUser = useSelector((state: RootState) => state.auth?.user);
  const profile = useSelector((state: RootState) => state.user?.profile);
  const userStatus = useSelector((state: RootState) => state.user?.status);
  const currentOrg = useSelector(selectCurrentOrg);

  const profileRecord = profile as Record<string, unknown> | null;
  const normalizedRole = String(
    currentOrg?.role || authUser?.role || "member",
  ).toUpperCase();
  const authUserRole = String(authUser?.role || "").toUpperCase();
  const isAltaireAdmin =
    normalizedRole === "OWNER" ||
    normalizedRole === "ADMIN" ||
    authUserRole === "OWNER" ||
    authUserRole === "ADMIN" ||
    Boolean(profileRecord?.isAdmin);
  const isUserProfileSettled =
    userStatus === "succeeded" || userStatus === "failed";

  const [catalog, setCatalog] = useState<CatalogState>({ status: "loading" });

  const loadAgents = useCallback(async () => {
    if (!token) return;
    if (!isAltaireAdmin) {
      if (!isUserProfileSettled) {
        setCatalog({ status: "loading" });
        return;
      }
      setCatalog({
        status: "forbidden",
        message:
          "Somente administradores e owners da organização Altaire podem acessar esta página.",
      });
      return;
    }

    try {
      setCatalog({ status: "loading" });
      const res = await agentConfigService.listAgents();
      setCatalog({
        status: "ready",
        agents: res.agents,
        encryptionConfigured: res.encryptionConfigured,
      });
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 403 || status === 401) {
        setCatalog({
          status: "forbidden",
          message:
            "Acesso negado. Somente administradores e owners da organização Altaire têm permissão.",
        });
        return;
      }
      const message =
        (
          err as {
            response?: { data?: { error?: { message?: string }; message?: string } };
            message?: string;
          }
        )?.response?.data?.error?.message ||
        (err as { message?: string })?.message ||
        "Não foi possível carregar os agentes.";
      setCatalog({ status: "error", message });
    }
  }, [token, isAltaireAdmin, isUserProfileSettled]);

  useEffect(() => {
    void loadAgents();
  }, [loadAgents]);

  const handleAgentUpdated = useCallback((updated: AgentConfigListItem) => {
    setCatalog((prev) => {
      if (prev.status !== "ready") return prev;
      return {
        ...prev,
        agents: prev.agents.map((item) =>
          item.agentKey === updated.agentKey ? updated : item,
        ),
      };
    });
  }, []);

  return (
    <AgentCatalog catalog={catalog} onAgentUpdated={handleAgentUpdated} />
  );
}
