import {
  BarChart3,
  Compass,
  FilePenLine,
  LayoutGrid,
  Lightbulb,
  ShieldCheck,
} from "lucide-react";
import type {
  AgentAuditAction,
  AgentCategory,
  AgentConfigListItem,
} from "@/types/agentConfig";

export const categoryTabs = [
  { id: "todos", label: "Todos", icon: LayoutGrid },
  { id: "estrategia", label: "Estratégia e Planejamento", icon: Compass },
  { id: "temas", label: "Temas", icon: Lightbulb },
  { id: "producao", label: "Produção", icon: FilePenLine },
  { id: "operacao", label: "Operação e Qualidade", icon: ShieldCheck },
  { id: "metricas", label: "Métricas e Inteligência", icon: BarChart3 },
] as const;

type CategoryTab = (typeof categoryTabs)[number];
export type CategoryId = CategoryTab["id"];
export type { AgentCategory };

export type CatalogAgent = AgentConfigListItem;

export type CatalogState =
  | {
      readonly status: "ready";
      readonly agents: readonly CatalogAgent[];
      readonly encryptionConfigured: boolean;
    }
  | { readonly status: "loading" }
  | { readonly status: "forbidden"; readonly message: string }
  | { readonly status: "error"; readonly message: string };

export function getCategory(id: string | null) {
  return categoryTabs.find((category) => category.id === id);
}

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function formatAuditActionLabel(action: AgentAuditAction): string {
  switch (action) {
    case "REVEAL_SECRET":
      return "Instruções reveladas";
    case "SAVE_DRAFT":
      return "Rascunho salvo";
    case "DISCARD_DRAFT":
      return "Rascunho descartado";
    case "PUBLISH_VERSION":
      return "Versão publicada";
    case "ROLLBACK_VERSION":
      return "Rollback de versão";
    case "TOGGLE_ACTIVE":
      return "Status alterado";
    case "UPDATE_METADATA":
      return "Metadados atualizados";
    default:
      return action;
  }
}
