"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { LIBELLES_MOTIF, LIBELLES_STATUT } from "@/domain/libelles";
import type { Motif, Statut } from "@/domain/statuts";

export const COULEURS_STATUT: Record<Statut, { pastille: string; barre: string }> = {
  A_POSTULER: { pastille: "bg-amber-100 text-amber-900", barre: "border-l-amber-400" },
  POSTULE: { pastille: "bg-blue-100 text-blue-900", barre: "border-l-blue-500" },
  ENTRETIENS: { pastille: "bg-violet-100 text-violet-900", barre: "border-l-violet-500" },
  OFFRE: { pastille: "bg-emerald-100 text-emerald-900", barre: "border-l-emerald-500" },
  CLOSE: { pastille: "bg-slate-200 text-slate-700", barre: "border-l-slate-400" },
};

export function PastilleStatut({ statut, motif }: { statut: Statut; motif?: Motif | null }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${COULEURS_STATUT[statut].pastille}`}>
      {LIBELLES_STATUT[statut]}
      {motif ? ` · ${LIBELLES_MOTIF[motif]}` : ""}
    </span>
  );
}

export function Options({ libelles, vide }: { libelles: Record<string, string>; vide?: string }) {
  return (
    <>
      {vide !== undefined && <option value="">{vide}</option>}
      {Object.entries(libelles).map(([valeur, libelle]) => (
        <option key={valeur} value={valeur}>
          {libelle}
        </option>
      ))}
    </>
  );
}

export function Champ({ libelle, children, className }: { libelle: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="etiquette">{libelle}</span>
      {children}
    </label>
  );
}

export function Section({ titre, action, children }: { titre: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="carte p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold tracking-wide text-accent uppercase">{titre}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Transforme une panne (réseau, serveur) en message affichable. */
export async function sansEchec<T>(action: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await action;
  } catch {
    return { ok: false, message: "Une erreur inattendue est survenue." };
  }
}

export function Dialogue({
  ouvert,
  titre,
  onFermer,
  children,
}: {
  ouvert: boolean;
  titre: string;
  onFermer: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogue = ref.current;
    if (!dialogue) return;
    if (ouvert && !dialogue.open) dialogue.showModal();
    if (!ouvert && dialogue.open) dialogue.close();
  }, [ouvert]);

  return (
    <dialog
      ref={ref}
      aria-label={titre}
      // Échap passe par onFermer, qui peut demander confirmation.
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onFermer();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
    >
      {ouvert && (
        <>
          <h2 className="mb-4 text-lg font-bold">{titre}</h2>
          {children}
        </>
      )}
    </dialog>
  );
}

export function Confirmation({
  libelle,
  message,
  onConfirmer,
  className = "btn btn-discret text-red-700",
}: {
  libelle: string;
  message: string;
  onConfirmer: () => Promise<ActionResult<unknown>>;
  className?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function confirmer() {
    setEnCours(true);
    const resultat = await sansEchec(onConfirmer());
    setEnCours(false);
    if (resultat.ok) setOuvert(false);
    else setErreur(resultat.message);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setErreur(null);
          setOuvert(true);
        }}
      >
        {libelle}
      </button>
      <Dialogue ouvert={ouvert} titre="Confirmer la suppression" onFermer={() => setOuvert(false)}>
        <p className="mb-4 text-sm text-slate-700">{message}</p>
        {erreur && (
          <p className="alerte mb-4" role="alert">
            {erreur}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondaire" onClick={() => setOuvert(false)}>
            Annuler
          </button>
          <button type="button" className="btn btn-danger" disabled={enCours} onClick={confirmer}>
            Supprimer
          </button>
        </div>
      </Dialogue>
    </>
  );
}
