import { redirect } from "next/navigation";

export default function LegacyPeopleRedirectPage() {
  redirect("/dashboard/empresa?tab=membros");
}
