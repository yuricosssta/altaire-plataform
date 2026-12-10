"use client";

import {
  AlertTriangle,
  Bot,
  KeyRound,
  Lock,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";
import { Sheet } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AgentConfigListItem } from "@/types/agentConfig";
import { AgentDetails } from "./AgentDetails";
import {
  categoryTabs,
  getCategory,
  normalizeSearch,
  type CatalogAgent,
  type CatalogState,
  type CategoryId,
} from "./catalog";
import { focusClass, tabClass } from "./styles";

type CatalogQuery = {
  categoria?: CategoryId | null;
  agente?: CatalogAgent["agentKey"] | null;
};

const emptyPanelClass =
  "flex flex-col items-center justify-center rounded-la-xl border border-white/10 bg-[#0B0F18]/80 p-12 text-center";
const primaryActionClass = `inline-flex min-h-[2.375rem] items-center gap-1.5 rounded-la-md bg-la-gold px-3.5 py-1.5 font-la-sans text-xs font-bold text-la-text-inverse transition-colors hover:bg-la-gold-light motion-reduce:transition-none ${focusClass}`;

function CatalogFeedback({
  state,
}: {
  readonly state: Exclude<CatalogState, { status: "ready" }>;
}) {
  if (state.status === "loading") {
    return (
      <p
        className="px-4 py-10 text-center text-sm text-la-text-secondary"
        role="status"
      >
        Carregando agentes…
      </p>
    );
  }

  if (state.status === "forbidden") {
    return (
      <div className={emptyPanelClass} role="alert">
        <ShieldAlert className="size-10 text-red-400" />
        <h3 className="mt-3 font-la-sans text-base font-bold text-la-text-primary">
          Acesso restrito à organização Altaire
        </h3>
        <p className="mt-1 max-w-md font-la-sans text-xs text-la-text-secondary">
          {state.message}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1 px-4 py-10 text-center" role="alert">
      <p className="font-semibold">Falha ao carregar o catálogo</p>
      <p className="text-sm text-la-text-secondary">{state.message}</p>
    </div>
  );
}

function CatalogRows({
  agents,
  onOpen,
}: {
  readonly agents: readonly CatalogAgent[];
  readonly onOpen: (key: string, event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <ul
      aria-label="Agentes encontrados"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {agents.map((agent) => {
        const area = getCategory(agent.category);
        const AreaIcon = area?.icon ?? Bot;

        return (
          <li
            key={agent.agentKey}
            className="flex min-w-0 flex-col justify-between rounded-la-xl border border-white/10 bg-[#0B0F18]/95 p-5 transition-all hover:border-la-border-gold/60 hover:shadow-[0_16px_40px_rgba(0,0,0,0.75)] motion-reduce:transition-none"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="inline-flex items-center gap-1.5 rounded-la-md border border-la-border-gold/45 bg-la-gold-faint px-2.5 py-1 font-la-mono text-[0.6875rem] font-bold text-la-gold-light">
                  <AreaIcon
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-la-gold"
                  />
                  {area?.label}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  {agent.hasDraft ? (
                    <span className="rounded-la-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-la-mono text-[0.625rem] font-semibold text-amber-200">
                      Rascunho
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "rounded-la-full border px-2 py-0.5 font-la-mono text-[0.625rem] font-semibold",
                      agent.isActive
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-white/15 bg-white/5 text-la-text-muted",
                    )}
                  >
                    {agent.isActive ? "Ativo" : "Inativo"}
                  </span>
                  <span className="font-la-mono text-[0.6875rem] text-la-text-muted">
                    {agent.publishedVersionNumber
                      ? `v${agent.publishedVersionNumber}`
                      : "Não publicado"}
                  </span>
                </div>
              </div>

              <h3 className="mt-3 font-la-sans text-base leading-snug font-bold text-la-text-primary">
                {agent.name}
              </h3>
              <p className="mt-1 font-la-sans text-xs leading-relaxed text-la-text-secondary">
                {agent.description}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
              <span className="inline-flex items-center gap-1 font-la-mono text-[0.6875rem] text-la-text-muted">
                <Lock aria-hidden="true" className="size-3 text-la-gold/80" />
                Instruções cifradas
              </span>
              <button
                type="button"
                aria-label={"Configurar agente " + agent.name}
                onClick={(event) => onOpen(agent.agentKey, event)}
                className={primaryActionClass}
              >
                <Settings2 aria-hidden="true" className="size-3.5" /> Configurar
                agente
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function AgentCatalog({
  catalog,
  onAgentUpdated,
}: {
  readonly catalog: CatalogState;
  readonly onAgentUpdated?: (updated: AgentConfigListItem) => void;
}) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const agents = catalog.status === "ready" ? catalog.agents : [];
  const encryptionConfigured =
    catalog.status === "ready" ? catalog.encryptionConfigured : true;

  const rawCategory = params.get("categoria");
  const category = getCategory(rawCategory);
  const activeCategory = category?.id ?? "todos";
  const rawAgent = params.get("agente");
  const selectedAgent = agents.find((agent) => agent.agentKey === rawAgent);
  const invalidCategory = rawCategory !== null && !category;
  const invalidAgent =
    catalog.status === "ready" && rawAgent !== null && !selectedAgent;
  const normalizedSearch = normalizeSearch(search);
  const visibleAgents = agents.filter(
    (agent) =>
      (activeCategory === "todos" || agent.category === activeCategory) &&
      [agent.name, agent.description, agent.agentKey].some((value) =>
        normalizeSearch(value).includes(normalizedSearch),
      ),
  );

  function updateQuery(
    changes: CatalogQuery,
    mode: "push" | "replace" = "push",
    detailEntry = false,
  ) {
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    if (url.href === window.location.href) return;

    if (mode === "push")
      window.history.pushState({ agentCatalogDetails: detailEntry }, "", url);
    else window.history.replaceState(null, "", url);
  }

  function clearFilters() {
    setSearch("");
    updateQuery({ categoria: null });
  }

  function openAgent(key: string, event: MouseEvent<HTMLButtonElement>) {
    detailsTrigger.current = event.currentTarget;
    updateQuery({ agente: key as CatalogAgent["agentKey"] }, "push", true);
  }

  function closeAgent() {
    if (window.history.state?.agentCatalogDetails) window.history.back();
    else updateQuery({ agente: null }, "replace");
  }

  return (
    <Tabs
      value={activeCategory}
      activationMode="manual"
      onValueChange={(value) => {
        const nextCategory = getCategory(value);
        if (nextCategory)
          updateQuery({
            categoria: nextCategory.id === "todos" ? null : nextCategory.id,
          });
      }}
      className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 pb-28"
    >
      <header
        id="central-de-agentes"
        className="relative overflow-hidden rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[image:var(--la-gradient-border-gold-top)]"
        />

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-la-full border border-la-border-gold/45 bg-la-gold-faint px-3 py-1 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
              <Shield aria-hidden="true" className="size-3.5 text-la-gold" />
              Organização Altaire · OWNER / ADMIN
            </span>
            <h1 className="mt-2.5 font-la-sans text-2xl font-bold tracking-tight text-la-text-primary sm:text-[1.75rem]">
              Central de Agentes
            </h1>
            <p className="mt-1 max-w-2xl text-justify [text-align-last:left] hyphens-auto font-la-sans text-sm text-la-text-secondary">
              Gerencie as instruções secretas dos agentes de IA da plataforma. Os
              prompts são criptografados em repouso e nunca são expostos aos
              usuários das empresas e marcas.
            </p>
          </div>

          <div
            className={cn(
              "inline-flex min-h-[2.5rem] items-center gap-2 self-start rounded-la-md border px-3.5 py-2 font-la-mono text-xs lg:self-auto",
              encryptionConfigured
                ? "border-la-border-gold/40 bg-black/45 text-la-text-secondary"
                : "border-amber-500/45 bg-amber-500/10 text-amber-200",
            )}
          >
            {encryptionConfigured ? (
              <KeyRound
                aria-hidden="true"
                className="size-3.5 shrink-0 text-la-gold"
              />
            ) : (
              <AlertTriangle
                aria-hidden="true"
                className="size-3.5 shrink-0 text-amber-300"
              />
            )}
            <span>
              <span className="block font-semibold text-la-text-primary">
                {encryptionConfigured
                  ? "AES-256-GCM ativo"
                  : "Chave de criptografia ausente"}
              </span>
              {encryptionConfigured
                ? "Instruções protegidas em repouso."
                : "Configure AGENT_CONFIG_ENCRYPTION_KEYS."}
            </span>
          </div>
        </div>

        <TabsList
          aria-label="Áreas de atuação"
          className="mt-6 flex flex-wrap justify-start gap-2 rounded-none border-0 border-t border-white/10 bg-transparent p-0 pt-4"
        >
          {categoryTabs.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id} className={tabClass}>
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-la-text-muted group-data-[state=active]:text-la-gold"
              />
              <span>{label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </header>

      <section aria-labelledby="catalog-title" className="grid min-w-0 gap-4">
        <h2 id="catalog-title" className="sr-only">
          Catálogo de agentes
        </h2>
        <div className="flex flex-col gap-3 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-4">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-la-text-muted"
            />
            <input
              ref={searchInput}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Buscar agente por nome ou finalidade"
              placeholder="Buscar agente por nome, chave ou finalidade"
              className={cn(
                "min-h-[2.625rem] w-full rounded-la-md border border-white/12 bg-black/50 pr-4 pl-10 font-la-sans text-xs text-la-text-primary placeholder:text-la-text-muted focus:border-la-gold",
                focusClass,
              )}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-3">
            <p role="status" className="font-la-mono text-xs text-la-text-secondary">
              {catalog.status === "ready"
                ? visibleAgents.length +
                  " " +
                  (visibleAgents.length === 1 ? "resultado" : "resultados")
                : ""}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className={cn(
                "inline-flex min-h-[2.375rem] items-center rounded-la-md px-2 font-la-mono text-xs font-semibold text-la-gold-light hover:underline",
                focusClass,
              )}
            >
              Limpar filtros
            </button>
          </div>
        </div>

        {(invalidCategory || invalidAgent) && (
          <div className="flex flex-wrap items-center gap-x-3 rounded-la-md border border-la-border-visible px-3 py-2 text-sm text-la-text-secondary">
            <p role="status">
              {invalidCategory &&
                "Área de atuação não encontrada. Exibindo todos os agentes. "}
              {invalidAgent && "Agente não encontrado."}
            </p>
            <button
              type="button"
              className={cn(
                "min-h-10 rounded-la-sm px-1 text-la-text-primary underline underline-offset-4",
                focusClass,
              )}
              onClick={() =>
                updateQuery(
                  {
                    ...(invalidCategory && { categoria: null }),
                    ...(invalidAgent && { agente: null }),
                  },
                  "replace",
                )
              }
            >
              Corrigir endereço
            </button>
          </div>
        )}

        {categoryTabs.map((tab) => (
          <TabsContent
            key={tab.id}
            value={tab.id}
            className="mt-0 min-w-0 rounded-la-lg focus-visible:ring-la-gold focus-visible:ring-offset-la-surface-1"
          >
            {tab.id === activeCategory &&
              (catalog.status !== "ready" ? (
                <CatalogFeedback state={catalog} />
              ) : visibleAgents.length ? (
                <CatalogRows agents={visibleAgents} onOpen={openAgent} />
              ) : (
                <div className={emptyPanelClass}>
                  <Bot aria-hidden="true" className="size-10 text-la-gold/70" />
                  <h3 className="mt-3 font-la-sans text-base font-bold text-la-text-primary">
                    {agents.length
                      ? "Nenhum agente corresponde aos filtros"
                      : "Nenhum agente cadastrado"}
                  </h3>
                  {agents.length > 0 && (
                    <p className="mt-1 max-w-md font-la-sans text-xs text-la-text-secondary">
                      Tente outro nome, finalidade ou área de atuação.
                    </p>
                  )}
                </div>
              ))}
          </TabsContent>
        ))}
      </section>

      <Sheet
        open={Boolean(selectedAgent)}
        onOpenChange={(open) => {
          if (!open && selectedAgent) closeAgent();
        }}
      >
        <AnimatePresence mode="wait">
          {selectedAgent && (
            <AgentDetails
              key={selectedAgent.agentKey}
              agent={selectedAgent}
              onAgentUpdated={(updated) => onAgentUpdated?.(updated)}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                const trigger = detailsTrigger.current;
                (trigger?.isConnected ? trigger : searchInput.current)?.focus({
                  preventScroll: true,
                });
              }}
            />
          )}
        </AnimatePresence>
      </Sheet>
    </Tabs>
  );
}
