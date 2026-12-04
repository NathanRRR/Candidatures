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

/** Valeur d'une colonne @db.Date : minuit UTC du jour. */
export function versDate(jour: Jour): Date;
export function versDate(jour: Jour | null | undefined): Date | null | undefined;
export function versDate(jour: Jour | null | undefined) {
  return jour ? new Date(`${jour}T00:00:00.000Z`) : jour === undefined ? undefined : null;
}

export function versJour(date: Date): Jour;
export function versJour(date: Date | null): Jour | null;
export function versJour(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : null;
}

export function formatJour(jour: Jour): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(
    versDate(jour)
  );
}

export function formatInstant(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso)
  );
}

export function ecartJours(de: Jour, a: Jour): number {
  return Math.round((Date.parse(a) - Date.parse(de)) / 86_400_000);
}
