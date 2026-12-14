import { redirect } from "next/navigation";

export default function LegacyConfiguracoesRedirectPage() {
  redirect("/dashboard/conta");
}
