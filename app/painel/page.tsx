import type { Metadata } from "next";
import { isAuthenticated } from "@/lib/painel-auth";
import PainelClient from "./PainelClient";

export const metadata: Metadata = {
  title: "Painel de Estatísticas | Chalé 4 Elementos",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function PainelPage() {
  const authenticated = await isAuthenticated();
  return <PainelClient initialAuth={authenticated} />;
}
