import { notFound, redirect } from "next/navigation";

export default function LegacyAgentCatalogPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  redirect("/dashboard/configuracoes/agentes");
}
