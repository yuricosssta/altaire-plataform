import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentCatalogWorkspace } from "@/features/agent-catalog/AgentCatalogWorkspace";

export const metadata: Metadata = {
  title: "Central de Agentes — Legion Altaire",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AltaireAgentsConfigPage() {
  return (
    <Suspense
      fallback={
        <p
          className="px-4 py-10 text-center text-sm text-la-text-secondary"
          role="status"
        >
          Carregando agentes…
        </p>
      }
    >
      <AgentCatalogWorkspace />
    </Suspense>
  );
}
