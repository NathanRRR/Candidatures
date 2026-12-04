import type { Jour } from "./dates";
import { STATUTS, type Motif, type Statut } from "./statuts";

export interface LigneListe {
  id: string;
  entreprise: string;
  poste: string;
  statut: Statut;
  motifCloture: Motif | null;
  localisation: string | null;
  dateCandidature: Jour | null;
  dateLimite: Jour | null;
  /** Instant ISO. */
  modifieLe: string;
  aRelancer: boolean;
  echeance: "depassee" | "proche" | null;
  /** Texte normalisé : entreprise, poste, lieu, texte de l'offre. */
  recherche: string;
}

export type Tri = "activite" | "candidature" | "limite" | "entreprise";

export interface Filtres {
  texte: string;
  statut: Statut | "TOUS";
  aRelancer: boolean;
  tri: Tri;
}

export function normaliser(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Compare deux dates en chaîne ; les absentes passent toujours en dernier. */
function comparerDates(a: string | null, b: string | null, sens: 1 | -1): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -sens : sens;
}

const COMPARATEURS: Record<Tri, (a: LigneListe, b: LigneListe) => number> = {
  activite: (a, b) => comparerDates(a.modifieLe, b.modifieLe, -1),
  candidature: (a, b) => comparerDates(a.dateCandidature, b.dateCandidature, -1),
  limite: (a, b) => comparerDates(a.dateLimite, b.dateLimite, 1),
  entreprise: (a, b) => a.entreprise.localeCompare(b.entreprise, "fr"),
};

export function filtrerEtTrier(lignes: LigneListe[], f: Filtres): LigneListe[] {
  const mots = normaliser(f.texte).split(/\s+/).filter(Boolean);
  return lignes
    .filter(
      (l) =>
        (f.statut === "TOUS" || l.statut === f.statut) &&
        (!f.aRelancer || l.aRelancer) &&
        mots.every((mot) => l.recherche.includes(mot))
    )
    .sort(COMPARATEURS[f.tri]);
}

export function compterParStatut(lignes: LigneListe[]): Record<Statut, number> {
  const compteurs = Object.fromEntries(STATUTS.map((s) => [s, 0])) as Record<Statut, number>;
  for (const l of lignes) compteurs[l.statut] += 1;
  return compteurs;
}
