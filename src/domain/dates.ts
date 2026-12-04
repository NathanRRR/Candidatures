export const FUSEAU = "Europe/Paris";

/** Jour calendaire, au format AAAA-MM-JJ. */
export type Jour = string;

export function jourDe(instant: Date): Jour {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSEAU,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function ecartJours(de: Jour, a: Jour): number {
  return Math.round((Date.parse(a) - Date.parse(de)) / 86_400_000);
}
