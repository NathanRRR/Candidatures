import { describe, it, expect } from "vitest";
import { compterParStatut, filtrerEtTrier, normaliser, type Filtres, type LigneListe } from "@/domain/liste";

function ligne(surcharge: Partial<LigneListe> & { id: string }): LigneListe {
  const base: LigneListe = {
    entreprise: "Acme",
    poste: "Développeur",
    statut: "POSTULE",
    motifCloture: null,
    localisation: null,
    dateCandidature: null,
    dateLimite: null,
    modifieLe: "2026-12-01T00:00:00.000Z",
    aRelancer: false,
    echeance: null,
    recherche: "",
    ...surcharge,
  };
  return { ...base, recherche: surcharge.recherche ?? normaliser(`${base.entreprise} ${base.poste}`) };
}

const TOUT: Filtres = { texte: "", statut: "TOUS", aRelancer: false, tri: "activite" };
const ids = (lignes: LigneListe[]) => lignes.map((l) => l.id);

describe("filtrerEtTrier", () => {
  it("cherche sans tenir compte des accents ni de la casse, tous les mots présents", () => {
    const lignes = [
      ligne({ id: "a", recherche: normaliser("Acme Développeur Télétravail à Évry") }),
      ligne({ id: "b", recherche: normaliser("Globex Développeur Lyon") }),
    ];
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, texte: "EVRY develop" }))).toEqual(["a"]);
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, texte: "   " }))).toEqual(["a", "b"]);
  });

  it("cumule les filtres statut et à relancer", () => {
    const lignes = [
      ligne({ id: "a", statut: "POSTULE", aRelancer: true }),
      ligne({ id: "b", statut: "POSTULE" }),
      ligne({ id: "c", statut: "ENTRETIENS", aRelancer: true }),
    ];
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, statut: "POSTULE", aRelancer: true }))).toEqual(["a"]);
  });

  it("trie par activité et par date de candidature, du plus récent au plus ancien", () => {
    const lignes = [
      ligne({ id: "ancien", modifieLe: "2026-11-01T00:00:00.000Z", dateCandidature: "2026-11-01" }),
      ligne({ id: "sans", modifieLe: "2026-10-01T00:00:00.000Z" }),
      ligne({ id: "recent", modifieLe: "2026-12-01T00:00:00.000Z", dateCandidature: "2026-12-01" }),
    ];
    expect(ids(filtrerEtTrier(lignes, TOUT))).toEqual(["recent", "ancien", "sans"]);
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, tri: "candidature" }))).toEqual(["recent", "ancien", "sans"]);
    expect(ids(lignes)).toEqual(["ancien", "sans", "recent"]);
  });

  it("trie par date limite la plus proche, les absentes en dernier", () => {
    const lignes = [
      ligne({ id: "sans" }),
      ligne({ id: "loin", dateLimite: "2027-01-01" }),
      ligne({ id: "proche", dateLimite: "2026-12-10" }),
    ];
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, tri: "limite" }))).toEqual(["proche", "loin", "sans"]);
  });

  it("trie par entreprise de A à Z", () => {
    const lignes = [ligne({ id: "z", entreprise: "Zeta" }), ligne({ id: "e", entreprise: "Étoile" })];
    expect(ids(filtrerEtTrier(lignes, { ...TOUT, tri: "entreprise" }))).toEqual(["e", "z"]);
  });
});

describe("compterParStatut", () => {
  it("compte chaque statut, zéros compris", () => {
    expect(compterParStatut([ligne({ id: "a" }), ligne({ id: "b", statut: "CLOSE" })])).toEqual({
      A_POSTULER: 0,
      POSTULE: 1,
      ENTRETIENS: 0,
      OFFRE: 0,
      CLOSE: 1,
    });
  });
});
