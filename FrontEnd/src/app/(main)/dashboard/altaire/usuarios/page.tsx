import type { Metadata } from "next";
import { AltaireUsersAdmin } from "@/components/settings/altaire/AltaireUsersAdmin";

export const metadata: Metadata = {
  title: "Usuários e Planos — Plataforma Altaire",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function AltaireUsersPage() {
  return <AltaireUsersAdmin />;
}
