import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSettingsWorkspace } from "@/components/settings/account/AccountSettingsWorkspace";

export const metadata: Metadata = {
  title: "Minha Conta — Legion Altaire",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <p
          className="px-4 py-10 text-center text-sm text-la-text-secondary"
          role="status"
        >
          Carregando configurações da conta…
        </p>
      }
    >
      <AccountSettingsWorkspace />
    </Suspense>
  );
}
