import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { creerCandidature } from "@/actions/applications";
import {
  ajouterContact,
  ajouterEntretien,
  ajouterRelance,
  modifierContact,
  modifierEntretien,
  modifierRelance,
  supprimerContact,
  supprimerEntretien,
  supprimerRelance,
} from "@/actions/suivi";
import { lireCandidature } from "@/server/queries";

let id: string;
const ANCIEN = new Date("2020-01-01T00:00:00Z");
const INCONNU = { ok: false, message: "Élément introuvable." };

beforeEach(async () => {
  await prisma.application.deleteMany();
  const r = await creerCandidature({ entreprise: "Acme", poste: "Dev" });
  if (!r.ok) throw new Error(r.message);
  id = r.data.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function vieillir() {
  await prisma.application.update({ where: { id }, data: { updatedAt: ANCIEN } });
}

async function aBouge() {
  const a = await prisma.application.findUniqueOrThrow({ where: { id } });
  return a.updatedAt > ANCIEN;
}

const cas = [
  {
    nom: "relance",
    cle: "relances" as const,
    ajouter: () => ajouterRelance(id, { date: "2026-12-01", note: "Mail" }),
    modifier: (x: string) => modifierRelance(x, { date: "2026-12-02", note: "Appel" }),
    supprimer: supprimerRelance,
    attendu: { date: "2026-12-02", note: "Appel" },
  },
  {
    nom: "entretien",
    cle: "entretiens" as const,
    ajouter: () => ajouterEntretien(id, { dateHeure: "2026-12-10T09:30:00.000Z", type: "VISIO" }),
    modifier: (x: string) =>
      modifierEntretien(x, { dateHeure: "2026-12-11T14:00:00.000Z", type: "TELEPHONE", compteRendu: "Bien" }),
    supprimer: supprimerEntretien,
    attendu: { dateHeure: "2026-12-11T14:00:00.000Z", type: "TELEPHONE", compteRendu: "Bien" },
  },
  {
    nom: "contact",
    cle: "contacts" as const,
    ajouter: () => ajouterContact(id, { nom: "Jane", email: "jane@exemple.fr" }),
    modifier: (x: string) => modifierContact(x, { nom: "Jane Doe", email: "", role: "RH" }),
    supprimer: supprimerContact,
    attendu: { nom: "Jane Doe", email: null, role: "RH" },
  },
];

describe.each(cas)("$nom", ({ cle, ajouter, modifier, supprimer, attendu }) => {
  it("s'ajoute, se modifie, se supprime et fait remonter la candidature", async () => {
    await vieillir();
    expect((await ajouter()).ok).toBe(true);
    expect(await aBouge()).toBe(true);

    const element = (await lireCandidature(id))![cle][0];
    await vieillir();
    expect((await modifier(element.id)).ok).toBe(true);
    expect(await aBouge()).toBe(true);
    expect((await lireCandidature(id))![cle][0]).toMatchObject(attendu);

    await vieillir();
    expect((await supprimer(element.id)).ok).toBe(true);
    expect(await aBouge()).toBe(true);
    expect((await lireCandidature(id))![cle]).toHaveLength(0);
  });

  it("signale un élément inconnu", async () => {
    expect(await supprimer("inconnu")).toEqual(INCONNU);
    expect(await modifier("inconnu")).toEqual(INCONNU);
  });

  it("refuse sans session", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    expect((await ajouter()).ok).toBe(false);
  });
});

describe("candidature inconnue", () => {
  it("refuse d'y ajouter un élément", async () => {
    expect(await ajouterRelance("inconnue", { date: "2026-12-01" })).toEqual(INCONNU);
  });
});
