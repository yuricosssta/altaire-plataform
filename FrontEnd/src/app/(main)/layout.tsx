// FrontEnd/src/app/(main)/layout.tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Loader2, Sparkles, X } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import {
  EditorialWorkspaceProvider,
  useEditorialWorkspace,
} from "@/lib/context/EditorialWorkspaceContext";
import {
  selectIsAuthenticated,
  setAuthState,
} from "@/lib/redux/slices/authSlice";
import { fetchUserProfile } from "@/lib/redux/slices/userSlice";
import {
  fetchMyOrganizations,
  selectCurrentOrg,
} from "@/lib/redux/slices/organizationSlice";
import {
  fetchCompanyBrands,
  fetchMyCompanies,
  selectAllCompanies,
  selectCompanyStatus,
  selectCurrentCompany,
} from "@/lib/redux/slices/companySlice";
import { AppDispatch, RootState } from "@/lib/redux/store";

const SIDEBAR_COLLAPSED_STORAGE_KEY = "la-sidebar-collapsed";
const WELCOME_BANNER_DISMISSED_KEY = "la-welcome-banner-dismissed-session";

function MainDashboardShellInner({
  children,
}: {
  readonly children: ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const authUser = useSelector((state: RootState) => state.auth?.user);
  const userProfile = useSelector((state: RootState) => state.user?.profile);
  const userStatus = useSelector((state: RootState) => state.user?.status);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentOrg = useSelector(selectCurrentOrg);
  const companies = useSelector(selectAllCompanies);
  const currentCompany = useSelector(selectCurrentCompany);
  const companyStatus = useSelector(selectCompanyStatus);
  const { workspaceName, userFullName, userEmail, topPriorityProject } =
    useEditorialWorkspace();

  const normalizedRole = String(
    currentOrg?.role || authUser?.role || "member"
  ).toLowerCase();
  const isClientRole = normalizedRole === "client";
  const isExternalRole = normalizedRole === "external";
  const isRestrictedRole = isClientRole || isExternalRole;
  const authUserRole = String(authUser?.role || "").toLowerCase();
  const isAltaireAdmin =
    normalizedRole === "owner" ||
    normalizedRole === "admin" ||
    authUserRole === "owner" ||
    authUserRole === "admin" ||
    Boolean((userProfile as Record<string, unknown> | null)?.isAdmin);
  const isUserProfileSettled =
    userStatus === "succeeded" || userStatus === "failed";

  const hasCompanies = companies.length > 0;
  const isNoCompanyPage =
    pathname === "/sem-empresa" || pathname.startsWith("/sem-empresa/");
  const isAccountPage =
    pathname === "/dashboard/conta" || pathname.startsWith("/dashboard/conta/");
  const isMasterAdminPage = pathname.startsWith("/dashboard/master-admin");
  const isAltaireAgentsPage = pathname.startsWith(
    "/dashboard/configuracoes/agentes"
  );
  const isAltaireAdminRoute =
    pathname === "/dashboard/altaire" ||
    pathname.startsWith("/dashboard/altaire/") ||
    isMasterAdminPage ||
    isAltaireAgentsPage;
  const isCheckingCompanies =
    !isNoCompanyPage &&
    !isAccountPage &&
    !(isAltaireAdmin && isAltaireAdminRoute) &&
    (companyStatus === "idle" || companyStatus === "loading");
  const mustBlockWithoutCompany =
    !isNoCompanyPage &&
    !isAccountPage &&
    !(isAltaireAdmin && isAltaireAdminRoute) &&
    (companyStatus === "succeeded" || companyStatus === "failed") &&
    !hasCompanies;

  useEffect(() => {
    if (isAuthenticated && userStatus === "idle") {
      dispatch(fetchUserProfile());
    }
  }, [isAuthenticated, userStatus, dispatch]);

  useEffect(() => {
    if (isAuthenticated && companyStatus === "idle") {
      dispatch(fetchMyCompanies({ bootstrap: true }));
    }
  }, [isAuthenticated, companyStatus, dispatch]);

  useEffect(() => {
    if (currentCompany?._id) {
      dispatch(fetchCompanyBrands(currentCompany._id));
      try {
        document.cookie = `active_company_id=${currentCompany._id}; path=/; SameSite=Lax`;
      } catch {
        /* Ignora bloqueio de cookie */
      }
    }
  }, [currentCompany?._id, dispatch]);

  const isCheckingAltairePermission =
    isAltaireAdminRoute && !isAltaireAdmin && !isUserProfileSettled;
  const mustBlockNonAdminFromAltaire =
    isAltaireAdminRoute && !isAltaireAdmin && isUserProfileSettled;

  useEffect(() => {
    if (mustBlockNonAdminFromAltaire) {
      router.replace(hasCompanies ? "/dashboard" : "/sem-empresa");
      return;
    }

    if (mustBlockWithoutCompany && !isNoCompanyPage) {
      router.replace("/sem-empresa");
      return;
    }

    if (
      companyStatus === "succeeded" &&
      hasCompanies &&
      !isNoCompanyPage &&
      !isAccountPage
    ) {
      if (isClientRole && !pathname.startsWith("/dashboard/cliente")) {
        router.replace("/dashboard/cliente");
      } else if (isExternalRole && !pathname.startsWith("/dashboard/externo")) {
        router.replace("/dashboard/externo");
      }
    }
  }, [
    mustBlockNonAdminFromAltaire,
    mustBlockWithoutCompany,
    isNoCompanyPage,
    isAccountPage,
    companyStatus,
    hasCompanies,
    isClientRole,
    isExternalRole,
    pathname,
    router,
  ]);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [showWelcomeMicroBanner, setShowWelcomeMicroBanner] =
    useState<boolean>(false);

  useEffect(() => {
    try {
      const savedCollapsed = window.localStorage.getItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY
      );
      if (savedCollapsed === "true") {
        setIsSidebarCollapsed(true);
      }

      const dismissedBanner = window.sessionStorage.getItem(
        WELCOME_BANNER_DISMISSED_KEY
      );
      if (!dismissedBanner) {
        setShowWelcomeMicroBanner(true);
      }
    } catch {
      /* Ignora bloqueio de storage */
    }
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          SIDEBAR_COLLAPSED_STORAGE_KEY,
          String(next)
        );
      } catch {
        /* Ignora bloqueio de storage */
      }
      return next;
    });
  };

  const handleDismissWelcomeBanner = () => {
    setShowWelcomeMicroBanner(false);
    try {
      window.sessionStorage.setItem(WELCOME_BANNER_DISMISSED_KEY, "true");
    } catch {
      /* Ignora bloqueio de storage */
    }
  };

  if (isNoCompanyPage) {
    return <>{children}</>;
  }

  if (isCheckingCompanies || isCheckingAltairePermission) {
    return (
      <div
        data-la-surface="dark"
        className="flex min-h-screen items-center justify-center bg-background text-foreground"
      >
        <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card px-8 py-6 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm font-medium text-foreground">
            {isCheckingAltairePermission
              ? "Verificando permissões..."
              : "Carregando suas empresas..."}
          </p>
        </div>
      </div>
    );
  }

  if (mustBlockWithoutCompany || mustBlockNonAdminFromAltaire) {
    return null;
  }

  return (
    <WorkspaceShell
      sidebar={<Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        workspaceName={workspaceName}
        userEmail={userEmail}
      />}
      header={<Header
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          workspaceName={workspaceName}
          userFullName={userFullName}
          autosaveStatus="saved"
        />}
      banner={<AnimatePresence initial={false}>
          {showWelcomeMicroBanner && !isRestrictedRole && hasCompanies ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-b border-la-border-gold/35 bg-[#0D111C]/95"
            >
              <div className="mx-auto flex w-full max-w-[92rem] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center gap-2.5 text-[0.8125rem]">
                  <span className="inline-flex items-center gap-1.5 rounded-la-full border border-la-border-gold/55 bg-la-gold-faint px-2.5 py-0.5 font-la-mono text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-la-gold-light">
                    <Sparkles
                      aria-hidden="true"
                      className="h-3 w-3 text-la-gold"
                    />
                    <span>Continuidade Estratégica</span>
                  </span>
                  <span className="font-medium text-la-text-primary">
                    Bem-vindo de volta, {userFullName.split(" ")[0]}.
                  </span>
                  <span className="text-la-text-secondary">
                    {topPriorityProject ? (
                      <>
                        Sua próxima prioridade está no projeto{" "}
                        <strong className="text-la-gold-light">
                          {topPriorityProject.name}
                        </strong>{" "}
                        ({topPriorityProject.nextActionLabel}).
                      </>
                    ) : (
                      "Estruture seu primeiro Projeto Editorial para iniciar sua operação."
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {topPriorityProject ? (
                    <Link
                      href={`/dashboard/editorial/${topPriorityProject.id}/linha-editorial/onboarding`}
                      className="inline-flex items-center gap-1 font-la-mono text-[0.6875rem] font-semibold text-la-gold-light transition-colors hover:text-la-text-primary"
                    >
                      <span>Continuar de onde parei</span>
                      <ArrowRight aria-hidden="true" className="h-3 w-3" />
                    </Link>
                  ) : null}

                  <Link
                    href="/dashboard/editorial"
                    className="inline-flex items-center gap-1 font-la-mono text-[0.6875rem] text-la-text-secondary transition-colors hover:text-la-gold-light"
                  >
                    <span>Ver todos os projetos</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleDismissWelcomeBanner}
                    aria-label="Fechar mensagem de boas-vindas"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-la-xs text-la-text-muted transition-colors hover:bg-white/[0.06] hover:text-la-text-primary"
                  >
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>}
    >
      {children}
    </WorkspaceShell>
  );
}

export default function MainDashboardLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentToken = useSelector((state: RootState) => state.auth.token);
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let active = true;

    async function verifyOrRecoverSession() {
      if (isAuthenticated && currentToken) {
        if (active) setIsCheckingAuth(false);
        return;
      }

      // 1. Consulta o cookie de sessão no BFF (/api/auth/session) como fonte primária confiável
      try {
        const res = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.token) {
            const hadValidToken = Boolean(localStorage.getItem("token"));
            localStorage.setItem("token", data.token);
            dispatch(setAuthState({ token: data.token }));
            if (!hadValidToken) {
              dispatch(fetchUserProfile());
              dispatch(fetchMyOrganizations());
              dispatch(fetchMyCompanies({ bootstrap: true }));
            }
            if (active) setIsCheckingAuth(false);
            return;
          }
        }
      } catch {
        // Prossegue para fallback via localStorage
      }

      // 2. Fallback: verifica token válido no localStorage
      const storedToken =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (storedToken) {
        dispatch(setAuthState({ token: storedToken }));
        const updatedToken =
          typeof window !== "undefined" ? localStorage.getItem("token") : null;
        if (updatedToken) {
          dispatch(fetchUserProfile());
          dispatch(fetchMyOrganizations());
          dispatch(fetchMyCompanies({ bootstrap: true }));
          if (active) setIsCheckingAuth(false);
          return;
        }
      }

      if (active) {
        setIsCheckingAuth(false);
        router.replace("/login");
      }
    }

    void verifyOrRecoverSession();

    return () => {
      active = false;
    };
  }, [isAuthenticated, currentToken, dispatch, router]);

  if (isCheckingAuth || !isAuthenticated) {
    return null;
  }

  return (
    <EditorialWorkspaceProvider>
      <MainDashboardShellInner>{children}</MainDashboardShellInner>
    </EditorialWorkspaceProvider>
  );
}
