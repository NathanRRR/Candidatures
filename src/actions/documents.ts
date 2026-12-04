"use server";

import path from "node:path";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { runAction, type ActionResult } from "@/lib/action-result";
import { AttachmentValidationError } from "@/lib/errors";
import { typeDocumentSchema } from "@/lib/validations";
import { enregistrerFichier, supprimerChemin } from "@/server/uploads";

const TAILLE_MAX = 10 * 1024 * 1024;
const FORMATS: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

async function toucher(applicationId: string) {
  await prisma.application.update({ where: { id: applicationId }, data: { updatedAt: new Date() } });
  revalidatePath("/", "layout");
}

export async function ajouterDocument(applicationId: string, formData: FormData): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    const type = typeDocumentSchema.parse(formData.get("type"));
    const fichier = formData.get("file");
    if (!(fichier instanceof File) || fichier.size === 0) {
      throw new AttachmentValidationError("Choisis un fichier.");
    }
    if (fichier.size > TAILLE_MAX) {
      throw new AttachmentValidationError("Le fichier dépasse la taille maximale de 10 Mo.");
    }
    const extension = path.extname(fichier.name).toLowerCase();
    if (!FORMATS[extension] || FORMATS[extension] !== fichier.type) {
      throw new AttachmentValidationError("Seuls les fichiers PDF et DOCX sont acceptés.");
    }
    // Vérifie l'existence avant d'écrire : l'identifiant sert de nom de dossier.
    const { id } = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } });

    const cheminFichier = await enregistrerFichier(id, fichier, extension);
    try {
      await prisma.document.create({
        data: { applicationId: id, type, nomFichier: fichier.name.slice(-191), cheminFichier },
      });
    } catch (error) {
      await supprimerChemin(cheminFichier);
      throw error;
    }
    await toucher(id);
    return null;
  });
}

export async function supprimerDocument(id: string): Promise<ActionResult<null>> {
  return runAction(async () => {
    await requireSession();
    const document = await prisma.document.delete({ where: { id } });
    await supprimerChemin(document.cheminFichier);
    await toucher(document.applicationId);
    return null;
  });
}
