"use client";

import { useEffect, useState } from "react";
import {
  ajouterContact,
  ajouterEntretien,
  ajouterRelance,
  modifierContact,
  modifierEntretien,
  modifierRelance,
  supprimerContact,
  supprimerEntretien,
  supprimerRelance,
} from "@/actions/suivi";
import { ajouterDocument, supprimerDocument } from "@/actions/documents";
import type { ActionResult } from "@/lib/action-result";
import type { ContactInput, EntretienInput, RelanceInput } from "@/lib/validations";
import { LIBELLES_DOCUMENT, LIBELLES_ENTRETIEN } from "@/domain/libelles";
import { formatInstant, formatJour, jourDe } from "@/domain/dates";
import type { Fiche } from "@/server/queries";
import { Champ, Confirmation, Dialogue, Options, Section, sansEchec } from "./ui";

type ChampForm = {
  nom: string;
  libelle: string;
  type?: "text" | "date" | "datetime-local" | "textarea" | "select" | "email" | "tel" | "file";
  options?: Record<string, string>;
  requis?: boolean;
  defaut?: string;
};

function BoutonFormulaire({
  libelle,
  titre,
  champs,
  envoyer,
  className = "btn btn-secondaire",
}: {
  libelle: string;
  titre: string;
  champs: ChampForm[];
  envoyer: (donnees: FormData) => Promise<ActionResult<unknown>>;
  className?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    const resultat = await sansEchec(envoyer(new FormData(e.currentTarget)));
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
      <Dialogue ouvert={ouvert} titre={titre} onFermer={() => setOuvert(false)}>
        <form onSubmit={soumettre} className="space-y-3">
          {champs.map((c) => {
            const commun = { name: c.nom, required: c.requis, className: "champ", defaultValue: c.defaut };
            return (
              <Champ key={c.nom} libelle={c.requis ? `${c.libelle} *` : c.libelle}>
                {c.type === "textarea" ? (
                  <textarea {...commun} rows={4} />
                ) : c.type === "select" ? (
                  <select {...commun}>
                    <Options libelles={c.options ?? {}} />
                  </select>
                ) : c.type === "file" ? (
                  <input name={c.nom} required={c.requis} className="champ" type="file" accept=".pdf,.docx" />
                ) : (
                  <input {...commun} type={c.type ?? "text"} />
                )}
              </Champ>
            );
          })}
          {erreur && (
            <p className="alerte" role="alert">
              {erreur}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondaire" onClick={() => setOuvert(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-principal" disabled={enCours}>
              {enCours ? "Envoi…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </Dialogue>
    </>
  );
}

const texte = (f: FormData, nom: string) => String(f.get(nom) ?? "");

const champsRelance = (r?: Fiche["relances"][number]): ChampForm[] => [
  { nom: "date", libelle: "Date", type: "date", requis: true, defaut: r?.date ?? jourDe(new Date()) },
  { nom: "note", libelle: "Note", type: "textarea", defaut: r?.note ?? "" },
];

const lireRelance = (f: FormData): RelanceInput => ({ date: texte(f, "date"), note: texte(f, "note") });

/** Valeur d'un champ datetime-local, dans le fuseau du navigateur. */
function versSaisieLocale(iso: string) {
  const d = new Date(iso);
  const n = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}T${n(d.getHours())}:${n(d.getMinutes())}`;
}

const champsEntretien = (e?: Fiche["entretiens"][number]): ChampForm[] => [
  { nom: "dateHeure", libelle: "Date et heure", type: "datetime-local", requis: true, defaut: e && versSaisieLocale(e.dateHeure) },
  { nom: "type", libelle: "Format", type: "select", options: LIBELLES_ENTRETIEN, requis: true, defaut: e?.type ?? "VISIO" },
  { nom: "compteRendu", libelle: "Compte rendu", type: "textarea", defaut: e?.compteRendu ?? "" },
  { nom: "prochaineEtape", libelle: "Prochaine étape", defaut: e?.prochaineEtape ?? "" },
];

const lireEntretien = (f: FormData): EntretienInput => ({
  dateHeure: new Date(texte(f, "dateHeure")).toISOString(),
  type: texte(f, "type") as EntretienInput["type"],
  compteRendu: texte(f, "compteRendu"),
  prochaineEtape: texte(f, "prochaineEtape"),
});

const champsContact = (c?: Fiche["contacts"][number]): ChampForm[] => [
  { nom: "nom", libelle: "Nom", requis: true, defaut: c?.nom },
  { nom: "role", libelle: "Rôle", defaut: c?.role ?? "" },
  { nom: "email", libelle: "Email", type: "email", defaut: c?.email ?? "" },
  { nom: "telephone", libelle: "Téléphone", type: "tel", defaut: c?.telephone ?? "" },
];

const lireContact = (f: FormData): ContactInput => ({
  nom: texte(f, "nom"),
  role: texte(f, "role"),
  email: texte(f, "email"),
  telephone: texte(f, "telephone"),
});

function Element({ children, actions }: { children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-fond px-3 py-2 text-sm">
      <div className="min-w-0 flex-1 break-words">{children}</div>
      <div className="flex gap-1">{actions}</div>
    </li>
  );
}

const Vide = ({ children }: { children: string }) => <p className="text-sm text-slate-600">{children}</p>;

/** Rendu après montage : le serveur ne connaît pas le fuseau du navigateur. */
function Instant({ iso }: { iso: string }) {
  const [texte, setTexte] = useState("");
  useEffect(() => setTexte(formatInstant(iso)), [iso]);
  return <time dateTime={iso}>{texte}</time>;
}

export function Suivi({ fiche }: { fiche: Fiche }) {
  const frise = [
    ...fiche.relances.map((r) => ({ quand: r.date, relance: r, entretien: null })),
    ...fiche.entretiens.map((e) => ({ quand: e.dateHeure, relance: null, entretien: e })),
  ].sort((a, b) => b.quand.localeCompare(a.quand));

  return (
    <Section
      titre="Suivi"
      action={
        <span className="flex gap-2">
          <BoutonFormulaire libelle="+ Relance" titre="Nouvelle relance" champs={champsRelance()} envoyer={(f) => ajouterRelance(fiche.id, lireRelance(f))} />
          <BoutonFormulaire libelle="+ Entretien" titre="Nouvel entretien" champs={champsEntretien()} envoyer={(f) => ajouterEntretien(fiche.id, lireEntretien(f))} />
        </span>
      }
    >
      {frise.length === 0 && <Vide>Aucune relance ni entretien.</Vide>}
      <ul className="space-y-2">
        {frise.map(({ relance: r, entretien: e }) =>
          r ? (
            <Element
              key={r.id}
              actions={
                <>
                  <BoutonFormulaire libelle="Modifier" className="btn btn-discret" titre="Modifier la relance" champs={champsRelance(r)} envoyer={(f) => modifierRelance(r.id, lireRelance(f))} />
                  <Confirmation libelle="Supprimer" message="Supprimer cette relance ?" onConfirmer={() => supprimerRelance(r.id)} />
                </>
              }
            >
              <strong className="text-blue-900">Relance</strong> · {formatJour(r.date)}
              {r.note && <p className="whitespace-pre-wrap text-slate-700">{r.note}</p>}
            </Element>
          ) : (
            e && (
              <Element
                key={e.id}
                actions={
                  <>
                    <BoutonFormulaire libelle="Modifier" className="btn btn-discret" titre="Modifier l'entretien" champs={champsEntretien(e)} envoyer={(f) => modifierEntretien(e.id, lireEntretien(f))} />
                    <Confirmation libelle="Supprimer" message="Supprimer cet entretien ?" onConfirmer={() => supprimerEntretien(e.id)} />
                  </>
                }
              >
                <strong className="text-violet-900">Entretien · {LIBELLES_ENTRETIEN[e.type]}</strong> · <Instant iso={e.dateHeure} />
                {new Date(e.dateHeure) > new Date() && (
                  <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-900">À venir</span>
                )}
                {e.compteRendu && <p className="whitespace-pre-wrap text-slate-700">{e.compteRendu}</p>}
                {e.prochaineEtape && <p className="text-slate-700">Ensuite : {e.prochaineEtape}</p>}
              </Element>
            )
          )
        )}
      </ul>
    </Section>
  );
}

export function Contacts({ fiche }: { fiche: Fiche }) {
  return (
    <Section
      titre="Contacts"
      action={<BoutonFormulaire libelle="+ Contact" titre="Nouveau contact" champs={champsContact()} envoyer={(f) => ajouterContact(fiche.id, lireContact(f))} />}
    >
      {fiche.contacts.length === 0 && <Vide>Aucun contact.</Vide>}
      <ul className="space-y-2">
        {fiche.contacts.map((c) => (
          <Element
            key={c.id}
            actions={
              <>
                <BoutonFormulaire libelle="Modifier" className="btn btn-discret" titre="Modifier le contact" champs={champsContact(c)} envoyer={(f) => modifierContact(c.id, lireContact(f))} />
                <Confirmation libelle="Supprimer" message={`Supprimer le contact « ${c.nom} » ?`} onConfirmer={() => supprimerContact(c.id)} />
              </>
            }
          >
            <strong>{c.nom}</strong>
            {c.role && ` · ${c.role}`}
            <p className="flex flex-wrap gap-x-3">
              {c.email && (
                <a className="text-accent underline" href={`mailto:${c.email}`}>
                  {c.email}
                </a>
              )}
              {c.telephone && (
                <a className="text-accent underline" href={`tel:${c.telephone}`}>
                  {c.telephone}
                </a>
              )}
            </p>
          </Element>
        ))}
      </ul>
    </Section>
  );
}

export function Documents({ fiche }: { fiche: Fiche }) {
  async function envoyer(f: FormData): Promise<ActionResult<null>> {
    const fichier = f.get("file");
    if (fichier instanceof File && fichier.size > 10 * 1024 * 1024) {
      return { ok: false, message: "Le fichier dépasse la taille maximale de 10 Mo." };
    }
    return ajouterDocument(fiche.id, f);
  }

  return (
    <Section
      titre="Documents"
      action={
        <BoutonFormulaire
          libelle="+ Document"
          titre="Ajouter un document"
          champs={[
            { nom: "type", libelle: "Catégorie", type: "select", options: LIBELLES_DOCUMENT, requis: true },
            { nom: "file", libelle: "Fichier PDF ou DOCX (10 Mo au plus)", type: "file", requis: true },
          ]}
          envoyer={envoyer}
        />
      }
    >
      {fiche.documents.length === 0 && <Vide>Aucun document.</Vide>}
      <ul className="space-y-2">
        {fiche.documents.map((d) => (
          <Element key={d.id} actions={<Confirmation libelle="Supprimer" message={`Supprimer « ${d.nomFichier} » ?`} onConfirmer={() => supprimerDocument(d.id)} />}>
            <a className="font-semibold text-accent underline" href={`/api/attachments/${d.id}`}>
              {d.nomFichier}
            </a>
            <span className="text-slate-600"> · {LIBELLES_DOCUMENT[d.type]}</span>
          </Element>
        ))}
      </ul>
    </Section>
  );
}
