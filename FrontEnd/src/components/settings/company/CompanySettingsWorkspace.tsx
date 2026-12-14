"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import {
  Building2,
  Database,
  Palette,
  Settings,
  Tag,
  Users,
} from "lucide-react";
import { clsx } from "clsx";
import { OrganizationPeople } from "@/components/dashboard/OrganizationPeople";
import { BrandingSettings } from "@/components/dashboard/settings/BrandingSettings";
import { DataManagement } from "@/components/dashboard/settings/DataManagement";
import { selectCurrentCompany } from "@/lib/redux/slices/companySlice";
import { CompanyBrandsTab } from "./CompanyBrandsTab";
import { CompanyGeneralTab } from "./CompanyGeneralTab";

export type CompanyTabId =
  | "geral"
  | "identidade"
  | "marcas"
  | "membros"
  | "dados";

const COMPANY_TABS: readonly {
  readonly id: CompanyTabId;
  readonly label: string;
  readonly icon: typeof Building2;
}[] = [
  { id: "geral", label: "Geral", icon: Settings },
  { id: "identidade", label: "Identidade e Timbrado", icon: Palette },
  { id: "marcas", label: "Marcas", icon: Tag },
  { id: "membros", label: "Membros e Funções", icon: Users },
  { id: "dados", label: "Dados e Portabilidade", icon: Database },
] as const;

export function CompanySettingsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentCompany = useSelector(selectCurrentCompany);

  const tabParam = searchParams?.get("tab") as CompanyTabId | null;
  const [activeTab, setActiveTab] = useState<CompanyTabId>("geral");

  useEffect(() => {
    if (
      tabParam &&
      ["geral", "identidade", "marcas", "membros", "dados"].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleSelectTab = (tab: CompanyTabId) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("tab", tab);
    router.replace(`/dashboard/empresa?${params.toString()}`, { scroll: false });
  };

  if (!currentCompany) {
    return (
      <div
        data-la-surface="dark"
        className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-10 text-center text-la-text-primary"
      >
        <Building2 className="h-8 w-8 text-la-gold" />
        <h1 className="font-la-sans text-lg font-bold">
          Nenhuma empresa selecionada
        </h1>
        <p className="max-w-md font-la-sans text-sm text-la-text-secondary">
          Selecione ou crie uma empresa no seletor da barra lateral para
          gerenciar dados cadastrais, identidade visual, marcas e equipe.
        </p>
      </div>
    );
  }

  const canManage = Boolean(currentCompany.isCompanyManager);

  return (
    <div
      data-la-surface="dark"
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-24 text-la-text-primary"
    >
      <header className="relative overflow-hidden rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[image:var(--la-gradient-border-gold-top)]"
        />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-la-full border border-la-border-gold/45 bg-la-gold-faint px-3 py-1 font-la-mono text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-la-gold-light">
              <Building2 className="h-3.5 w-3.5 text-la-gold" />
              <span>
                {currentCompany.acronym || "EMP"} ·{" "}
                {canManage ? "Gestor da Empresa" : "Visualização de Membro"}
              </span>
            </div>

            <h1 className="mt-2.5 font-la-sans text-2xl font-bold tracking-tight text-la-text-primary sm:text-[1.75rem]">
              Configurações da Empresa — {currentCompany.name}
            </h1>
            <p className="mt-1 max-w-2xl font-la-sans text-sm text-la-text-secondary">
              Gerencie os dados da empresa, papel timbrado institucional, marcas
              vinculadas, membros da equipe e portabilidade de dados.
            </p>
          </div>
        </div>

        <nav
          aria-label="Seções da Empresa e Marcas"
          className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-4"
        >
          {COMPANY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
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
              </button>
            );
          })}
        </nav>
      </header>

      {activeTab === "geral" ? <CompanyGeneralTab /> : null}

      {activeTab === "identidade" ? (
        <section className="rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
          <BrandingSettings />
        </section>
      ) : null}

      {activeTab === "marcas" ? <CompanyBrandsTab /> : null}

      {activeTab === "membros" ? (
        <section className="rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
          <OrganizationPeople />
        </section>
      ) : null}

      {activeTab === "dados" ? (
        <section className="rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
          <div className="mb-4 border-b border-white/10 pb-3">
            <h2 className="font-la-sans text-base font-bold text-la-text-primary">
              Gestão, Backup e Portabilidade de Dados
            </h2>
            <p className="mt-0.5 font-la-sans text-xs text-la-text-secondary">
              Exporte ou importe registros editoriais de {currentCompany.name} em
              planilha CSV.
            </p>
          </div>
          <DataManagement />
        </section>
      ) : null}
    </div>
  );
}
