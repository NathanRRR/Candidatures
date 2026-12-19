import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { jourDe } from "@/domain/dates";
import { handleMessage } from "@/server/mcp/protocol";
import { SERVER_INFO, TOOLS, versInstantUtc } from "@/server/mcp/tools";

beforeEach(async () => {
  await prisma.application.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

/** Appelle un outil comme le ferait Claude, par le protocole. */
async function outil(name: string, args: Record<string, unknown> = {}) {
  const res = (await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, TOOLS, SERVER_INFO)) as {
    result: { content: { text: string }[]; isError?: boolean };
  };
  const text = res.result.content[0].text;
  return res.result.isError ? { erreur: text } : JSON.parse(text);
}

describe("serveur MCP des candidatures", () => {
  it("crée une candidature avec ses compléments, puis la liste", async () => {
    const f = await outil("create_application", {
      entreprise: "Acme",
      poste: "Développeur",
      statut: "POSTULE",
      localisation: "Saint-Denis",
      typeContrat: "CDI",
      salaireMin: 40000,
    });
    expect(f).toMatchObject({ entreprise: "Acme", statut: "POSTULE", statutLibelle: "Postulé", localisation: "Saint-Denis", typeContrat: "CDI", dateCandidature: jourDe(new Date()) });

    const liste = await outil("list_applications", { texte: "acme" });
    expect(liste.total).toBe(1);
    expect(liste.candidatures[0]).toMatchObject({ id: f.id, statutLibelle: "Postulé" });
    expect(liste.candidatures[0]).not.toHaveProperty("recherche");
  });

  it("refuse des compléments invalides sans créer de candidature", async () => {
    const r = await outil("create_application", { entreprise: "Acme", poste: "Dev", dateLimite: "31/12/2026" });
    expect(r.erreur).toBe("La date n'est pas valide.");
    expect(await prisma.application.count()).toBe(0);
  });

  it("modifie, change le statut (motif exigé pour CLOSE) et filtre par statut", async () => {
    const { id } = await outil("create_application", { entreprise: "Acme", poste: "Dev" });
    expect(await outil("update_application", { id, notes: "Bon feeling", salaireMin: 50000, salaireMax: 40000 })).toEqual({
      erreur: "Le salaire minimum dépasse le maximum.",
    });
    expect((await outil("update_application", { id, notes: "Bon feeling" })).notes).toBe("Bon feeling");
    expect(await outil("set_application_status", { id, statut: "CLOSE" })).toEqual({ erreur: "Choisis un motif pour clore la candidature." });
    expect(await outil("set_application_status", { id, statut: "CLOSE", motif: "REFUS" })).toMatchObject({ statut: "CLOSE", motifLibelle: "Refus" });
    expect((await outil("list_applications", { statut: "CLOSE" })).total).toBe(1);
    expect((await outil("list_applications", { statut: "POSTULE" })).total).toBe(0);
  });

  it("ajoute relance (datée du jour par défaut), entretien avec décalage horaire, contact ; met à jour l'entretien", async () => {
    const { id } = await outil("create_application", { entreprise: "Acme", poste: "Dev", statut: "POSTULE" });
    expect((await outil("add_followup", { applicationId: id })).relances[0].date).toBe(jourDe(new Date()));

    const f = await outil("add_interview", { applicationId: id, dateHeure: "2026-12-20T14:00:00+04:00", type: "VISIO" });
    expect(f.entretiens[0]).toMatchObject({ dateHeure: "2026-12-20T10:00:00.000Z", type: "VISIO", compteRendu: null });

    const maj = await outil("update_interview", { id: f.entretiens[0].id, compteRendu: "Très bien passé" });
    expect(maj.entretiens[0]).toMatchObject({ dateHeure: "2026-12-20T10:00:00.000Z", type: "VISIO", compteRendu: "Très bien passé" });

    expect((await outil("add_contact", { applicationId: id, nom: "Jeanne Martin", email: "pas-un-email" })).erreur).toBe("L'email n'est pas valide.");
    expect((await outil("add_contact", { applicationId: id, nom: "Jeanne Martin", role: "RH" })).contacts).toHaveLength(1);
  });

  it("tronque le texte de l'offre sauf demande explicite", async () => {
    const { id } = await outil("create_application", { entreprise: "Acme", poste: "Dev", texteOffre: "x".repeat(5000) });
    const court = await outil("get_application", { id });
    expect(court).toMatchObject({ texteOffreTronque: true, texteOffreLongueur: 5000 });
    expect(court.texteOffre.length).toBe(3001);
    expect((await outil("get_application", { id, texteComplet: true })).texteOffre.length).toBe(5000);
  });

  it("identifiants inconnus : erreur lisible", async () => {
    expect(await outil("get_application", { id: "inconnu" })).toEqual({ erreur: "Candidature inconnu introuvable" });
    expect(await outil("add_followup", { applicationId: "inconnu" })).toEqual({ erreur: "Candidature inconnu introuvable" });
    expect(await outil("update_interview", { id: "inconnu" })).toEqual({ erreur: "Entretien inconnu introuvable" });
    expect(await outil("list_applications", { statut: "NOPE" })).toEqual({ erreur: "Statut inconnu : NOPE" });
  });
});

describe("versInstantUtc", () => {
  it("convertit une heure avec décalage, laisse le reste au schéma", () => {
    expect(versInstantUtc("2026-12-20T09:30+04:00")).toBe("2026-12-20T05:30:00.000Z");
    expect(versInstantUtc("2026-12-20T09:30:00Z")).toBe("2026-12-20T09:30:00Z");
    expect(versInstantUtc("demain")).toBe("demain");
    expect(versInstantUtc(42)).toBe(42);
  });
});
