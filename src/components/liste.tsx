"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useSelectedLayoutSegments } from "next/navigation";
import { compterParStatut, filtrerEtTrier, type Filtres, type LigneListe, type Tri } from "@/domain/liste";
import { LIBELLES_STATUT, LIBELLES_TRI } from "@/domain/libelles";
import { STATUTS } from "@/domain/statuts";
import { formatJour } from "@/domain/dates";
import { COULEURS_STATUT, Options, PastilleStatut } from "./ui";
import { AjoutRapide } from "./ajout-rapide";

/** Deux colonnes sur grand écran ; sur écran étroit, la liste ou la fiche. */
export function Cadre({ lignes, children }: { lignes: LigneListe[]; children: ReactNode }) {
  const fiche = useSelectedLayoutSegments().length > 0;
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3">
        <Link href="/" className="text-lg font-bold text-accent">
          Suivi candidatures
        </Link>
        <AjoutRapide />
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className={`${fiche ? "hidden lg:flex" : "flex"} min-h-0 w-full flex-col lg:w-[27rem] lg:border-r lg:border-slate-200`}>
          <ListeCandidatures lignes={lignes} />
        </aside>
        <main className={`${fiche ? "block" : "hidden lg:block"} min-w-0 flex-1 overflow-y-auto`}>{children}</main>
      </div>
    </div>
  );
}

const SANS_FILTRE: Filtres = { texte: "", statut: "TOUS", aRelancer: false, tri: "activite" };

function ListeCandidatures({ lignes }: { lignes: LigneListe[] }) {
  const { id: active } = useParams<{ id?: string }>();
  const [filtres, setFiltres] = useState<Filtres>(SANS_FILTRE);
  const visibles = useMemo(() => filtrerEtTrier(lignes, filtres), [lignes, filtres]);
  const compteurs = compterParStatut(lignes);
  const nbARelancer = lignes.filter((l) => l.aRelancer).length;
  const changer = (patch: Partial<Filtres>) => setFiltres((f) => ({ ...f, ...patch }));

  const puce = (actif: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-semibold ${
      actif ? "border-accent bg-accent text-white" : "border-slate-300 bg-white text-slate-700 hover:border-accent"
    }`;

  return (
    <>
      <div className="space-y-3 border-b border-slate-200 p-4">
        <input
          type="search"
          className="champ"
          aria-label="Rechercher"
          placeholder="Entreprise, poste, lieu, texte de l'offre…"
          value={filtres.texte}
          onChange={(e) => changer({ texte: e.target.value })}
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par statut">
          <button type="button" aria-pressed={filtres.statut === "TOUS"} className={puce(filtres.statut === "TOUS")} onClick={() => changer({ statut: "TOUS" })}>
            Toutes {lignes.length}
          </button>
          {STATUTS.map((s) => (
            <button key={s} type="button" aria-pressed={filtres.statut === s} className={puce(filtres.statut === s)} onClick={() => changer({ statut: s })}>
              {LIBELLES_STATUT[s]} {compteurs[s]}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-pressed={filtres.aRelancer}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              filtres.aRelancer ? "border-orange-700 bg-orange-700 text-white" : "border-orange-300 bg-orange-50 text-orange-900"
            }`}
            onClick={() => changer({ aRelancer: !filtres.aRelancer })}
          >
            À relancer {nbARelancer}
          </button>
          <label className="flex items-center gap-2 text-xs whitespace-nowrap text-slate-600">
            Trier par
            <select className="champ w-auto py-1" value={filtres.tri} onChange={(e) => changer({ tri: e.target.value as Tri })}>
              <Options libelles={LIBELLES_TRI} />
            </select>
          </label>
        </div>
      </div>

      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {visibles.map((l) => (
          <li key={l.id}>
            <Carte ligne={l} active={l.id === active} />
          </li>
        ))}
        {lignes.length === 0 && (
          <li className="py-8 text-center text-sm text-slate-600">
            Aucune candidature. Appuie sur <kbd className="rounded border border-slate-300 bg-white px-1.5">N</kbd> pour en ajouter une.
          </li>
        )}
        {lignes.length > 0 && visibles.length === 0 && (
          <li className="py-8 text-center text-sm text-slate-600">
            Aucun résultat.
            <button type="button" className="btn btn-discret ml-1 underline" onClick={() => setFiltres({ ...SANS_FILTRE, tri: filtres.tri })}>
              Effacer les filtres
            </button>
          </li>
        )}
      </ul>
    </>
  );
}

function Carte({ ligne: l, active }: { ligne: LigneListe; active: boolean }) {
  return (
    <Link
      href={`/candidatures/${l.id}`}
      aria-current={active ? "page" : undefined}
      className={`carte block border-l-4 p-3 hover:shadow-md ${COULEURS_STATUT[l.statut].barre} ${active ? "ring-2 ring-accent" : ""}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate font-bold">{l.entreprise}</span>
          <span className="block truncate text-sm text-slate-600">{l.poste}</span>
        </span>
        <PastilleStatut statut={l.statut} motif={l.motifCloture} />
      </span>
      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
        {l.localisation && <span>{l.localisation}</span>}
        {l.dateCandidature && <span>Postulé le {formatJour(l.dateCandidature)}</span>}
        {l.aRelancer && <span className="rounded-full bg-orange-100 px-2 py-0.5 font-bold text-orange-900">À relancer</span>}
        {l.echeance && l.dateLimite && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-900">
            {l.echeance === "depassee" ? "Limite dépassée" : "Limite"} {formatJour(l.dateLimite)}
          </span>
        )}
      </span>
    </Link>
  );
}
