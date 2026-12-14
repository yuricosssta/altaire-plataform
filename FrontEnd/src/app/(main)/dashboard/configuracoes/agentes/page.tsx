import { redirect } from "next/navigation";

export default function LegacyAltaireAgentsRedirectPage() {
  redirect("/dashboard/altaire/agentes");
}
