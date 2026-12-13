import { describe, it, expect, afterAll } from "vitest";
import { createPrismaClient } from "@/lib/prisma";

const prisma = createPrismaClient();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("prisma schema", () => {
  it("crée une candidature avec ses éléments liés et les supprime en cascade", async () => {
    const app = await prisma.application.create({
      data: {
        entreprise: "Acme",
        poste: "Développeur",
        contacts: { create: { nom: "Jane Doe" } },
        relances: { create: { date: new Date("2026-08-10") } },
        entretiens: { create: { dateHeure: new Date("2026-08-15T09:30:00Z"), type: "VISIO" } },
        documents: { create: { nomFichier: "cv.pdf", type: "CV", cheminFichier: "test/cv.pdf" } },
      },
      include: { contacts: true, relances: true, entretiens: true, documents: true },
    });

    expect(app.statut).toBe("A_POSTULER");
    expect(app.contacts).toHaveLength(1);
    expect(app.relances).toHaveLength(1);
    expect(app.entretiens).toHaveLength(1);
    expect(app.documents).toHaveLength(1);

    await prisma.application.delete({ where: { id: app.id } });
    expect(await prisma.document.count({ where: { applicationId: app.id } })).toBe(0);
  });
});
