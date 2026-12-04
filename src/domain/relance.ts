import { ecartJours, jourDe, type Jour } from "./dates";
import type { Statut } from "./statuts";

export const SEUIL_RELANCE_JOURS = 10;
export const SEUIL_ECHEANCE_JOURS = 7;

export function estARelancer(
  c: {
    statut: Statut;
    dateCandidature: Jour | null;
    relances: { date: Jour }[];
    entretiens: { dateHeure: Date }[];
  },
  maintenant: Date
): boolean {
  if (c.statut !== "POSTULE" && c.statut !== "ENTRETIENS") return false;
  if (c.entretiens.some((e) => e.dateHeure > maintenant)) return false;

  const aujourdhui = jourDe(maintenant);
  const contacts = [
    c.dateCandidature,
    ...c.relances.map((r) => r.date),
    ...c.entretiens.map((e) => jourDe(e.dateHeure)),
  ].filter((j): j is Jour => j !== null && j <= aujourdhui);
  if (contacts.length === 0) return false;

  const dernier = contacts.reduce((a, b) => (a > b ? a : b));
  return ecartJours(dernier, aujourdhui) >= SEUIL_RELANCE_JOURS;
}

export function echeance(statut: Statut, dateLimite: Jour | null, aujourdhui: Jour): "depassee" | "proche" | null {
  if (statut !== "A_POSTULER" || !dateLimite) return null;
  const reste = ecartJours(aujourdhui, dateLimite);
  if (reste < 0) return "depassee";
  return reste <= SEUIL_ECHEANCE_JOURS ? "proche" : null;
}
