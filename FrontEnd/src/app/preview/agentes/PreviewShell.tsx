"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HeaderView } from "@/components/layout/Header";
import { SidebarView } from "@/components/layout/SidebarView";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { WORKSPACE_ROUTES } from "@/lib/constants/routes";

export function PreviewShell({
  children,
  userFullName,
  workspaceName,
  workspaceBadge,
}: {
  readonly children: ReactNode;
  readonly userFullName: string;
  readonly workspaceName: string;
  readonly workspaceBadge: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;

    const desktop = window.matchMedia("(min-width: 64rem)");
    const dismissOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };

    desktop.addEventListener("change", dismissOnDesktop);
    return () => desktop.removeEventListener("change", dismissOnDesktop);
  }, [mobileOpen]);

  return (
    <WorkspaceShell
      preview
      sidebar={(
        <SidebarView
          pathname={WORKSPACE_ROUTES.configuracoes}
          activeCompanyName={workspaceName}
          activeCompanyBadge={workspaceBadge}
          companyLabel="Altaire · Ambiente local"
          isCollapsed={collapsed}
          onToggleCollapse={() => setCollapsed((current) => !current)}
          isMobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          preview={{
            agentsHref: "#central-de-agentes",
            restoreMenuFocus: () => menuTrigger.current?.focus({ preventScroll: true }),
          }}
        />
      )}
      header={(
        <HeaderView
          breadcrumbs={[{ label: "Configurações" }, { label: "Agentes" }]}
          userFullName={userFullName}
          workspaceName={workspaceName}
          onOpenMobileMenu={() => setMobileOpen(true)}
          menuTriggerRef={menuTrigger}
        />
      )}
    >
      {children}
    </WorkspaceShell>
  );
}
