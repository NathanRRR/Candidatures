"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/action-result";
import type { ContactInput, EntretienInput, RelanceInput } from "@/lib/validations";
import * as ops from "@/server/operations";

// La logique (dont la remontée de la candidature dans « dernière activité ») est dans
// src/server/operations.ts, partagée avec le serveur MCP.

async function ecrire(operation: () => Promise<unknown>): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    await operation();
    revalidatePath("/", "layout");
    return null;
  });
}

export async function ajouterRelance(applicationId: string, input: RelanceInput) {
  return ecrire(() => ops.ajouterRelance(applicationId, input));
}

export async function modifierRelance(id: string, input: RelanceInput) {
  return ecrire(() => ops.modifierRelance(id, input));
}

export async function supprimerRelance(id: string) {
  return ecrire(() => ops.supprimerRelance(id));
}

export async function ajouterEntretien(applicationId: string, input: EntretienInput) {
  return ecrire(() => ops.ajouterEntretien(applicationId, input));
}

export async function modifierEntretien(id: string, input: EntretienInput) {
  return ecrire(() => ops.modifierEntretien(id, input));
}

export async function supprimerEntretien(id: string) {
  return ecrire(() => ops.supprimerEntretien(id));
}

export async function ajouterContact(applicationId: string, input: ContactInput) {
  return ecrire(() => ops.ajouterContact(applicationId, input));
}

export async function modifierContact(id: string, input: ContactInput) {
  return ecrire(() => ops.modifierContact(id, input));
}

export async function supprimerContact(id: string) {
  return ecrire(() => ops.supprimerContact(id));
}
