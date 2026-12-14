"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, ShieldAlert, Users } from "lucide-react";
import { clsx } from "clsx";
import { WORKSPACE_ROUTES } from "@/lib/constants/routes";

const ALTAIRE_TABS = [
  {
    id: "agentes",
    label: "Agentes de IA",
    href: WORKSPACE_ROUTES.altaireAgentes,
    icon: Bot,
  },
  {
    id: "usuarios",
    label: "Usuários e Planos",
    href: WORKSPACE_ROUTES.altaireUsuarios,
    icon: Users,
  },
] as const;

export default function AltairePlatformLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const pathname = usePathname() || "";

  return (
    <div
      data-la-surface="dark"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-20 text-la-text-primary"
    >
      <header className="relative overflow-hidden rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[image:var(--la-gradient-border-gold-top)]"
        />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-la-full border border-la-border-gold/45 bg-la-gold-faint px-3 py-1 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
              <ShieldAlert className="h-3.5 w-3.5 text-la-gold" />
              <span>Governança Global · Plataforma Altaire</span>
            </div>

            <h1 className="mt-2.5 font-la-sans text-2xl font-bold tracking-tight text-la-text-primary sm:text-[1.75rem]">
              Configurações da Plataforma Altaire
            </h1>
            <p className="mt-1 max-w-2xl font-la-sans text-sm text-la-text-secondary">
              Administre os agentes de inteligência artificial, provedores e
              credenciais globais, além da governança de usuários e planos.
            </p>
          </div>
        </div>

        <nav
          aria-label="Seções da Plataforma Altaire"
          className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-4"
        >
          {ALTAIRE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={clsx(
                  "inline-flex min-h-[2.75rem] items-center gap-2.5 rounded-la-lg border px-4 py-2 font-la-sans text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-la-gold",
                  isActive
                    ? "border-la-border-gold/70 bg-la-gold-faint text-la-gold-light shadow-[0_0_20px_rgba(207,169,101,0.16)]"
                    : "border-white/10 bg-black/35 text-la-text-secondary hover:border-white/20 hover:text-la-text-primary"
                )}
              >
                <Icon
                  className={clsx(
                    "h-4 w-4",
                    isActive ? "text-la-gold" : "text-la-text-muted"
                  )}
                />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {children}
    </div>
  );
}
