"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { creerCandidature } from "@/actions/applications";
import { LIBELLES_MOTIF, LIBELLES_STATUT } from "@/domain/libelles";
import type { Motif, Statut } from "@/domain/statuts";
import { Champ, Dialogue, Options, sansEchec } from "./ui";

const VIDE = {
  lienOffre: "",
  texteOffre: "",
  entreprise: "",
  poste: "",
  statut: "A_POSTULER" as Statut,
  motifCloture: "REFUS" as Motif,
};

function saisieEnCours(cible: EventTarget | null) {
  return cible instanceof HTMLElement && (cible.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName));
}

export function AjoutRapide() {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [abandon, setAbandon] = useState(false);
  const [saisie, setSaisie] = useState(VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const changer = (patch: Partial<typeof VIDE>) => setSaisie((s) => ({ ...s, ...patch }));
  const remplie = Boolean(saisie.lienOffre || saisie.texteOffre || saisie.entreprise || saisie.poste);

  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (saisieEnCours(e.target) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      setOuvert(true);
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  function vider() {
    setOuvert(false);
    setAbandon(false);
    setSaisie(VIDE);
    setErreur(null);
  }

  const fermer = () => (remplie ? setAbandon(true) : vider());

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    const resultat = await sansEchec(
      creerCandidature({ ...saisie, motifCloture: saisie.statut === "CLOSE" ? saisie.motifCloture : null })
    );
    setEnCours(false);
    if (!resultat.ok) {
      setErreur(resultat.message);
      return;
    }
    vider();
    router.push(`/candidatures/${resultat.data.id}`);
  }

  return (
    <>
      <button type="button" className="btn btn-principal" onClick={() => setOuvert(true)}>
        + Ajouter
        <kbd className="hidden rounded bg-white/20 px-1.5 text-xs lg:inline">N</kbd>
      </button>
      <Dialogue ouvert={ouvert} titre="Nouvelle candidature" onFermer={fermer}>
        <form onSubmit={creer} className="space-y-3">
          <Champ libelle="Lien de l'offre">
            <input className="champ" inputMode="url" value={saisie.lienOffre} onChange={(e) => changer({ lienOffre: e.target.value })} />
          </Champ>
          <Champ libelle="Texte de l'offre">
            <textarea
              className="champ"
              rows={7}
              placeholder="Colle ici l'annonce : elle restera même si le lien disparaît."
              value={saisie.texteOffre}
              onChange={(e) => changer({ texteOffre: e.target.value })}
            />
          </Champ>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ libelle="Entreprise *">
              <input className="champ" required value={saisie.entreprise} onChange={(e) => changer({ entreprise: e.target.value })} />
            </Champ>
            <Champ libelle="Poste *">
              <input className="champ" required value={saisie.poste} onChange={(e) => changer({ poste: e.target.value })} />
            </Champ>
            <Champ libelle="Statut">
              <select className="champ" value={saisie.statut} onChange={(e) => changer({ statut: e.target.value as Statut })}>
                <Options libelles={LIBELLES_STATUT} />
              </select>
            </Champ>
            {saisie.statut === "CLOSE" && (
              <Champ libelle="Motif">
                <select className="champ" value={saisie.motifCloture} onChange={(e) => changer({ motifCloture: e.target.value as Motif })}>
                  <Options libelles={LIBELLES_MOTIF} />
                </select>
              </Champ>
            )}
          </div>
          {erreur && (
            <p className="alerte" role="alert">
              {erreur}
            </p>
          )}
          {abandon ? (
            <div className="alerte flex flex-wrap items-center justify-between gap-2" role="alert">
              Abandonner la saisie ?
              <span className="flex gap-2">
                <button type="button" className="btn btn-secondaire" onClick={() => setAbandon(false)}>
                  Continuer
                </button>
                <button type="button" className="btn btn-danger" onClick={vider}>
                  Abandonner
                </button>
              </span>
            </div>
          ) : (
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn btn-secondaire" onClick={fermer}>
                Annuler
              </button>
              <button type="submit" className="btn btn-principal" disabled={enCours}>
                Créer
              </button>
            </div>
          )}
        </form>
      </Dialogue>
    </>
  );
}
