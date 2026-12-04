import type { Motif, Statut } from "./statuts";
import type { Tri } from "./liste";

export const LIBELLES_STATUT: Record<Statut, string> = {
  A_POSTULER: "À postuler",
  POSTULE: "Postulé",
  ENTRETIENS: "Entretiens",
  OFFRE: "Offre",
  CLOSE: "Close",
};

export const LIBELLES_MOTIF: Record<Motif, string> = {
  REFUS: "Refus",
  ABANDON: "Abandon",
  SANS_REPONSE: "Sans réponse",
};

export const LIBELLES_TELETRAVAIL = { OUI: "Oui", HYBRIDE: "Hybride", NON: "Non" } as const;

export const LIBELLES_CONTRAT = {
  CDI: "CDI",
  CDD: "CDD",
  FREELANCE: "Freelance",
  STAGE: "Stage",
  ALTERNANCE: "Alternance",
} as const;

export const LIBELLES_ENTRETIEN = { TELEPHONE: "Téléphone", VISIO: "Visio", PRESENTIEL: "Présentiel" } as const;

export const LIBELLES_DOCUMENT = { CV: "CV", LETTRE_MOTIVATION: "Lettre de motivation", AUTRE: "Autre" } as const;

export const LIBELLES_TRI: Record<Tri, string> = {
  activite: "Dernière activité",
  candidature: "Date de candidature",
  limite: "Date limite",
  entreprise: "Entreprise",
};

export type Teletravail = keyof typeof LIBELLES_TELETRAVAIL;
export type Contrat = keyof typeof LIBELLES_CONTRAT;
export type TypeEntretien = keyof typeof LIBELLES_ENTRETIEN;
export type TypeDocument = keyof typeof LIBELLES_DOCUMENT;

export function cles<T extends object>(libelles: T) {
  return Object.keys(libelles) as [keyof T & string, ...(keyof T & string)[]];
}
