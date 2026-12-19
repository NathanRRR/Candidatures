"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/action-result";
import type { CreationInput, ModificationInput } from "@/lib/validations";
import type { Motif, Statut } from "@/domain/statuts";
import * as ops from "@/server/operations";

// La logique est dans src/server/operations.ts, partagée avec le serveur MCP.

const rafraichir = () => revalidatePath("/", "layout");

export async function creerCandidature(input: CreationInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireSession();
    const resultat = await ops.creerCandidature(input);
    rafraichir();
    return resultat;
  });
}

export async function modifierCandidature(id: string, input: ModificationInput): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    await ops.modifierCandidature(id, input);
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
    await ops.changerStatutCandidature(id, statut, motif);
    rafraichir();
    return null;
  });
}

export async function supprimerCandidature(id: string): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    await ops.supprimerCandidature(id);
    rafraichir();
    return null;
  });
}
