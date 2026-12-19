// Lectures réservées aux composants serveur. Volontairement sans "use server" :
// elles ne doivent pas devenir des points d'entrée appelables par le navigateur.
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { jourDe, versJour, type Jour } from "@/domain/dates";
import { echeance, estARelancer } from "@/domain/relance";
import { normaliser, type LigneListe } from "@/domain/liste";
import type { Motif, Statut } from "@/domain/statuts";
import type { Contrat, Teletravail, TypeDocument, TypeEntretien } from "@/domain/libelles";

export interface Fiche {
  id: string;
  entreprise: string;
  poste: string;
  statut: Statut;
  motifCloture: Motif | null;
  lienOffre: string | null;
  texteOffre: string | null;
  localisation: string | null;
  teletravail: Teletravail | null;
  typeContrat: Contrat | null;
  salaireMin: number | null;
  salaireMax: number | null;
  dateCandidature: Jour | null;
  dateLimite: Jour | null;
  notes: string | null;
  aRelancer: boolean;
  relances: { id: string; date: Jour; note: string | null }[];
  entretiens: {
    id: string;
    dateHeure: string;
    type: TypeEntretien;
    compteRendu: string | null;
    prochaineEtape: string | null;
  }[];
  contacts: { id: string; nom: string; role: string | null; email: string | null; telephone: string | null }[];
  documents: { id: string; nomFichier: string; type: TypeDocument; ajouteLe: string }[];
}

type PourRelance = {
  statut: Statut;
  dateCandidature: Date | null;
  relances: { date: Date }[];
  entretiens: { dateHeure: Date }[];
};

function signalRelance(a: PourRelance, maintenant: Date) {
  return estARelancer(
    {
      statut: a.statut,
      dateCandidature: versJour(a.dateCandidature),
      relances: a.relances.map((r) => ({ date: versJour(r.date) })),
      entretiens: a.entretiens,
    },
    maintenant
  );
}

export async function listerCandidatures(): Promise<LigneListe[]> {
  await requireSession();
  return chargerListe();
}

export async function lireCandidature(id: string): Promise<Fiche | null> {
  await requireSession();
  return chargerFiche(id);
}

// Lectures sans contrôle d'accès : pour les deux fonctions ci-dessus et le serveur MCP
// (src/app/api/mcp, protégé par son jeton) uniquement.

export async function chargerListe(): Promise<LigneListe[]> {
  const maintenant = new Date();
  const candidatures = await prisma.application.findMany({
    include: { relances: { select: { date: true } }, entretiens: { select: { dateHeure: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return candidatures.map((a) => ({
    id: a.id,
    entreprise: a.entreprise,
    poste: a.poste,
    statut: a.statut,
    motifCloture: a.motifCloture,
    localisation: a.localisation,
    dateCandidature: versJour(a.dateCandidature),
    dateLimite: versJour(a.dateLimite),
    modifieLe: a.updatedAt.toISOString(),
    aRelancer: signalRelance(a, maintenant),
    echeance: echeance(a.statut, versJour(a.dateLimite), jourDe(maintenant)),
    recherche: normaliser([a.entreprise, a.poste, a.localisation, a.texteOffre].filter(Boolean).join(" ")),
  }));
}

export async function chargerFiche(id: string): Promise<Fiche | null> {
  const a = await prisma.application.findUnique({
    where: { id },
    include: {
      relances: { orderBy: { date: "desc" } },
      entretiens: { orderBy: { dateHeure: "desc" } },
      contacts: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!a) return null;
  return {
    id: a.id,
    entreprise: a.entreprise,
    poste: a.poste,
    statut: a.statut,
    motifCloture: a.motifCloture,
    lienOffre: a.lienOffre,
    texteOffre: a.texteOffre,
    localisation: a.localisation,
    teletravail: a.teletravail,
    typeContrat: a.typeContrat,
    salaireMin: a.salaireMin,
    salaireMax: a.salaireMax,
    dateCandidature: versJour(a.dateCandidature),
    dateLimite: versJour(a.dateLimite),
    notes: a.notes,
    aRelancer: signalRelance(a, new Date()),
    relances: a.relances.map((r) => ({ id: r.id, date: versJour(r.date), note: r.note })),
    entretiens: a.entretiens.map((e) => ({
      id: e.id,
      dateHeure: e.dateHeure.toISOString(),
      type: e.type,
      compteRendu: e.compteRendu,
      prochaineEtape: e.prochaineEtape,
    })),
    contacts: a.contacts.map((c) => ({ id: c.id, nom: c.nom, role: c.role, email: c.email, telephone: c.telephone })),
    documents: a.documents.map((d) => ({
      id: d.id,
      nomFichier: d.nomFichier,
      type: d.type,
      ajouteLe: d.createdAt.toISOString(),
    })),
  };
}
