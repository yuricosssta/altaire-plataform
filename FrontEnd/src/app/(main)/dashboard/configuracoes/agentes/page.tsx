import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Central de Agentes — Prévia",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type PreviewProps = {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
};

export default function AgentCatalogPreview(props: PreviewProps) {
  if (process.env.NODE_ENV !== "development") notFound();

  return <LocalCatalog {...props} />;
}

async function LocalCatalog({
  searchParams,
}: PreviewProps) {
  const query = await searchParams;
  const supportedParams = new URLSearchParams();
  for (const name of ["categoria", "agente"]) {
    const value = query[name];
    if (typeof value === "string") supportedParams.set(name, value);
  }
  if (supportedParams.size !== Object.keys(query).length) {
    const search = supportedParams.toString();
    redirect(search ? `/dashboard/configuracoes/agentes?${search}` : "/dashboard/configuracoes/agentes");
  }

  const { AgentCatalog } = await import("@/features/agent-catalog/AgentCatalog");

  return <AgentCatalog catalog={{ status: "ready", agents: [] }} />;
}
