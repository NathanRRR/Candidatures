// Écritures en base, SANS contrôle d'accès : partagées par les server actions (src/actions, qui
// appellent requireSession) et le serveur MCP (src/app/api/mcp, qui vérifie son jeton). Ne jamais
// les exposer autrement qu'à travers l'un de ces deux points d'entrée.
// Volontairement sans "use server" : ce ne sont pas des points d'entrée appelables par le navigateur.
// Les erreurs attendues (ZodError, RegleMetierError, P2025) sont traduites par runAction.

import { prisma } from "@/lib/prisma";
import {
  contactSchema,
  creationSchema,
  entretienSchema,
  modificationSchema,
  relanceSchema,
  statutSchema,
  type ContactInput,
  type CreationInput,
  type EntretienInput,
  type ModificationInput,
  type RelanceInput,
} from "@/lib/validations";
import { jourDe, versDate, versJour } from "@/domain/dates";
import { changerStatut, type Motif, type Statut } from "@/domain/statuts";
import { RegleMetierError } from "@/lib/errors";
import { supprimerChemin } from "@/server/uploads";

export async function creerCandidature(input: CreationInput): Promise<{ id: string }> {
  const { statut, motifCloture, ...champs } = creationSchema.parse(input);
  const etat = changerStatut({ dateCandidature: null }, statut, motifCloture ?? null, jourDe(new Date()));
  const { id } = await prisma.application.create({
    data: {
      ...champs,
      statut: etat.statut,
      motifCloture: etat.motifCloture,
      dateCandidature: versDate(etat.dateCandidature),
    },
  });
  return { id };
}

export async function modifierCandidature(id: string, input: ModificationInput): Promise<void> {
  const { dateCandidature, dateLimite, ...champs } = modificationSchema.parse(input);

  if (champs.salaireMin !== undefined || champs.salaireMax !== undefined) {
    const actuelle = await prisma.application.findUniqueOrThrow({ where: { id } });
    const min = champs.salaireMin === undefined ? actuelle.salaireMin : champs.salaireMin;
    const max = champs.salaireMax === undefined ? actuelle.salaireMax : champs.salaireMax;
    if (min !== null && max !== null && min > max) {
      throw new RegleMetierError("Le salaire minimum dépasse le maximum.");
    }
  }

  await prisma.application.update({
    where: { id },
    data: { ...champs, dateCandidature: versDate(dateCandidature), dateLimite: versDate(dateLimite) },
  });
}

export async function changerStatutCandidature(id: string, statut: Statut, motif: Motif | null): Promise<void> {
  const demande = statutSchema.parse({ statut, motif });
  const actuelle = await prisma.application.findUniqueOrThrow({ where: { id } });
  const etat = changerStatut(
    { dateCandidature: versJour(actuelle.dateCandidature) },
    demande.statut,
    demande.motif,
    jourDe(new Date())
  );
  await prisma.application.update({
    where: { id },
    data: { ...etat, dateCandidature: versDate(etat.dateCandidature) },
  });
}

export async function supprimerCandidature(id: string): Promise<void> {
  await prisma.application.delete({ where: { id } });
  await supprimerChemin(id);
}

// Éléments liés (relances, entretiens, contacts) : chaque écriture fait remonter sa candidature dans
// « dernière activité ».

async function toucher({ applicationId }: { applicationId: string }): Promise<void> {
  await prisma.application.update({ where: { id: applicationId }, data: { updatedAt: new Date() } });
}

const rattacher = (id: string) => ({ application: { connect: { id } } });

function donneesRelance(input: RelanceInput) {
  const { date, note } = relanceSchema.parse(input);
  return { date: versDate(date), note };
}

export async function ajouterRelance(applicationId: string, input: RelanceInput): Promise<{ id: string }> {
  const relance = await prisma.relance.create({ data: { ...donneesRelance(input), ...rattacher(applicationId) } });
  await toucher(relance);
  return { id: relance.id };
}

export async function modifierRelance(id: string, input: RelanceInput): Promise<void> {
  await toucher(await prisma.relance.update({ where: { id }, data: donneesRelance(input) }));
}

export async function supprimerRelance(id: string): Promise<void> {
  await toucher(await prisma.relance.delete({ where: { id } }));
}

export async function ajouterEntretien(applicationId: string, input: EntretienInput): Promise<{ id: string }> {
  const entretien = await prisma.entretien.create({ data: { ...entretienSchema.parse(input), ...rattacher(applicationId) } });
  await toucher(entretien);
  return { id: entretien.id };
}

export async function modifierEntretien(id: string, input: EntretienInput): Promise<void> {
  await toucher(await prisma.entretien.update({ where: { id }, data: entretienSchema.parse(input) }));
}

export async function supprimerEntretien(id: string): Promise<void> {
  await toucher(await prisma.entretien.delete({ where: { id } }));
}

export async function ajouterContact(applicationId: string, input: ContactInput): Promise<{ id: string }> {
  const contact = await prisma.contact.create({ data: { ...contactSchema.parse(input), ...rattacher(applicationId) } });
  await toucher(contact);
  return { id: contact.id };
}

export async function modifierContact(id: string, input: ContactInput): Promise<void> {
  await toucher(await prisma.contact.update({ where: { id }, data: contactSchema.parse(input) }));
}

export async function supprimerContact(id: string): Promise<void> {
  await toucher(await prisma.contact.delete({ where: { id } }));
}
