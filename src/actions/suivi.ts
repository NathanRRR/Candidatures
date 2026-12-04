"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/action-result";
import {
  contactSchema,
  entretienSchema,
  relanceSchema,
  type ContactInput,
  type EntretienInput,
  type RelanceInput,
} from "@/lib/validations";
import { versDate } from "@/domain/dates";

/** Écrit un élément lié, puis fait remonter sa candidature dans « dernière activité ». */
async function ecrire(operation: () => Promise<{ applicationId: string }>): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    const { applicationId } = await operation();
    await prisma.application.update({ where: { id: applicationId }, data: { updatedAt: new Date() } });
    revalidatePath("/", "layout");
    return null;
  });
}

const rattacher = (id: string) => ({ application: { connect: { id } } });

function donneesRelance(input: RelanceInput) {
  const { date, note } = relanceSchema.parse(input);
  return { date: versDate(date), note };
}

export async function ajouterRelance(applicationId: string, input: RelanceInput) {
  return ecrire(async () =>
    prisma.relance.create({ data: { ...donneesRelance(input), ...rattacher(applicationId) } })
  );
}

export async function modifierRelance(id: string, input: RelanceInput) {
  return ecrire(async () => prisma.relance.update({ where: { id }, data: donneesRelance(input) }));
}

export async function supprimerRelance(id: string) {
  return ecrire(async () => prisma.relance.delete({ where: { id } }));
}

export async function ajouterEntretien(applicationId: string, input: EntretienInput) {
  return ecrire(async () =>
    prisma.entretien.create({ data: { ...entretienSchema.parse(input), ...rattacher(applicationId) } })
  );
}

export async function modifierEntretien(id: string, input: EntretienInput) {
  return ecrire(async () => prisma.entretien.update({ where: { id }, data: entretienSchema.parse(input) }));
}

export async function supprimerEntretien(id: string) {
  return ecrire(async () => prisma.entretien.delete({ where: { id } }));
}

export async function ajouterContact(applicationId: string, input: ContactInput) {
  return ecrire(async () =>
    prisma.contact.create({ data: { ...contactSchema.parse(input), ...rattacher(applicationId) } })
  );
}

export async function modifierContact(id: string, input: ContactInput) {
  return ecrire(async () => prisma.contact.update({ where: { id }, data: contactSchema.parse(input) }));
}

export async function supprimerContact(id: string) {
  return ecrire(async () => prisma.contact.delete({ where: { id } }));
}
