// Outils exposés à Claude par /api/mcp. Mêmes opérations, mêmes validations (zod) et mêmes messages
// d'erreur que l'interface (src/server/operations.ts + runAction). Pas d'outil de suppression.

import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action-result";
import { modificationSchema, type ModificationInput } from "@/lib/validations";
import { FUSEAU, jourDe } from "@/domain/dates";
import { LIBELLES_MOTIF, LIBELLES_STATUT } from "@/domain/libelles";
import { filtrerEtTrier, type Tri } from "@/domain/liste";
import { MOTIFS, STATUTS, type Motif, type Statut } from "@/domain/statuts";
import * as ops from "@/server/operations";
import { chargerFiche, chargerListe } from "@/server/queries";
import { type ServerInfo, type Tool, ToolError } from "./protocol";

export const SERVER_INFO: ServerInfo = {
  name: "candidatures",
  version: "1.0.0",
  instructions:
    "Suivi des candidatures (recherche d'emploi) de l'utilisateur, emploi.rivierenathan.fr. Statuts : A_POSTULER, " +
    "POSTULE, ENTRETIENS, OFFRE, CLOSE (avec un motif : REFUS, ABANDON, SANS_REPONSE). Passer en POSTULE date la " +
    "candidature du jour si elle ne l'était pas. aRelancer signale une candidature sans nouvelle depuis 10 jours. " +
    `Dates AAAA-MM-JJ ; l'utilisateur vit dans le fuseau ${FUSEAU} (UTC+4) : convertir ses heures d'entretien en ` +
    "conséquence (ou donner l'heure avec son décalage, ex. 2026-12-20T14:00:00+04:00). Commencer par list_applications.",
};

const ID = { type: "string", description: "Identifiant de la candidature (renvoyé par list_applications)" };
const TEXTE_OFFRE_APERCU = 3000;

const CHAMPS = {
  lienOffre: { type: ["string", "null"], description: "URL de l'annonce" },
  texteOffre: { type: ["string", "null"], description: "Texte de l'annonce (copié-collé)" },
  localisation: { type: ["string", "null"] },
  teletravail: { type: ["string", "null"], enum: ["OUI", "HYBRIDE", "NON", null] },
  typeContrat: { type: ["string", "null"], enum: ["CDI", "CDD", "FREELANCE", "STAGE", "ALTERNANCE", null] },
  salaireMin: { type: ["integer", "null"], description: "Brut annuel, en euros" },
  salaireMax: { type: ["integer", "null"], description: "Brut annuel, en euros" },
  dateCandidature: { type: ["string", "null"], description: "AAAA-MM-JJ" },
  dateLimite: { type: ["string", "null"], description: "Date limite pour postuler, AAAA-MM-JJ" },
  notes: { type: ["string", "null"], description: "Notes libres (remplacent les notes actuelles)" },
};
const CLES_MODIFICATION = ["entreprise", "poste", ...Object.keys(CHAMPS)] as const;

/** Exécute une opération avec la traduction d'erreurs de l'interface ; un refus devient une ToolError. */
async function executer<T>(fn: () => Promise<T>): Promise<T> {
  const r = await runAction(fn);
  if (!r.ok) throw new ToolError(r.message);
  return r.data;
}

function choisir(args: Record<string, unknown>, cles: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(cles.filter((c) => c in args).map((c) => [c, args[c]]));
}

function idRequis(args: Record<string, unknown>, cle = "id"): string {
  const id = args[cle];
  if (typeof id !== "string" || !id) throw new ToolError(`« ${cle} » manquant`);
  return id;
}

/** Fiche complète, texte de l'offre tronqué sauf demande explicite (il peut faire 200 000 caractères). */
async function fiche(id: string, texteComplet = false) {
  const f = await chargerFiche(id);
  if (!f) throw new ToolError(`Candidature ${id} introuvable`);
  const tronque = !texteComplet && f.texteOffre !== null && f.texteOffre.length > TEXTE_OFFRE_APERCU;
  return {
    ...f,
    statutLibelle: LIBELLES_STATUT[f.statut],
    motifLibelle: f.motifCloture ? LIBELLES_MOTIF[f.motifCloture] : null,
    texteOffre: tronque ? `${f.texteOffre!.slice(0, TEXTE_OFFRE_APERCU)}…` : f.texteOffre,
    ...(tronque ? { texteOffreTronque: true, texteOffreLongueur: f.texteOffre!.length } : {}),
  };
}

async function exister(id: string): Promise<void> {
  const trouvee = await prisma.application.findUnique({ where: { id }, select: { id: true } });
  if (!trouvee) throw new ToolError(`Candidature ${id} introuvable`);
}

/** Accepte une heure avec décalage (+04:00) : le schéma de l'app n'admet que l'UTC (« Z »). */
export function versInstantUtc(valeur: unknown): unknown {
  if (typeof valeur !== "string") return valeur;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?[+-]\d{2}:\d{2}$/.test(valeur)) return valeur;
  const instant = new Date(valeur);
  return Number.isNaN(instant.getTime()) ? valeur : instant.toISOString();
}

export const TOOLS: Tool[] = [
  {
    name: "list_applications",
    description:
      "Liste les candidatures (résumé), par défaut toutes, triées par dernière activité. Filtres : statut, à relancer, texte " +
      "(entreprise, poste, lieu, texte de l'offre).",
    annotations: { title: "Lister les candidatures", readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        statut: { type: "string", enum: [...STATUTS] },
        aRelancer: { type: "boolean", description: "Seulement celles à relancer" },
        texte: { type: "string" },
        tri: { type: "string", enum: ["activite", "candidature", "limite", "entreprise"], description: "Défaut : activite" },
        limit: { type: "integer", minimum: 1, maximum: 200, description: "Défaut : 50" },
      },
    },
    handler: async (args) => {
      const statut = args.statut ?? "TOUS";
      if (statut !== "TOUS" && !STATUTS.includes(statut as Statut)) throw new ToolError(`Statut inconnu : ${String(statut)}`);
      const tri = (args.tri ?? "activite") as Tri;
      if (!["activite", "candidature", "limite", "entreprise"].includes(tri)) throw new ToolError("Tri inconnu");
      if (args.texte !== undefined && typeof args.texte !== "string") throw new ToolError("« texte » invalide");
      const limite = typeof args.limit === "number" ? Math.min(200, Math.max(1, Math.round(args.limit))) : 50;

      const lignes = filtrerEtTrier(await chargerListe(), {
        statut: statut as Statut | "TOUS",
        aRelancer: args.aRelancer === true,
        texte: (args.texte as string | undefined) ?? "",
        tri,
      });
      return {
        total: lignes.length,
        affichees: Math.min(limite, lignes.length),
        candidatures: lignes.slice(0, limite).map(({ recherche: _recherche, ...l }) => ({
          ...l,
          statutLibelle: LIBELLES_STATUT[l.statut],
        })),
      };
    },
  },
  {
    name: "get_application",
    description:
      "Fiche complète d'une candidature : champs, relances, entretiens, contacts, documents. Le texte de l'offre est " +
      "tronqué à 3000 caractères sauf avec texteComplet=true.",
    annotations: { title: "Voir une candidature", readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: { id: ID, texteComplet: { type: "boolean", description: "Texte de l'offre en entier" } },
      required: ["id"],
    },
    handler: async (args) => fiche(idRequis(args), args.texteComplet === true),
  },
  {
    name: "create_application",
    description: "Crée une candidature. Renvoie la fiche créée.",
    annotations: { title: "Créer une candidature", readOnlyHint: false, destructiveHint: false },
    inputSchema: {
      type: "object",
      properties: {
        entreprise: { type: "string" },
        poste: { type: "string" },
        statut: { type: "string", enum: [...STATUTS], description: "Défaut : A_POSTULER" },
        motifCloture: { type: "string", enum: [...MOTIFS], description: "Obligatoire si statut = CLOSE" },
        ...CHAMPS,
      },
      required: ["entreprise", "poste"],
    },
    handler: async (args) => {
      const creation = choisir(args, ["entreprise", "poste", "statut", "motifCloture", "lienOffre", "texteOffre"]);
      const complements = choisir(args, ["localisation", "teletravail", "typeContrat", "salaireMin", "salaireMax", "dateCandidature", "dateLimite", "notes"]);
      // Compléments validés avant la création : pas de candidature à moitié enregistrée.
      await executer(async () => modificationSchema.parse(complements));
      const { id } = await executer(() => ops.creerCandidature(creation as Parameters<typeof ops.creerCandidature>[0]));
      if (Object.keys(complements).length) await executer(() => ops.modifierCandidature(id, complements as ModificationInput));
      return fiche(id);
    },
  },
  {
    name: "update_application",
    description:
      "Modifie une candidature : seuls les champs fournis changent (null vide un champ). Pour le statut, utiliser " +
      "set_application_status. Renvoie la fiche à jour.",
    annotations: { title: "Modifier une candidature", readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: { id: ID, entreprise: { type: "string" }, poste: { type: "string" }, ...CHAMPS },
      required: ["id"],
    },
    handler: async (args) => {
      const id = idRequis(args);
      await exister(id);
      await executer(() => ops.modifierCandidature(id, choisir(args, CLES_MODIFICATION) as ModificationInput));
      return fiche(id);
    },
  },
  {
    name: "set_application_status",
    description: "Change le statut d'une candidature (motif obligatoire pour CLOSE). Renvoie la fiche à jour.",
    annotations: { title: "Changer le statut", readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        id: ID,
        statut: { type: "string", enum: [...STATUTS] },
        motif: { type: "string", enum: [...MOTIFS] },
      },
      required: ["id", "statut"],
    },
    handler: async (args) => {
      const id = idRequis(args);
      await exister(id);
      await executer(() => ops.changerStatutCandidature(id, args.statut as Statut, (args.motif ?? null) as Motif | null));
      return fiche(id);
    },
  },
  {
    name: "add_followup",
    description: "Note une relance (le jour où l'utilisateur a relancé l'entreprise). Renvoie la fiche à jour.",
    annotations: { title: "Ajouter une relance", readOnlyHint: false, destructiveHint: false },
    inputSchema: {
      type: "object",
      properties: {
        applicationId: ID,
        date: { type: "string", description: "AAAA-MM-JJ, défaut : aujourd'hui" },
        note: { type: "string" },
      },
      required: ["applicationId"],
    },
    handler: async (args) => {
      const id = idRequis(args, "applicationId");
      await exister(id);
      const date = args.date ?? jourDe(new Date());
      await executer(() => ops.ajouterRelance(id, { date: date as string, note: args.note as string | undefined }));
      return fiche(id);
    },
  },
  {
    name: "add_interview",
    description: "Ajoute un entretien (passé ou à venir). Renvoie la fiche à jour.",
    annotations: { title: "Ajouter un entretien", readOnlyHint: false, destructiveHint: false },
    inputSchema: {
      type: "object",
      properties: {
        applicationId: ID,
        dateHeure: { type: "string", description: "ISO 8601 avec décalage ou en UTC, ex. 2026-12-20T14:00:00+04:00" },
        type: { type: "string", enum: ["TELEPHONE", "VISIO", "PRESENTIEL"] },
        compteRendu: { type: "string" },
        prochaineEtape: { type: "string" },
      },
      required: ["applicationId", "dateHeure", "type"],
    },
    handler: async (args) => {
      const id = idRequis(args, "applicationId");
      await exister(id);
      const entretien = { ...choisir(args, ["type", "compteRendu", "prochaineEtape"]), dateHeure: versInstantUtc(args.dateHeure) };
      await executer(() => ops.ajouterEntretien(id, entretien as Parameters<typeof ops.ajouterEntretien>[1]));
      return fiche(id);
    },
  },
  {
    name: "update_interview",
    description:
      "Modifie un entretien existant (id donné par get_application), par exemple pour ajouter le compte rendu : seuls " +
      "les champs fournis changent. Renvoie la fiche à jour.",
    annotations: { title: "Modifier un entretien", readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Identifiant de l'entretien" },
        dateHeure: { type: "string" },
        type: { type: "string", enum: ["TELEPHONE", "VISIO", "PRESENTIEL"] },
        compteRendu: { type: ["string", "null"] },
        prochaineEtape: { type: ["string", "null"] },
      },
      required: ["id"],
    },
    handler: async (args) => {
      const id = idRequis(args);
      const actuel = await prisma.entretien.findUnique({ where: { id } });
      if (!actuel) throw new ToolError(`Entretien ${id} introuvable`);
      const fusion = {
        dateHeure: "dateHeure" in args ? versInstantUtc(args.dateHeure) : actuel.dateHeure.toISOString(),
        type: args.type ?? actuel.type,
        compteRendu: "compteRendu" in args ? args.compteRendu : actuel.compteRendu,
        prochaineEtape: "prochaineEtape" in args ? args.prochaineEtape : actuel.prochaineEtape,
      };
      await executer(() => ops.modifierEntretien(id, fusion as Parameters<typeof ops.modifierEntretien>[1]));
      return fiche(actuel.applicationId);
    },
  },
  {
    name: "add_contact",
    description: "Ajoute un contact (recruteur, manager…) à une candidature. Renvoie la fiche à jour.",
    annotations: { title: "Ajouter un contact", readOnlyHint: false, destructiveHint: false },
    inputSchema: {
      type: "object",
      properties: {
        applicationId: ID,
        nom: { type: "string" },
        role: { type: "string" },
        email: { type: "string" },
        telephone: { type: "string" },
      },
      required: ["applicationId", "nom"],
    },
    handler: async (args) => {
      const id = idRequis(args, "applicationId");
      await exister(id);
      await executer(() => ops.ajouterContact(id, choisir(args, ["nom", "role", "email", "telephone"]) as Parameters<typeof ops.ajouterContact>[1]));
      return fiche(id);
    },
  },
];
