import { mkdir, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export function cheminAbsolu(relatif: string) {
  // Runtime data directory, not source: keep Turbopack's file tracing out of it.
  return path.join(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads"), relatif);
}

/** Écrit le fichier sous le dossier de la candidature et renvoie son chemin relatif. */
export async function enregistrerFichier(applicationId: string, fichier: File, extension: string) {
  const relatif = path.join(applicationId, `${randomUUID()}${extension}`);
  await mkdir(cheminAbsolu(applicationId), { recursive: true });
  await writeFile(cheminAbsolu(relatif), Buffer.from(await fichier.arrayBuffer()));
  return relatif;
}

/** Un fichier ou un dossier déjà absent n'est pas une erreur. */
export async function supprimerChemin(relatif: string) {
  await rm(cheminAbsolu(relatif), { recursive: true, force: true });
}
