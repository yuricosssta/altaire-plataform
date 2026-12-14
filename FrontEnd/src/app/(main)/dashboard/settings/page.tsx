import { redirect } from "next/navigation";

export default async function LegacySettingsRedirectPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const rawTab = Array.isArray(resolved?.tab) ? resolved.tab[0] : resolved?.tab;

  if (rawTab === "membros") {
    redirect("/dashboard/empresa?tab=membros");
  }
  if (rawTab === "plano") {
    redirect("/dashboard/empresa?tab=geral");
  }
  if (rawTab === "preferencias") {
    redirect("/dashboard/conta?tab=preferencias");
  }

  redirect("/dashboard/conta");
}
