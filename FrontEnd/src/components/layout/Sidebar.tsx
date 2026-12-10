// FrontEnd/src/components/layout/Sidebar.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  Bot,
  Building2,
  Calendar,
  Check,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { CreateCompanyModal } from "@/components/company/CompanyOnboardingModal";
import { ROUTES, WORKSPACE_ROUTES } from "@/lib/constants/routes";
import { logout } from "@/lib/redux/slices/authSlice";
import { selectCurrentOrg } from "@/lib/redux/slices/organizationSlice";
import {
  clearCompanyState,
  selectAllCompanies,
  selectCurrentCompany,
  setCurrentCompany,
} from "@/lib/redux/slices/companySlice";
import { AppDispatch, RootState } from "@/lib/redux/store";

import { SIDEBAR_GROUPS, SidebarView, type SidebarSectionGroup } from "./SidebarView";

export { SIDEBAR_GROUPS, isSidebarItemActive } from "./SidebarView";
export type { SidebarNavItem, SidebarSectionGroup } from "./SidebarView";

const WORKSPACE_QUICK_TABS = [
  { tab: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
  { tab: "linha-editorial" as const, label: "Linha Editorial", icon: Compass },
  { tab: "calendario" as const, label: "Calendário", icon: Calendar },
  { tab: "temas" as const, label: "Temas", icon: BookOpen },
  { tab: "roteiros" as const, label: "Roteiros", icon: FileText },
] as const;

export type SidebarProps = {
  readonly isCollapsed?: boolean;
  readonly onToggleCollapse?: () => void;
  readonly isMobileOpen?: boolean;
  readonly onCloseMobile?: () => void;
  readonly workspaceName?: string;
  readonly userEmail?: string;
  readonly userRoleLabel?: string;
};

export function Sidebar({
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  workspaceName = "Roberto Zane",
  userEmail = "admin@legionaltaire.com.br",
  userRoleLabel = "Proprietário · Plano Pro",
}: SidebarProps) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const currentOrg = useSelector(selectCurrentOrg);
  const companies = useSelector(selectAllCompanies);
  const currentCompany = useSelector(selectCurrentCompany);
  const authUser = useSelector((state: RootState) => state.auth?.user);
  const profile = useSelector((state: RootState) => state.user?.profile);

  const profileRecord = profile as Record<string, unknown> | null;
  const resolvedWorkspaceName =
    (typeof profileRecord?.fullName === "string" && profileRecord.fullName.trim()) ||
    (typeof profileRecord?.name === "string" && profileRecord.name.trim()) ||
    authUser?.fullName ||
    workspaceName;

  const resolvedUserEmail =
    (typeof profileRecord?.email === "string" && profileRecord.email.trim()) ||
    authUser?.email ||
    userEmail;

  const normalizedRole = String(
    currentOrg?.role || authUser?.role || "member"
  ).toUpperCase();

  const isClientRole = normalizedRole === "CLIENT";
  const isExternalRole = normalizedRole === "EXTERNAL";
  const isRestrictedRole = isClientRole || isExternalRole;
  const authUserRole = String(authUser?.role || "").toUpperCase();
  const isAltaireAdmin =
    normalizedRole === "OWNER" ||
    normalizedRole === "ADMIN" ||
    authUserRole === "OWNER" ||
    authUserRole === "ADMIN" ||
    Boolean(profileRecord?.isAdmin);
  const userPlan = String(profileRecord?.plan || "FREE").toUpperCase();
  const canCreateCompany =
    !isRestrictedRole &&
    (isAltaireAdmin || userPlan === "PRO" || userPlan === "ENTERPRISE");

  const visibleSidebarGroups = useMemo((): readonly SidebarSectionGroup[] => {
    if (isClientRole) {
      return [
        {
          groupId: "portal-cliente",
          groupLabel: "ÁREA DO CLIENTE",
          items: [
            {
              id: "painel-do-dia",
              label: "Portal do Cliente",
              shortLabel: "Cliente",
              description: "Visualização exclusiva dos projetos liberados",
              href: WORKSPACE_ROUTES.portalCliente,
              matchPrefixes: ["/dashboard/cliente"],
              icon: LayoutDashboard,
              badge: "Exclusivo",
            },
          ],
        },
      ];
    }

    if (isExternalRole) {
      return [
        {
          groupId: "portal-externo",
          groupLabel: "WORKSPACE EXTERNO",
          items: [
            {
              id: "painel-do-dia",
              label: "Painel do Editor / Externo",
              shortLabel: "Externo",
              description: "Demandas e roteiros liberados para sua execução",
              href: WORKSPACE_ROUTES.portalExterno,
              matchPrefixes: ["/dashboard/externo"],
              icon: FileText,
              badge: "Exclusivo",
            },
          ],
        },
      ];
    }

    return SIDEBAR_GROUPS;
  }, [isClientRole, isExternalRole]);

  const [isCreateCompanyOpen, setIsCreateCompanyOpen] = useState<boolean>(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);

  const activeProjectIdInUrl = useMemo(() => {
    const match =
      pathname.match(/^\/dashboard\/editorial\/([^/]+)/) ??
      pathname.match(/^\/editorial\/([^/]+)/);
    return match?.[1] ?? null;
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    try {
      window.localStorage.removeItem("la-session-active");
      window.localStorage.removeItem("token");
      document.cookie = "active_company_id=; path=/; max-age=0";
    } catch {
      /* Ignora bloqueio de storage */
    }
    dispatch(clearCompanyState());
    dispatch(logout());
    router.push(ROUTES.login);
  };

  const activeCompanyName = currentCompany?.name || resolvedWorkspaceName;
  const activeCompanyBadge =
    currentCompany?.acronym?.slice(0, 3) ||
    activeCompanyName.trim().charAt(0).toUpperCase() ||
    "A";
  const canManageActiveCompany = Boolean(currentCompany?.isCompanyManager);

  return (
    <>
      <SidebarView
        pathname={pathname}
        groups={visibleSidebarGroups}
        isCollapsed={isCollapsed}
        onToggleCollapse={onToggleCollapse}
        isMobileOpen={isMobileOpen}
        onCloseMobile={onCloseMobile}
        activeCompanyName={activeCompanyName}
        activeCompanyBadge={activeCompanyBadge}
        companyLabel={currentCompany ? "Altaire · Empresa ativa" : "Altaire · Selecionar empresa"}
        onHelp={() => setIsHelpModalOpen(true)}
        onLogout={handleLogout}
        renderAccountMenu={({ collapsed, closeAccountMenu, mobileMode }) => (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            role="menu"
            className={clsx(
              "absolute z-50 mt-2 overflow-hidden rounded-la-xl border border-white/15 bg-[#090C14]/98 p-2 shadow-[0_24px_48px_rgba(0,0,0,0.85),0_0_40px_rgba(207,169,101,0.12)] backdrop-blur-2xl",
              collapsed ? "top-0 left-14 w-64" : "inset-x-0 w-full"
            )}
          >
            <div className="border-b border-white/10 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block font-la-mono text-[0.5625rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
                  Organização Altaire
                </span>
                <span className="font-la-mono text-[0.5625rem] text-la-text-muted">
                  {normalizedRole}
                </span>
              </div>
              <p className="mt-0.5 truncate font-la-sans text-[0.8125rem] font-semibold text-la-text-primary">
                {resolvedWorkspaceName}
              </p>
              <p className="truncate font-la-mono text-[0.6875rem] text-la-text-muted">
                {resolvedUserEmail}
              </p>
            </div>

            <div className="mt-1.5 flex max-h-48 flex-col gap-1 overflow-y-auto">
              <span className="px-2.5 py-1 font-la-mono text-[0.5625rem] uppercase tracking-[0.08em] text-la-text-muted">
                Empresas ({companies.length})
              </span>

              {companies.length === 0 ? (
                <div className="rounded-la-md border border-white/8 bg-black/40 px-2.5 py-2 font-la-sans text-[0.75rem] text-la-text-muted">
                  Nenhuma empresa vinculada ainda.
                </div>
              ) : (
                companies.map((company) => {
                  const isSelected = currentCompany?._id === company._id;
                  return (
                    <button
                      key={company._id}
                      type="button"
                      onClick={() => {
                        dispatch(setCurrentCompany(company._id));
                        closeAccountMenu();
                        if (mobileMode && onCloseMobile) onCloseMobile();
                      }}
                      className={clsx(
                        "flex w-full items-center justify-between gap-2 rounded-la-md border px-2.5 py-2 text-left transition-colors",
                        isSelected
                          ? "border-la-border-gold/40 bg-la-gold-faint"
                          : "border-transparent hover:bg-white/[0.05]"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={clsx(
                            "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-la-xs font-la-mono text-[0.5625rem] font-bold",
                            isSelected
                              ? "bg-la-gold text-la-text-inverse"
                              : "bg-white/10 text-la-text-primary"
                          )}
                        >
                          {company.acronym?.slice(0, 3) ||
                            company.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate font-la-sans text-[0.75rem] font-semibold text-la-text-primary">
                            {company.name}
                          </span>
                          {company.isCompanyManager ? (
                            <span className="font-la-mono text-[0.5625rem] text-la-gold-light">
                              Gestor
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {isSelected ? (
                        <Check
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-la-gold"
                        />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-1.5 flex flex-col gap-1 border-t border-white/10 pt-1.5">
              {canCreateCompany ? (
                <button
                  type="button"
                  onClick={() => {
                    closeAccountMenu();
                    setIsCreateCompanyOpen(true);
                  }}
                  className="flex items-center gap-2.5 rounded-la-md px-2.5 py-2 text-left font-la-sans text-[0.75rem] font-semibold text-la-gold-light transition-colors hover:bg-la-gold-faint"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Nova Empresa</span>
                </button>
              ) : null}

              {canManageActiveCompany && !isRestrictedRole ? (
                <Link
                  href="/dashboard/people"
                  onClick={() => {
                    closeAccountMenu();
                    if (mobileMode && onCloseMobile) onCloseMobile();
                  }}
                  className="flex items-center gap-2.5 rounded-la-md px-2.5 py-2 font-la-sans text-[0.75rem] text-la-text-secondary transition-colors hover:bg-white/[0.05] hover:text-la-text-primary"
                >
                  <Users
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-la-gold"
                  />
                  <span>Membros & Funções</span>
                </Link>
              ) : null}

              {!isRestrictedRole ? (
                <Link
                  href={WORKSPACE_ROUTES.configuracoes}
                  onClick={() => {
                    closeAccountMenu();
                    if (mobileMode && onCloseMobile) onCloseMobile();
                  }}
                  className="flex items-center gap-2.5 rounded-la-md px-2.5 py-2 font-la-sans text-[0.75rem] text-la-text-secondary transition-colors hover:bg-white/[0.05] hover:text-la-text-primary"
                >
                  <Building2
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-la-gold"
                  />
                  <span>Configurações da Empresa</span>
                </Link>
              ) : null}

              {isAltaireAdmin ? (
                <>
                  <Link
                    href="/dashboard/configuracoes/agentes"
                    onClick={() => {
                      closeAccountMenu();
                      if (mobileMode && onCloseMobile) onCloseMobile();
                    }}
                    className="flex items-center gap-2.5 rounded-la-md px-2.5 py-2 font-la-sans text-[0.75rem] font-medium text-la-gold-light transition-colors hover:bg-la-gold-faint"
                  >
                    <Bot
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-la-gold"
                    />
                    <span>Central de Agentes</span>
                  </Link>
                  <Link
                    href="/dashboard/master-admin"
                    onClick={() => {
                      closeAccountMenu();
                      if (mobileMode && onCloseMobile) onCloseMobile();
                    }}
                    className="flex items-center gap-2.5 rounded-la-md px-2.5 py-2 font-la-sans text-[0.75rem] font-medium text-la-gold-light transition-colors hover:bg-la-gold-faint"
                  >
                    <ShieldAlert
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-la-gold"
                    />
                    <span>Painel Master Admin</span>
                  </Link>
                </>
              ) : null}
            </div>

            <div className="mt-1.5 border-t border-white/10 pt-1.5">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-la-md px-2.5 py-2 text-left font-la-sans text-[0.75rem] font-medium text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200"
              >
                <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Encerrar sessão</span>
              </button>
            </div>
          </motion.div>
        )}
        renderProjectContext={(mobileMode) => activeProjectIdInUrl && (
          <div className="mt-1 mb-2 rounded-la-lg border border-la-border-gold/45 bg-[#0B0E17]/95 p-3 shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-la-gold"
                />
                <span className="font-la-mono text-[0.5625rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
                  Workspace Contextual Ativo
                </span>
              </div>
            </div>

            <p className="mt-1 w-full text-justify [text-align-last:left] hyphens-auto font-la-sans text-[0.75rem] leading-[1.45] text-la-text-secondary">
              As abas de estratégia e produção operam dentro deste projeto:
            </p>

            <div className="mt-2 grid grid-cols-1 gap-1 border-t border-white/8 pt-2">
              {WORKSPACE_QUICK_TABS.map((shortcut) => {
                const ShortcutIcon = shortcut.icon;
                return (
                  <Link
                    key={shortcut.tab}
                    href={WORKSPACE_ROUTES.projectTab(
                      activeProjectIdInUrl,
                      shortcut.tab
                    )}
                    onClick={() => {
                      if (mobileMode && onCloseMobile) onCloseMobile();
                    }}
                    className="flex items-center gap-2 rounded-la-xs px-2 py-1 font-la-sans text-[0.75rem] text-la-text-secondary transition-colors hover:bg-white/[0.04] hover:text-la-gold-light"
                  >
                    <ShortcutIcon className="h-3 w-3 shrink-0 text-la-gold/85" />
                    <span className="truncate">{shortcut.label}</span>
                  </Link>
                );
              })}
            </div>

            <Link
              href={WORKSPACE_ROUTES.centralEstrategica}
              onClick={() => {
                if (mobileMode && onCloseMobile) onCloseMobile();
              }}
              className="mt-2.5 inline-flex items-center gap-1 border-t border-white/8 pt-2 font-la-mono text-[0.625rem] font-semibold text-la-gold-light hover:underline"
            >
              <span>← Trocar de Projeto Editorial</span>
            </Link>
          </div>
        )}
      />
      {/* 4. MODAL PARA CRIAR NOVA EMPRESA */}
      {canCreateCompany ? (
        <CreateCompanyModal
          open={isCreateCompanyOpen}
          onClose={() => setIsCreateCompanyOpen(false)}
        />
      ) : null}

      {/* 3. MODAL RÁPIDO DE AJUDA & MÉTODO LEGION ALTAIRE */}
      <AnimatePresence>
        {isHelpModalOpen ? (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHelpModalOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="help-modal-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-[34rem] overflow-hidden rounded-la-xl border border-la-border-gold/55 bg-[#090C14]/98 p-6 shadow-[0_32px_72px_rgba(0,0,0,0.95)]"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2">
                  <Sparkles
                    aria-hidden="true"
                    className="h-4 w-4 text-la-gold"
                  />
                  <h2
                    id="help-modal-title"
                    className="font-la-sans text-[1.0625rem] font-semibold text-la-text-primary"
                  >
                    Sequência Oficial do Método Legion Altaire
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHelpModalOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-la-xs text-la-text-muted hover:text-la-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 w-full text-justify [text-align-last:left] hyphens-auto font-la-sans text-[0.8125rem] leading-[1.6] text-la-text-secondary">
                Para garantir que a IA nunca gere conteúdos genéricos ou misture
                ofertas diferentes, opere sempre seguindo a cadeia de contexto:
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {[
                  "01. Projeto Editorial → Isola o negócio, produto, campanha ou cliente.",
                  "02. Linha Editorial → Define promessa, ROMA, ICP, pilares e RETINA.",
                  "03. Calendário Editorial → Traduz a estratégia em agenda realista.",
                  "04. Temas → Gera e aloca pautas estratégicas nos slots.",
                  "05. Roteiros & Ativos → Produz peças prontas para gravação e design.",
                ].map((step) => (
                  <div
                    key={step}
                    className="rounded-la-md border border-white/10 bg-black/45 px-3 py-2 font-la-mono text-[0.75rem] text-la-gold-light"
                  >
                    {step}
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                <Link
                  href={ROUTES.contato}
                  onClick={() => setIsHelpModalOpen(false)}
                  className="font-la-mono text-[0.75rem] text-la-gold-light hover:underline"
                >
                  Falar com suporte humano →
                </Link>
                <button
                  type="button"
                  onClick={() => setIsHelpModalOpen(false)}
                  className="rounded-la-md bg-la-gold px-4 py-2 font-la-sans text-[0.8125rem] font-semibold text-la-text-inverse hover:bg-la-gold-light"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

export default Sidebar;