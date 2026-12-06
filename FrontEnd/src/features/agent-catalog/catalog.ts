import {
  BarChart3,
  Compass,
  FilePenLine,
  LayoutGrid,
  Lightbulb,
  ShieldCheck,
} from "lucide-react";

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
export type AgentCategory = Exclude<CategoryId, "todos">;

export interface AgentVersion {
  readonly label: string;
  readonly body: string;
}

export interface CatalogAgent {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: AgentCategory;
  readonly skillSummary: string;
  readonly reference?: AgentVersion;
  readonly draft?: AgentVersion;
}

export type CatalogState =
  | { readonly status: "ready"; readonly agents: readonly CatalogAgent[] }
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string };

export function getCategory(id: string | null) {
  return categoryTabs.find((category) => category.id === id);
}

export function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
