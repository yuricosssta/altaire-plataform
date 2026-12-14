import type { Metadata } from "next";
import { Suspense } from "react";
import { CompanySettingsWorkspace } from "@/components/settings/company/CompanySettingsWorkspace";

export const metadata: Metadata = {
  title: "Configurações da Empresa — Legion Altaire",
  robots: { index: false, follow: false },
};

export default function EmpresaSettingsPage() {
  return (
    <Suspense
      fallback={
        <p
          className="px-4 py-10 text-center text-sm text-la-text-secondary"
          role="status"
        >
          Carregando configurações da empresa…
        </p>
      }
    >
      <CompanySettingsWorkspace />
    </Suspense>
  );
}
