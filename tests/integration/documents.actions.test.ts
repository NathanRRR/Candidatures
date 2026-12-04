import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { existsSync } from "node:fs";
import { prisma } from "@/lib/prisma";
import { creerCandidature, supprimerCandidature } from "@/actions/applications";
import { ajouterDocument, supprimerDocument } from "@/actions/documents";
import { cheminAbsolu } from "@/server/uploads";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
let id: string;

beforeEach(async () => {
  await prisma.application.deleteMany();
  const r = await creerCandidature({ entreprise: "Acme", poste: "Dev" });
  if (!r.ok) throw new Error(r.message);
  id = r.data.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

function formulaire(nom: string, mime: string, taille = 10, type = "CV") {
  const f = new FormData();
  f.set("type", type);
  f.set("file", new File([new Uint8Array(taille)], nom, { type: mime }));
  return f;
}

async function premier() {
  return prisma.document.findFirstOrThrow({ where: { applicationId: id } });
}

describe("documents", () => {
  it("accepte un PDF et un DOCX", async () => {
    expect((await ajouterDocument(id, formulaire("cv.pdf", PDF))).ok).toBe(true);
    expect((await ajouterDocument(id, formulaire("lettre.DOCX", DOCX))).ok).toBe(true);
  });

  it("refuse un format, une taille ou une catégorie hors règles", async () => {
    expect((await ajouterDocument(id, formulaire("a.exe", PDF))).ok).toBe(false);
    expect((await ajouterDocument(id, formulaire("a.pdf", "text/html"))).ok).toBe(false);
    expect((await ajouterDocument(id, formulaire("a.pdf", PDF, 10 * 1024 * 1024 + 1))).ok).toBe(false);
    expect((await ajouterDocument(id, formulaire("a.pdf", PDF, 10, "VIRUS"))).ok).toBe(false);
    expect(await prisma.document.count()).toBe(0);
  });

  it("supprime la ligne et le fichier", async () => {
    await ajouterDocument(id, formulaire("cv.pdf", PDF));
    const doc = await premier();
    expect(existsSync(cheminAbsolu(doc.cheminFichier))).toBe(true);
    expect((await supprimerDocument(doc.id)).ok).toBe(true);
    expect(existsSync(cheminAbsolu(doc.cheminFichier))).toBe(false);
    expect(await prisma.document.count()).toBe(0);
  });

  it("retire le dossier avec la candidature", async () => {
    await ajouterDocument(id, formulaire("cv.pdf", PDF));
    const doc = await premier();
    expect((await supprimerCandidature(id)).ok).toBe(true);
    expect(existsSync(cheminAbsolu(doc.cheminFichier))).toBe(false);
  });
});
