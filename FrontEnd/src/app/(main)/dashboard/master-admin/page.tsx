import { redirect } from "next/navigation";

export default function LegacyMasterAdminRedirectPage() {
  redirect("/dashboard/altaire/usuarios");
}
