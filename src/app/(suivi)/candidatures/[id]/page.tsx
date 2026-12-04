import { redirect } from "next/navigation";
import { FicheCandidature } from "@/components/fiche";
import { lireCandidature } from "@/server/queries";

export default async function PageCandidature({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fiche = await lireCandidature(id);
  // Fiche absente (supprimée à l'instant, ou ancien lien) : retour à la liste.
  if (!fiche) redirect("/");
  return <FicheCandidature key={id} fiche={fiche} />;
}
