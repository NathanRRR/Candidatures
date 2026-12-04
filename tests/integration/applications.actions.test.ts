import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import {
  changerStatutCandidature,
  creerCandidature,
  modifierCandidature,
  supprimerCandidature,
} from "@/actions/applications";
import { lireCandidature, listerCandidatures } from "@/server/queries";
import { jourDe } from "@/domain/dates";

beforeEach(async () => {
  await prisma.application.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function creer(surcharge: Record<string, unknown> = {}) {
  const r = await creerCandidature({ entreprise: "Acme", poste: "Développeur", ...surcharge });
  if (!r.ok) throw new Error(r.message);
  return r.data.id;
}

describe("candidatures", () => {
  it("crée une candidature minimale en À postuler", async () => {
    const fiche = await lireCandidature(await creer());
    expect(fiche).toMatchObject({ statut: "A_POSTULER", dateCandidature: null, lienOffre: null });
  });

  it("date du jour une candidature créée en Postulé", async () => {
    const fiche = await lireCandidature(await creer({ statut: "POSTULE" }));
    expect(fiche?.dateCandidature).toBe(jourDe(new Date()));
  });

  it("modifie un seul champ sans toucher aux autres, et vide un champ", async () => {
    const id = await creer({ texteOffre: "Annonce" });
    expect((await modifierCandidature(id, { localisation: "Lyon" })).ok).toBe(true);
    expect(await lireCandidature(id)).toMatchObject({ localisation: "Lyon", texteOffre: "Annonce" });
    await modifierCandidature(id, { localisation: "" });
    expect((await lireCandidature(id))?.localisation).toBeNull();
  });

  it("complète un lien sans protocole et accepte un lien long", async () => {
    const id = await creer({ lienOffre: "exemple.fr/offre" });
    expect((await lireCandidature(id))?.lienOffre).toBe("https://exemple.fr/offre");
    const long = `https://exemple.fr/${"a".repeat(500)}`;
    expect((await modifierCandidature(id, { lienOffre: long })).ok).toBe(true);
    expect((await lireCandidature(id))?.lienOffre).toBe(long);
  });

  it("refuse un lien qui n'est pas http(s)", async () => {
    const r = await creerCandidature({ entreprise: "A", poste: "B", lienOffre: "javascript:alert(1)" });
    expect(r).toEqual({ ok: false, message: "Le lien de l'offre n'est pas valide." });
  });

  it("refuse une fourchette de salaire inversée", async () => {
    const id = await creer();
    await modifierCandidature(id, { salaireMax: 40000 });
    expect((await modifierCandidature(id, { salaireMin: 50000 })).ok).toBe(false);
  });

  it("ignore un statut glissé dans une modification", async () => {
    const id = await creer();
    await modifierCandidature(id, { statut: "OFFRE", notes: "x" } as never);
    expect((await lireCandidature(id))?.statut).toBe("A_POSTULER");
  });

  it("exige un motif pour clore", async () => {
    const id = await creer();
    expect((await changerStatutCandidature(id, "CLOSE", null)).ok).toBe(false);
    expect((await changerStatutCandidature(id, "CLOSE", "REFUS")).ok).toBe(true);
    expect(await lireCandidature(id)).toMatchObject({ statut: "CLOSE", motifCloture: "REFUS" });
  });

  it("liste avec le signal de relance et le texte de recherche", async () => {
    await creer({ statut: "POSTULE", texteOffre: "Poste à Évry" });
    await prisma.application.updateMany({ data: { dateCandidature: new Date("2020-01-01") } });
    const [ligne] = await listerCandidatures();
    expect(ligne.aRelancer).toBe(true);
    expect(ligne.recherche).toContain("evry");
  });

  it("supprime, et signale un élément inconnu", async () => {
    const id = await creer();
    expect((await supprimerCandidature(id)).ok).toBe(true);
    expect(await lireCandidature(id)).toBeNull();
    expect(await supprimerCandidature(id)).toEqual({ ok: false, message: "Élément introuvable." });
  });

  it("refuse toute écriture et toute lecture sans session", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    expect((await creerCandidature({ entreprise: "A", poste: "B" })).ok).toBe(false);
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    await expect(listerCandidatures()).rejects.toThrow("connecté");
  });
});
