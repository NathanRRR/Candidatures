"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { changerStatutCandidature, modifierCandidature, supprimerCandidature } from "@/actions/applications";
import { creerFileEnregistrement, type EtatEnregistrement } from "@/lib/enregistrement";
import type { ModificationInput } from "@/lib/validations";
import { LIBELLES_CONTRAT, LIBELLES_MOTIF, LIBELLES_STATUT, LIBELLES_TELETRAVAIL } from "@/domain/libelles";
import type { Motif, Statut } from "@/domain/statuts";
import type { Fiche } from "@/server/queries";
import { COULEURS_STATUT, Confirmation, Options, Section, sansEchec } from "./ui";
import { Contacts, Documents, Suivi } from "./fiche-suivi";

function useEnregistrementAuto(initiale: string, enregistrer: Parameters<typeof creerFileEnregistrement>[0]["enregistrer"]) {
  const [valeur, setValeur] = useState(initiale);
  const [etat, setEtat] = useState<{ nom: EtatEnregistrement; message?: string }>({ nom: "repos" });
  const dernier = useRef(enregistrer);
  dernier.current = enregistrer;
  const [file] = useState(() =>
    creerFileEnregistrement({
      initiale,
      enregistrer: (v) => dernier.current(v),
      surEtat: (nom, message) => setEtat({ nom, message }),
    })
  );

  useEffect(() => {
    if (file.synchroniser(initiale)) setValeur(initiale);
  }, [file, initiale]);

  // Quitter la fiche ne doit rien perdre.
  useEffect(() => () => void file.vider(), [file]);

  return {
    valeur,
    etat,
    valider: () => void file.vider(),
    saisir(v: string) {
      setValeur(v);
      file.saisir(v);
    },
  };
}

function ChampAuto({
  id,
  champ,
  libelle,
  initiale,
  type = "text",
  options,
  lignes,
  className = "",
  sansLibelle = false,
}: {
  id: string;
  champ: keyof ModificationInput;
  libelle: string;
  initiale: string | number | null;
  type?: "text" | "date" | "number" | "textarea" | "select";
  options?: Record<string, string>;
  lignes?: number;
  className?: string;
  sansLibelle?: boolean;
}) {
  const { valeur, saisir, valider, etat } = useEnregistrementAuto(String(initiale ?? ""), (v) =>
    modifierCandidature(id, { [champ]: v })
  );
  const commun = {
    className: `champ ${className}`,
    value: valeur,
    onBlur: valider,
    "aria-label": libelle,
    "aria-invalid": etat.nom === "erreur",
  };

  return (
    <div>
      <div className="flex min-h-4 items-baseline justify-between gap-2">
        {!sansLibelle && <span className="etiquette">{libelle}</span>}
        <span className="ml-auto text-xs text-slate-500" aria-live="polite">
          {etat.nom === "en_cours" && "Enregistrement…"}
          {etat.nom === "enregistre" && "Enregistré ✓"}
        </span>
      </div>
      {type === "textarea" ? (
        <textarea {...commun} rows={lignes} onChange={(e) => saisir(e.target.value)} />
      ) : type === "select" ? (
        <select
          {...commun}
          onChange={(e) => {
            saisir(e.target.value);
            valider();
          }}
        >
          <Options libelles={options ?? {}} vide="—" />
        </select>
      ) : (
        <input {...commun} type={type} min={type === "number" ? 0 : undefined} onChange={(e) => saisir(e.target.value)} />
      )}
      {etat.nom === "erreur" && (
        <p className="mt-1 text-xs text-red-700" role="alert">
          {etat.message}{" "}
          <button type="button" className="font-bold underline" onClick={valider}>
            Réessayer
          </button>
        </p>
      )}
    </div>
  );
}

function EnTete({ fiche }: { fiche: Fiche }) {
  const router = useRouter();
  const [choix, setChoix] = useState<Statut | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const statut = choix ?? fiche.statut;

  async function appliquer(nouveau: Statut, motif: Motif | null) {
    setChoix(nouveau);
    const resultat = await sansEchec(changerStatutCandidature(fiche.id, nouveau, motif));
    setErreur(resultat.ok ? null : resultat.message);
    setChoix(null);
  }

  return (
    <header className={`carte space-y-3 border-l-4 p-5 ${COULEURS_STATUT[fiche.statut].barre}`}>
      <ChampAuto id={fiche.id} champ="entreprise" libelle="Entreprise" initiale={fiche.entreprise} className="text-xl font-bold" sansLibelle />
      <ChampAuto id={fiche.id} champ="poste" libelle="Poste" initiale={fiche.poste} sansLibelle />
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Statut"
          className={`rounded-full px-3 py-1.5 text-sm font-bold ${COULEURS_STATUT[statut].pastille}`}
          value={statut}
          onChange={(e) => {
            const nouveau = e.target.value as Statut;
            // La clôture attend son motif.
            if (nouveau === "CLOSE") setChoix(nouveau);
            else void appliquer(nouveau, null);
          }}
        >
          <Options libelles={LIBELLES_STATUT} />
        </select>
        {statut === "CLOSE" && (
          <select
            aria-label="Motif de clôture"
            className="champ w-auto"
            value={fiche.motifCloture ?? ""}
            onChange={(e) => e.target.value && void appliquer("CLOSE", e.target.value as Motif)}
          >
            <Options libelles={LIBELLES_MOTIF} vide="Choisir un motif…" />
          </select>
        )}
        {fiche.aRelancer && <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-900">À relancer</span>}
        <span className="ml-auto flex items-center gap-2">
          {fiche.lienOffre && (
            <a className="btn btn-secondaire" href={fiche.lienOffre} target="_blank" rel="noopener noreferrer">
              Ouvrir l'offre ↗
            </a>
          )}
          <Confirmation
            libelle="Supprimer"
            className="btn btn-danger"
            message={`Supprimer « ${fiche.entreprise} — ${fiche.poste} » et tout son suivi ? C'est définitif.`}
            onConfirmer={async () => {
              const resultat = await supprimerCandidature(fiche.id);
              if (resultat.ok) router.replace("/");
              return resultat;
            }}
          />
        </span>
      </div>
      {erreur && (
        <p className="alerte" role="alert">
          {erreur}
        </p>
      )}
    </header>
  );
}

export function FicheCandidature({ fiche }: { fiche: Fiche }) {
  const id = fiche.id;
  return (
    <article className="mx-auto max-w-3xl space-y-4 p-4 lg:p-6">
      <Link href="/" className="btn btn-secondaire lg:hidden">
        ← Liste
      </Link>
      <EnTete fiche={fiche} />
      <Section titre="Infos">
        <div className="grid gap-3 sm:grid-cols-2">
          <ChampAuto id={id} champ="lienOffre" libelle="Lien de l'offre" initiale={fiche.lienOffre} />
          <ChampAuto id={id} champ="localisation" libelle="Lieu" initiale={fiche.localisation} />
          <ChampAuto id={id} champ="teletravail" libelle="Télétravail" initiale={fiche.teletravail} type="select" options={LIBELLES_TELETRAVAIL} />
          <ChampAuto id={id} champ="typeContrat" libelle="Contrat" initiale={fiche.typeContrat} type="select" options={LIBELLES_CONTRAT} />
          <ChampAuto id={id} champ="salaireMin" libelle="Salaire annuel minimum (€)" initiale={fiche.salaireMin} type="number" />
          <ChampAuto id={id} champ="salaireMax" libelle="Salaire annuel maximum (€)" initiale={fiche.salaireMax} type="number" />
          <ChampAuto id={id} champ="dateCandidature" libelle="Date de candidature" initiale={fiche.dateCandidature} type="date" />
          <ChampAuto id={id} champ="dateLimite" libelle="Date limite" initiale={fiche.dateLimite} type="date" />
        </div>
        <div className="mt-3">
          <ChampAuto id={id} champ="notes" libelle="Notes" initiale={fiche.notes} type="textarea" lignes={4} />
        </div>
      </Section>
      <Section titre="Offre">
        <ChampAuto id={id} champ="texteOffre" libelle="Texte de l'offre" initiale={fiche.texteOffre} type="textarea" lignes={14} className="leading-relaxed" sansLibelle />
      </Section>
      <Suivi fiche={fiche} />
      <Contacts fiche={fiche} />
      <Documents fiche={fiche} />
    </article>
  );
}
