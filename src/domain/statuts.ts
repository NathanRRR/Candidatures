import type { Jour } from "./dates";
import { RegleMetierError } from "@/lib/errors";

export const STATUTS = ["A_POSTULER", "POSTULE", "ENTRETIENS", "OFFRE", "CLOSE"] as const;
export type Statut = (typeof STATUTS)[number];

export const MOTIFS = ["REFUS", "ABANDON", "SANS_REPONSE"] as const;
export type Motif = (typeof MOTIFS)[number];

export function changerStatut(
  avant: { dateCandidature: Jour | null },
  statut: Statut,
  motif: Motif | null,
  aujourdhui: Jour
) {
  if (statut === "CLOSE" && !motif) {
    throw new RegleMetierError("Choisis un motif pour clore la candidature.");
  }
  return {
    statut,
    motifCloture: statut === "CLOSE" ? motif : null,
    dateCandidature: statut === "POSTULE" ? (avant.dateCandidature ?? aujourdhui) : avant.dateCandidature,
  };
}
