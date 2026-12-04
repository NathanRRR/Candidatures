import { z } from "zod";
import { MOTIFS, STATUTS } from "@/domain/statuts";
import {
  cles,
  LIBELLES_CONTRAT,
  LIBELLES_DOCUMENT,
  LIBELLES_ENTRETIEN,
  LIBELLES_TELETRAVAIL,
} from "@/domain/libelles";

const videEnNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/** Champ qu'on peut omettre (inchangé) ou vider (null). */
function facultatif<T extends z.ZodType>(schema: T) {
  return z.preprocess(videEnNull, schema.nullable()).optional();
}

const requis = (message: string) => z.string({ error: message }).trim().min(1, message).max(191, "Texte trop long.");
const court = facultatif(z.string().trim().max(191, "Texte trop long (191 caractères au plus)."));
const notes = facultatif(z.string().trim().max(15_000, "Texte trop long (15 000 caractères au plus)."));
const jour = facultatif(z.iso.date({ error: "La date n'est pas valide." }));
const salaire = facultatif(
  z.coerce.number({ error: "Salaire invalide." }).int("Salaire invalide.").min(0, "Salaire invalide.").max(10_000_000, "Salaire invalide.")
);
const texteOffre = facultatif(z.string().trim().max(200_000, "Le texte de l'offre est trop long."));

const LIEN_INVALIDE = "Le lien de l'offre n'est pas valide.";
const lienOffre = z
  .preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const s = v.trim();
      if (!s) return null;
      return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
    },
    z.url({ protocol: /^https?$/, error: LIEN_INVALIDE }).max(2048, LIEN_INVALIDE).nullable()
  )
  .optional();

export const creationSchema = z.object({
  entreprise: requis("L'entreprise est requise"),
  poste: requis("Le poste est requis"),
  statut: z.enum(STATUTS).default("A_POSTULER"),
  motifCloture: z.enum(MOTIFS).nullable().optional(),
  lienOffre,
  texteOffre,
});
export type CreationInput = z.input<typeof creationSchema>;

export const modificationSchema = z.object({
  entreprise: requis("L'entreprise est requise").optional(),
  poste: requis("Le poste est requis").optional(),
  lienOffre,
  texteOffre,
  localisation: court,
  teletravail: facultatif(z.enum(cles(LIBELLES_TELETRAVAIL))),
  typeContrat: facultatif(z.enum(cles(LIBELLES_CONTRAT))),
  salaireMin: salaire,
  salaireMax: salaire,
  dateCandidature: jour,
  dateLimite: jour,
  notes,
});
export type ModificationInput = z.input<typeof modificationSchema>;

export const statutSchema = z.object({
  statut: z.enum(STATUTS),
  motif: z.enum(MOTIFS).nullable(),
});

export const relanceSchema = z.object({
  date: z.iso.date({ error: "La date est requise." }),
  note: notes,
});
export type RelanceInput = z.input<typeof relanceSchema>;

export const entretienSchema = z.object({
  dateHeure: z.iso.datetime({ error: "La date et l'heure sont requises." }),
  type: z.enum(cles(LIBELLES_ENTRETIEN)),
  compteRendu: notes,
  prochaineEtape: court,
});
export type EntretienInput = z.input<typeof entretienSchema>;

export const contactSchema = z.object({
  nom: requis("Le nom est requis"),
  role: court,
  email: facultatif(z.email("L'email n'est pas valide.").max(191)),
  telephone: court,
});
export type ContactInput = z.input<typeof contactSchema>;

export const typeDocumentSchema = z.enum(cles(LIBELLES_DOCUMENT), { error: "Type de document inconnu." });
