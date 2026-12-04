import { Cadre } from "@/components/liste";
import { listerCandidatures } from "@/server/queries";

export const dynamic = "force-dynamic";

export default async function SuiviLayout({ children }: { children: React.ReactNode }) {
  return <Cadre lignes={await listerCandidatures()}>{children}</Cadre>;
}
