"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  Bot,
  Building2,
  ChevronsUpDown,
  FolderArchive,
  FolderKanban,
  HelpCircle,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  ShieldAlert,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import LogoBloco from "@/components/LogoBloco";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { WORKSPACE_ROUTES } from "@/lib/constants/routes";

export type SidebarNavItem = {
  readonly id:
    | "painel-do-dia"
    | "projetos-editoriais"
    | "biblioteca-de-conteudo"
    | "assets-e-arquivos"
    | "empresa-configuracoes"
    | "altaire-agentes"
    | "altaire-usuarios";
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly href: string;
  readonly matchPrefixes: readonly string[];
  readonly icon: typeof Radar;
  readonly badge?: string;
};

export type SidebarSectionGroup = {
  readonly groupId: string;
  readonly groupLabel: string;
  readonly items: readonly SidebarNavItem[];
};

export const SIDEBAR_GROUPS: readonly SidebarSectionGroup[] = [
  {
    groupId: "estrategia-editorial",
    groupLabel: "ESTRATÉGIA EDITORIAL",
    items: [
      {
        id: "painel-do-dia",
        label: "Painel do Dia",
        shortLabel: "Painel",
        description: "O que executar hoje nos projetos ativos",
        href: WORKSPACE_ROUTES.painelDoDia,
        matchPrefixes: ["/dashboard/painel-do-dia"],
        icon: Radar,
      },
      {
        id: "projetos-editoriais",
        label: "Projetos Editoriais",
        shortLabel: "Projetos",
        description: "Central Estratégica e entrada para workspaces",
        href: WORKSPACE_ROUTES.centralEstrategica,
        matchPrefixes: [
          "/dashboard/editorial",
          "/central-estrategica",
          "/editorial",
          "/onboarding",
        ],
        icon: FolderKanban,
        badge: "Central",
      },
    ],
  },
  {
    groupId: "execucao-e-biblioteca",
    groupLabel: "EXECUÇÃO E BIBLIOTECA",
    items: [
      {
        id: "biblioteca-de-conteudo",
        label: "Biblioteca de Conteúdo",
        shortLabel: "Biblioteca",
        description: "Acervo de roteiros, carrosséis, stories e ativos",
        href: WORKSPACE_ROUTES.bibliotecaConteudo,
        matchPrefixes: [
          "/dashboard/publicacoes",
          "/dashboard/biblioteca",
          "/biblioteca",
        ],
        icon: BookOpen,
      },
      {
        id: "assets-e-arquivos",
        label: "Assets e Arquivos",
        shortLabel: "Assets",
        description: "Identidade visual, fotos, B-rolls, provas e PDFs",
        href: WORKSPACE_ROUTES.assetsArquivos,
        matchPrefixes: [
          "/dashboard/armazenamento",
          "/dashboard/storage",
          "/dashboard/assets",
          "/assets",
        ],
        icon: FolderArchive,
      },
    ],
  },
  {
    groupId: "empresa",
    groupLabel: "EMPRESA",
    items: [
      {
        id: "empresa-configuracoes",
        label: "Configurações da Empresa",
        shortLabel: "Empresa",
        description: "Dados, timbrado, marcas, membros e portabilidade",
        href: WORKSPACE_ROUTES.empresa,
        matchPrefixes: ["/dashboard/empresa", "/dashboard/people"],
        icon: Building2,
      },
    ],
  },
] as const;

export const ALTAIRE_ADMIN_GROUP: SidebarSectionGroup = {
  groupId: "altaire",
  groupLabel: "ALTAIRE",
  items: [
    {
      id: "altaire-agentes",
      label: "Agentes de IA",
      shortLabel: "Agentes",
      description: "Catálogo, modelos, prompts e credenciais de IA",
      href: WORKSPACE_ROUTES.altaireAgentes,
      matchPrefixes: [
        "/dashboard/altaire/agentes",
        "/dashboard/configuracoes/agentes",
      ],
      icon: Bot,
    },
    {
      id: "altaire-usuarios",
      label: "Usuários e Planos",
      shortLabel: "Usuários",
      description: "Governança global de usuários e assinaturas",
      href: WORKSPACE_ROUTES.altaireUsuarios,
      matchPrefixes: [
        "/dashboard/altaire/usuarios",
        "/dashboard/master-admin",
      ],
      icon: ShieldAlert,
    },
  ],
};

export function isSidebarItemActive(
  pathname: string,
  item: SidebarNavItem
): boolean {
  if (item.id === "painel-do-dia") {
    return (
      pathname === "/dashboard" ||
      pathname.startsWith("/dashboard/painel-do-dia")
    );
  }

  if (pathname === item.href) {
    return true;
  }

  return item.matchPrefixes.some((prefix) => pathname.startsWith(prefix));
}

type AccountMenuContext = {
  readonly collapsed: boolean;
  readonly mobileMode: boolean;
  readonly closeAccountMenu: () => void;
};

export function SidebarView({
  pathname,
  groups = SIDEBAR_GROUPS,
  isCollapsed = false,
  isMobileOpen = false,
  onToggleCollapse,
  onCloseMobile,
  activeCompanyName,
  activeCompanyBadge,
  companyLabel,
  onHelp,
  onLogout,
  renderAccountMenu,
  renderProjectContext,
  preview,
}: {
  readonly pathname: string;
  readonly groups?: readonly SidebarSectionGroup[];
  readonly isCollapsed?: boolean;
  readonly isMobileOpen?: boolean;
  readonly onToggleCollapse?: () => void;
  readonly onCloseMobile?: () => void;
  readonly activeCompanyName: string;
  readonly activeCompanyBadge: string;
  readonly companyLabel: string;
  readonly onHelp?: () => void;
  readonly onLogout?: () => void;
  readonly renderAccountMenu?: (context: AccountMenuContext) => ReactNode;
  readonly renderProjectContext?: (mobileMode: boolean) => ReactNode;
  readonly preview?: { readonly agentsHref: string; readonly restoreMenuFocus: () => void };
}) {
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const canOpenAccount = Boolean(renderAccountMenu);

  useEffect(() => {
    if (!canOpenAccount) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [canOpenAccount]);

  const monogramClass = "inline-flex h-9 w-9 items-center justify-center rounded-la-md border border-la-border-gold/55 bg-la-gold-faint font-la-mono text-[0.8125rem] font-bold text-la-gold-light shadow-[0_0_16px_rgba(207,169,101,0.2)] transition-colors hover:border-la-gold";

  const renderSidebarContent = (mobileMode: boolean) => {
    const collapsed = mobileMode ? false : isCollapsed;


    return (
      <div className="relative flex h-full w-full flex-col justify-between select-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-la-gold/25 via-white/8 to-transparent"
        />

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3.5 pt-4 scrollbar-none">
          {/* 1. Topo: Marca Altaire Legion + Botão de Recolher/Fechar */}
          <div
            className={clsx(
              "flex items-center border-b border-white/8 pb-3.5",
              collapsed ? "justify-center" : "justify-between px-1"
            )}
          >
            {!collapsed ? (
              <LogoBloco
                orientation="horizontal"
                size="sm"
                tone="public-dark"
                href={preview ? null : WORKSPACE_ROUTES.painelDoDia}
              />
            ) : preview ? (
              <span role="img" aria-label="Legion Altaire" className={monogramClass}>LA</span>
            ) : (
              <Link
                href={WORKSPACE_ROUTES.painelDoDia}
                aria-label="Ir para o Painel do Dia"
                title="Legion Altaire — Painel do Dia"
                className={monogramClass}
              >
                LA
              </Link>
            )}

            {mobileMode ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar menu lateral"
                className="inline-flex h-8 w-8 items-center justify-center rounded-la-md border border-white/12 bg-white/[0.04] text-la-text-secondary transition-colors hover:border-la-border-gold hover:text-la-gold-light"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={
                  collapsed
                    ? "Expandir barra lateral"
                    : "Recolher barra lateral"
                }
                title={
                  collapsed
                    ? "Expandir barra lateral"
                    : "Recolher barra lateral"
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-la-md border border-white/10 bg-white/[0.03] text-la-text-secondary transition-colors hover:border-la-border-gold/60 hover:text-la-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold-light"
              >
                {collapsed ? (
                  <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* 2. Seletor de Empresa dentro da Organização Altaire */}
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsAccountMenuOpen((prev) => !prev)}
              disabled={!renderAccountMenu}
              aria-expanded={renderAccountMenu ? isAccountMenuOpen : undefined}
              aria-haspopup={renderAccountMenu ? "menu" : undefined}
              title={preview ? "Ambiente local" : `Altaire · Empresa: ${activeCompanyName}`}
              className={clsx(
                "group flex w-full items-center rounded-la-lg border border-white/12 bg-[#0B0F18]/90 transition-all duration-180",
                renderAccountMenu && "hover:border-la-border-gold/60 hover:bg-[#101522]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold-light",
                collapsed
                  ? "justify-center p-2"
                  : "justify-between gap-2.5 px-3 py-2.5"
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-la-md border border-la-gold/60 bg-la-gold font-la-mono text-[0.75rem] font-bold text-la-text-inverse shadow-[0_0_14px_rgba(207,169,101,0.3)]">
                  {activeCompanyBadge}
                </span>

                {!collapsed ? (
                  <div className="flex min-w-0 flex-col text-left">
                    <span className="truncate font-la-sans text-[0.875rem] font-semibold leading-tight text-la-text-primary">
                      {activeCompanyName}
                    </span>
                    <span className="truncate font-la-mono text-[0.625rem] uppercase tracking-[0.06em] text-la-gold-light">
                      {companyLabel}
                    </span>
                  </div>
                ) : null}
              </div>

              {!collapsed ? (
                <ChevronsUpDown
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-la-text-muted transition-colors group-hover:text-la-gold-light"
                />
              ) : null}
            </button>

            <AnimatePresence>
              {isAccountMenuOpen && renderAccountMenu?.({
                collapsed,
                mobileMode,
                closeAccountMenu: () => setIsAccountMenuOpen(false),
              })}
            </AnimatePresence>
          </div>

          {/* 3. Navegação Principal Global em 3 Blocos */}
          <nav
            aria-label="Navegação Global do Sistema Operacional Editorial"
            className="mt-1 flex flex-col gap-5"
          >
            {groups.map((group) => (
              <div key={group.groupId} className="flex flex-col gap-1.5">
                {!collapsed ? (
                  <span className="px-2.5 font-la-mono text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-la-text-muted">
                    {group.groupLabel}
                  </span>
                ) : (
                  <div
                    aria-hidden="true"
                    className="mx-auto my-1 h-px w-6 bg-white/10"
                  />
                )}

                <div className="flex flex-col gap-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isSidebarItemActive(pathname, item);

                    const itemClass = clsx(
                      "group relative flex items-center rounded-la-lg transition-all duration-180",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold-light",
                      collapsed ? "h-10 w-full justify-center px-0" : "min-h-[2.625rem] justify-between px-3 py-2",
                      active
                        ? "border border-la-border-gold/65 bg-la-gold-faint font-semibold text-la-gold-light shadow-[0_0_20px_rgba(207,169,101,0.14)]"
                        : "border border-transparent text-la-text-secondary hover:border-white/8 hover:bg-white/[0.035] hover:text-la-text-primary"
                    );
                    const itemTitle = preview && !active
                      ? item.label + " · Fora da prévia"
                      : collapsed ? item.label + " — " + item.description : item.description;
                    const itemContent = (
                      <>
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="absolute top-2 bottom-2 left-0 w-1 rounded-r-la-full bg-la-gold shadow-[0_0_8px_#CFA965]"
                          />
                        ) : null}

                        <div
                          className={clsx(
                            "flex min-w-0 items-center",
                            collapsed ? "justify-center" : "gap-3"
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className={clsx(
                              "h-4 w-4 shrink-0 transition-colors",
                              active
                                ? "text-la-gold"
                                : "text-la-text-muted group-hover:text-la-gold-light"
                            )}
                          />

                          {!collapsed ? (
                            <span className="truncate font-la-sans text-[0.875rem] leading-tight">
                              {item.label}
                            </span>
                          ) : null}
                        </div>

                        {!collapsed && item.badge ? (
                          <span
                            className={clsx(
                              "rounded-la-full px-2 py-0.5 font-la-mono text-[0.5625rem] font-semibold uppercase tracking-[0.06em]",
                              active
                                ? "border border-la-gold/60 bg-la-gold/20 text-la-gold-light"
                                : "border border-white/10 bg-black/45 text-la-text-muted"
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </>
                    );

                    if (preview) {
                      if (item.id !== "altaire-agentes") {
                        return (
                          <div key={item.id} role="link" aria-label={itemTitle} aria-disabled="true" title={itemTitle} className={clsx(itemClass, "cursor-default opacity-70")}>
                            {itemContent}
                          </div>
                        );
                      }
                      return (
                        <div key={item.id} className="flex flex-col gap-1">
                          <a href={preview.agentsHref} aria-label={item.label} aria-current={collapsed ? "page" : "location"} title={itemTitle} className={itemClass} onClick={mobileMode ? onCloseMobile : undefined}>
                            {itemContent}
                          </a>
                          {!collapsed && (
                            <a href={preview.agentsHref} aria-current="page" className="ml-5 rounded-la-xs border-l border-la-border-gold py-1.5 pl-3 font-la-sans text-xs font-semibold text-la-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold-light" onClick={mobileMode ? onCloseMobile : undefined}>
                              Agentes de IA
                            </a>
                          )}
                        </div>
                      );
                    }

                    return (
                      <Link key={item.id} href={item.href} aria-current={active ? "page" : undefined} onClick={mobileMode ? onCloseMobile : undefined} title={itemTitle} className={itemClass}>
                        {itemContent}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {!collapsed && renderProjectContext?.(mobileMode)}
        </div>

        {/* Rodapé da Sidebar */}
        <div className="flex flex-col gap-1.5 border-t border-white/10 px-3.5 py-3.5">
          <button
            type="button"
            onClick={onHelp}
            disabled={!onHelp}
            title={onHelp ? "Ajuda e Suporte Metodológico" : "Ajuda e Suporte fora da prévia"}
            className={clsx(
              "flex items-center rounded-la-lg border border-transparent text-la-text-secondary transition-colors hover:border-white/8 hover:bg-white/[0.035] hover:text-la-text-primary",
              preview && "pointer-events-none opacity-65",
              collapsed
                ? "h-9 w-full justify-center"
                : "justify-between px-3 py-2"
            )}
          >
            <span className="flex items-center gap-2.5">
              <HelpCircle
                aria-hidden="true"
                className="h-4 w-4 text-la-gold/85"
              />
              {!collapsed ? (
                <span className="font-la-sans text-[0.8125rem]">
                  Ajuda e Suporte
                </span>
              ) : null}
            </span>
            {!collapsed ? (
              <span className="font-la-mono text-[0.5625rem] uppercase text-la-text-muted">
                Guia
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onLogout}
            disabled={!onLogout}
            title={onLogout ? "Encerrar sessão com segurança" : "Saída fora da prévia"}
            className={clsx(
              "flex items-center rounded-la-lg border border-transparent text-la-text-secondary transition-colors hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-200",
              preview && "pointer-events-none opacity-65",
              collapsed
                ? "h-9 w-full justify-center"
                : "justify-between px-3 py-2"
            )}
          >
            <span className="flex items-center gap-2.5">
              <LogOut aria-hidden="true" className="h-4 w-4" />
              {!collapsed ? (
                <span className="font-la-sans text-[0.8125rem]">Sair</span>
              ) : null}
            </span>
          </button>

          {!collapsed ? (
            <div className="mt-1 flex items-center justify-between rounded-la-md border border-white/8 bg-black/40 px-2.5 py-1.5 font-la-mono text-[0.5625rem] text-la-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-la-full bg-la-gold shadow-[0_0_6px_#CFA965]" />
                <span>Legion OS v1.0</span>
              </span>
              <span className="text-la-gold-light">{preview ? "Prévia" : "Ativo"}</span>
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. SIDEBAR FIXA DESKTOP (>= 1024px) */}
      <aside
        aria-label="Barra Lateral Principal"
        className={clsx(
          "hidden shrink-0 border-r border-white/10 bg-[#06080E]/95 transition-[width] duration-250 ease-out lg:flex lg:flex-col",
          preview && "sticky top-0 h-dvh self-start motion-reduce:transition-none",
          isCollapsed ? "lg:w-[4.75rem]" : "lg:w-[17.5rem]"
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* 2. DRAWER LATERAL MOBILE / TABLET (< 1024px) */}
      {preview ? (
        <Sheet open={isMobileOpen} onOpenChange={(open) => { if (!open) onCloseMobile?.(); }}>
          <SheetContent
            side="left"
            hideClose
            aria-describedby={undefined}
            overlayClassName="z-[120] bg-black/75 backdrop-blur-sm lg:hidden"
            className="z-[130] flex h-dvh w-[18.5rem] max-w-[86vw] flex-col border-la-border-visible bg-la-canvas/98 p-0 shadow-[var(--la-elevation-3)] sm:max-w-[86vw] lg:hidden"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              preview.restoreMenuFocus();
            }}
          >
            <SheetTitle className="sr-only">Menu de navegação móvel</SheetTitle>
            {renderSidebarContent(true)}
          </SheetContent>
        </Sheet>
      ) : (
      <AnimatePresence>
        {isMobileOpen ? (
          <div className="fixed inset-0 z-[120] flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              aria-hidden="true"
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "tween",
                duration: 0.24,
                ease: [0.16, 1, 0.3, 1],
              }}
              aria-label="Menu de navegação móvel"
              className="relative z-[130] flex h-full w-[18.5rem] max-w-[86vw] flex-col border-r border-white/15 bg-[#06080E]/98 shadow-[0_24px_64px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
      )}
    </>
  );
}
