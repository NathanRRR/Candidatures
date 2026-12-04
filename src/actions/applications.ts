"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/action-result";
import {
  creationSchema,
  modificationSchema,
  statutSchema,
  type CreationInput,
  type ModificationInput,
} from "@/lib/validations";
import { jourDe, versDate, versJour } from "@/domain/dates";
import { changerStatut, type Motif, type Statut } from "@/domain/statuts";
import { RegleMetierError } from "@/lib/errors";
import { supprimerChemin } from "@/server/uploads";

const rafraichir = () => revalidatePath("/", "layout");

export async function creerCandidature(input: CreationInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireSession();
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
    rafraichir();
    return { id };
  });
}

export async function modifierCandidature(id: string, input: ModificationInput): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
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
    rafraichir();
    return null;
  });
}

export async function changerStatutCandidature(
  id: string,
  statut: Statut,
  motif: Motif | null
): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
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
    rafraichir();
    return null;
  });
}

export async function supprimerCandidature(id: string): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    await prisma.application.delete({ where: { id } });
    await supprimerChemin(id);
    rafraichir();
    return null;
  });
}
