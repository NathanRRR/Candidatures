# Plan d'implémentation : refonte du suivi de candidatures

**Spec** : `../specs/2026-12-04-refonte-suivi-candidatures-design.md`

**But** : remplacer les écrans, le modèle et la logique par un suivi manuel
en « liste + volet », sur le socle existant.

**Pile** : Next.js 15 (App Router), React 19, Prisma 5, MariaDB 11,
NextAuth 4, Zod 4, Vitest 2, Tailwind CSS 4 (seul ajout).

## Contraintes globales

- Tout le travail se fait sur la branche `refonte`. **Aucun push sur
  `main`** sans accord explicite (tâche 11) : un push sur `main` déploie.
- Messages de commit sans ligne `Co-Authored-By` (voir `CLAUDE.md`).
- Interface en français, aucun code technique (`A_POSTULER`…) affiché.
- Toute lecture et écriture serveur commence par `requireSession()`.
- Dates « jour » : chaîne `AAAA-MM-JJ`, colonne `@db.Date`. « Aujourd'hui »
  se calcule en `Europe/Paris`.
- Dates avec heure (entretiens) : converties en ISO **dans le navigateur**
  avant envoi, affichées en `Europe/Paris`.
- Chaque tâche finit avec `typecheck` et tests au vert, puis un commit.
- Commandes lancées dans le conteneur : `docker compose exec app …`.

## Défauts de l'existant à corriger au passage

| Défaut | Tâche |
|---|---|
| `next.config.js` vide : les Server Actions plafonnent par défaut à 1 Mo, la limite annoncée de 10 Mo est inatteignable | 5 |
| `lienOffre` en `VARCHAR(191)` : un long lien est refusé | 3 |
| Le schéma accepte des URL hors `http(s)` | 3 |
| Les lectures (`listApplications`, `getApplication`) ne vérifient pas la session | 3 |
| Supprimer une candidature laisse ses fichiers sur le disque | 5 |
| La règle de relance ignore les entretiens | 1 |

## Arborescence cible

```
src/
  domain/        dates.ts, statuts.ts, relance.ts, liste.ts, libelles.ts   (pur, testé)
  lib/           auth, sso, loginThrottle, prisma (conservés), validations,
                 action-result, errors, enregistrement.ts
  server/        queries.ts, uploads.ts
  actions/       applications, relances, entretiens, contacts, documents
  app/
    layout.tsx, globals.css, login/
    (suivi)/layout.tsx                  liste, persistante
    (suivi)/page.tsx                    volet vide
    (suivi)/candidatures/[id]/page.tsx  volet rempli
    api/attachments/[id]/route.ts       conservée, branchée sur Document
  components/    ui/, liste/, fiche/
```

---

## Tâche 0 : branche et état de référence

- [ ] `git switch -c refonte`
- [ ] Commit de la spec et de ce plan : `docs: spec et plan de la refonte`
- [ ] Créer `.env` et `.env.test` depuis les exemples s'ils manquent (ne
      pas écraser).
- [ ] `docker compose up --build -d -V`, puis
      `docker compose exec app npm run prisma:migrate:deploy`
- [ ] Si la base locale contient des données, l'exporter hors du dépôt
      avant de continuer.
- [ ] `docker compose exec app npm run typecheck` et
      `docker compose exec app npm test` : noter le résultat de départ.

## Tâche 1 : règles métier (TDD)

**Créer** `src/domain/{dates,statuts,relance}.ts` et
`tests/unit/{dates,statuts,relance}.test.ts`.

- [ ] Écrire les tests, les voir échouer :
  - `jourDe(new Date("2026-12-04T23:30:00Z"))` vaut `"2026-12-05"` (Paris).
  - `changerStatut` : `CLOSE` sans motif lève `RegleMetierError` ; sortir
    de `CLOSE` efface le motif ; passer à `POSTULE` sans date met
    aujourd'hui ; une date existante est conservée.
  - `estARelancer` : faux à 9 jours, vrai à 10 ; faux hors `POSTULE` et
    `ENTRETIENS` ; faux avec un entretien à venir ; un entretien passé
    récent repousse la relance ; faux sans aucun contact ; une relance
    datée dans le futur est ignorée.
  - `echeance` : seulement pour `A_POSTULER` ; `"depassee"` avant
    aujourd'hui, `"proche"` de 0 à 7 jours, sinon `null`.
- [ ] Implémenter :

```ts
// src/domain/dates.ts
export const FUSEAU = "Europe/Paris";
export type Jour = string; // AAAA-MM-JJ

export function jourDe(instant: Date): Jour {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
}

export function ecartJours(de: Jour, a: Jour): number {
  return Math.round((Date.parse(a) - Date.parse(de)) / 86_400_000);
}
```

```ts
// src/domain/statuts.ts
import type { Jour } from "./dates";
import { RegleMetierError } from "@/lib/errors";

export const STATUTS = ["A_POSTULER", "POSTULE", "ENTRETIENS", "OFFRE", "CLOSE"] as const;
export type Statut = (typeof STATUTS)[number];
export const MOTIFS = ["REFUS", "ABANDON", "SANS_REPONSE"] as const;
export type Motif = (typeof MOTIFS)[number];

export function changerStatut(
  avant: { dateCandidature: Jour | null },
  statut: Statut,
  motif: Motif | null,
  aujourdhui: Jour,
) {
  if (statut === "CLOSE" && !motif) {
    throw new RegleMetierError("Choisis un motif pour clore la candidature.");
  }
  return {
    statut,
    motifCloture: statut === "CLOSE" ? motif : null,
    dateCandidature:
      statut === "POSTULE" ? (avant.dateCandidature ?? aujourdhui) : avant.dateCandidature,
  };
}
```

```ts
// src/domain/relance.ts
import { ecartJours, jourDe, type Jour } from "./dates";
import type { Statut } from "./statuts";

export const SEUIL_RELANCE_JOURS = 10;
export const SEUIL_ECHEANCE_JOURS = 7;

export function estARelancer(
  c: {
    statut: Statut;
    dateCandidature: Jour | null;
    relances: { date: Jour }[];
    entretiens: { dateHeure: Date }[];
  },
  maintenant: Date,
): boolean {
  if (c.statut !== "POSTULE" && c.statut !== "ENTRETIENS") return false;
  if (c.entretiens.some((e) => e.dateHeure > maintenant)) return false;

  const aujourdhui = jourDe(maintenant);
  const contacts = [
    c.dateCandidature,
    ...c.relances.map((r) => r.date),
    ...c.entretiens.map((e) => jourDe(e.dateHeure)),
  ].filter((j): j is Jour => j !== null && j <= aujourdhui);
  if (contacts.length === 0) return false;

  const dernier = contacts.reduce((a, b) => (a > b ? a : b));
  return ecartJours(dernier, aujourdhui) >= SEUIL_RELANCE_JOURS;
}

export function echeance(statut: Statut, dateLimite: Jour | null, aujourdhui: Jour) {
  if (statut !== "A_POSTULER" || !dateLimite) return null;
  const reste = ecartJours(aujourdhui, dateLimite);
  if (reste < 0) return "depassee" as const;
  return reste <= SEUIL_ECHEANCE_JOURS ? ("proche" as const) : null;
}
```

- [ ] Ajouter `export class RegleMetierError extends Error {}` à
      `src/lib/errors.ts` et le traiter dans `runAction` comme les autres
      erreurs attendues.
- [ ] Commit : `feat: règles métier de la refonte`

## Tâche 2 : recherche, filtres et tri (TDD)

**Créer** `src/domain/liste.ts`, `tests/unit/liste.test.ts`.

```ts
export interface LigneListe {
  id: string; entreprise: string; poste: string;
  statut: Statut; motifCloture: Motif | null;
  localisation: string | null;
  dateCandidature: Jour | null; dateLimite: Jour | null;
  modifieLe: string;                    // ISO
  aRelancer: boolean;
  echeance: "depassee" | "proche" | null;
  recherche: string;                    // normalisé : entreprise, poste, lieu, texte de l'offre
}
export type Tri = "activite" | "candidature" | "limite" | "entreprise";
export interface Filtres { texte: string; statut: Statut | "TOUS"; aRelancer: boolean; tri: Tri }

export function normaliser(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
export function filtrerEtTrier(lignes: LigneListe[], f: Filtres): LigneListe[];
export function compterParStatut(lignes: LigneListe[]): Record<Statut, number>;
```

- [ ] Tests : recherche insensible aux accents et à la casse, y compris
      dans le texte de l'offre ; plusieurs mots = tous présents ; filtres
      statut et « à relancer » cumulables ; `activite` et `candidature` du
      plus récent au plus ancien, `limite` de la plus proche à la plus
      lointaine, `entreprise` de A à Z ; dates absentes en dernier ; le
      tableau d'entrée n'est pas modifié ; compteurs à zéro présents.
- [ ] Implémenter, tests au vert.
- [ ] Commit : `feat: recherche, filtres et tri des candidatures`

## Tâche 3 : nouveau modèle, migration, candidatures

**Modifier** `prisma/schema.prisma`, `src/lib/validations.ts`,
`src/actions/applications.ts`. **Créer** `src/server/queries.ts`, la
migration. **Supprimer** les anciens écrans et composants (`dashboard/`,
`applications/`, `components/*.tsx`), les actions `relances`, `entretiens`,
`contacts`, `attachments` (réécrites aux tâches 4 et 5) avec leurs tests,
la route de téléchargement (recréée à la tâche 5), `lib/reminders.ts`,
`lib/stats.ts` et leurs tests. `app/page.tsx` devient une page provisoire.

- [ ] Schéma (`User` inchangé) :

```prisma
enum Statut {
  A_POSTULER
  POSTULE
  ENTRETIENS
  OFFRE
  CLOSE
}

enum MotifCloture {
  REFUS
  ABANDON
  SANS_REPONSE
}

enum Teletravail {
  OUI
  NON
  HYBRIDE
}

enum TypeContrat {
  CDI
  CDD
  FREELANCE
  STAGE
  ALTERNANCE
}

enum TypeEntretien {
  TELEPHONE
  VISIO
  PRESENTIEL
}

enum TypeDocument {
  CV
  LETTRE_MOTIVATION
  AUTRE
}

model Application {
  id              String        @id @default(uuid())
  entreprise      String
  poste           String
  statut          Statut        @default(A_POSTULER)
  motifCloture    MotifCloture?
  lienOffre       String?       @db.VarChar(2048)
  texteOffre      String?       @db.MediumText
  localisation    String?
  teletravail     Teletravail?
  typeContrat     TypeContrat?
  salaireMin      Int?
  salaireMax      Int?
  dateCandidature DateTime?     @db.Date
  dateLimite      DateTime?     @db.Date
  notes           String?       @db.Text
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  relances   Relance[]
  entretiens Entretien[]
  contacts   Contact[]
  documents  Document[]
}

model Relance {
  id            String      @id @default(uuid())
  applicationId String
  application   Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  date          DateTime    @db.Date
  note          String?     @db.Text
  createdAt     DateTime    @default(now())
}

model Entretien {
  id             String        @id @default(uuid())
  applicationId  String
  application    Application   @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  dateHeure      DateTime
  type           TypeEntretien
  compteRendu    String?       @db.Text
  prochaineEtape String?
  createdAt      DateTime      @default(now())
}

model Contact {
  id            String      @id @default(uuid())
  applicationId String
  application   Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  nom           String
  role          String?
  email         String?
  telephone     String?
  createdAt     DateTime    @default(now())
}

model Document {
  id            String       @id @default(uuid())
  applicationId String
  application   Application  @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  nomFichier    String
  type          TypeDocument
  cheminFichier String
  createdAt     DateTime     @default(now())
}
```

- [ ] Migration `prisma/migrations/<horodatage>_refonte/migration.sql`.
      Les anciennes migrations **restent** : en production elles sont déjà
      enregistrées, les remplacer ferait échouer le démarrage.
  - Début du fichier :
    `DROP TABLE IF EXISTS PieceJointe, Entretien, Relance, Contact, Application;`
  - Suite : la sortie de
    `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`,
    sans la table `User` ni son index.
- [ ] Vérifier sur la base locale : `prisma:migrate:deploy`, puis
      `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`
      sort en 0.
- [ ] Vérifier sur une base vide `candidatures_verif` (créée avec le compte
      root du conteneur `db`) que toutes les migrations s'enchaînent.
- [ ] `prisma:generate`, puis
      `test:db:push -- --accept-data-loss`.
- [ ] Validations :
  - `creationSchema` : `entreprise` et `poste` requis (1 à 191, espaces
    retirés) ; `statut` (défaut `A_POSTULER`), `motifCloture`,
    `lienOffre`, `texteOffre` optionnels.
  - `modificationSchema` : tous les champs sauf `statut` et
    `motifCloture`, chacun optionnel ; chaîne vide → `null`.
  - `lienOffre` : `z.url({ protocol: /^https?$/ })`, 2048 maximum ;
    `https://` ajouté si aucun protocole n'est saisi.
  - `texteOffre` 200 000 caractères, `notes` 15 000.
- [ ] Actions (`ActionResult`, `revalidatePath("/", "layout")`) :

```ts
creerCandidature(input): Promise<ActionResult<{ id: string }>>
modifierCandidature(id: string, patch): Promise<ActionResult<null>>
changerStatutCandidature(id: string, statut: Statut, motif: Motif | null): Promise<ActionResult<null>>
supprimerCandidature(id: string): Promise<ActionResult<null>>
```

  `creerCandidature` et `changerStatutCandidature` passent par
  `changerStatut`. `modifierCandidature` refuse `salaireMin > salaireMax`
  après fusion avec les valeurs enregistrées.
- [ ] Lectures dans `src/server/queries.ts` (sans `"use server"`) :
      `listerCandidatures(): Promise<LigneListe[]>` et
      `lireCandidature(id): Promise<Fiche | null>`. Chacune commence par
      `requireSession()`. `Fiche` ne contient que des chaînes, nombres,
      booléens, tableaux et `null` (jours en `AAAA-MM-JJ`, instants en ISO).
- [ ] `runAction` : l'erreur Prisma `P2025` devient « Élément
      introuvable. ».
- [ ] Tests d'intégration : création minimale ; création en `POSTULE` datée
      du jour ; modification d'un seul champ ; lien `javascript:` refusé ;
      lien de 500 caractères accepté ; salaires incohérents refusés ;
      clôture avec et sans motif ; suppression ; action et lecture refusées
      sans session.
- [ ] Adapter `schema.test.ts`.
- [ ] Commit : `feat: nouveau modèle de données et actions candidatures`

## Tâche 4 : relances, entretiens, contacts

**Créer** `src/actions/{relances,entretiens,contacts}.ts` et
`tests/integration/subresources.actions.test.ts`.

```ts
ajouterRelance(applicationId, input)     modifierRelance(id, input)     supprimerRelance(id)
ajouterEntretien(applicationId, input)   modifierEntretien(id, input)   supprimerEntretien(id)
ajouterContact(applicationId, input)     modifierContact(id, input)     supprimerContact(id)
```

- [ ] Tests d'abord : les trois opérations par type ; élément inconnu →
      message ; refus sans session ; chaque opération fait avancer
      `updatedAt` de la candidature (tri « dernière activité »).
- [ ] Implémenter, avec une fonction partagée `toucher(applicationId)`.
- [ ] Commit : `feat: gestion complète du suivi et des contacts`

## Tâche 5 : documents

**Créer** `src/server/uploads.ts`, `src/actions/documents.ts` et la route
de téléchargement. **Modifier** `next.config.js`.

```js
// next.config.js
const nextConfig = {
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
};
module.exports = nextConfig;
```

```ts
ajouterDocument(applicationId: string, formData: FormData): Promise<ActionResult<null>>
supprimerDocument(id: string): Promise<ActionResult<null>>
```

- [ ] Tests : PDF et DOCX acceptés ; extension ou type refusé ; plus de
      10 Mo refusé ; catégorie inconnue refusée ; suppression retire la
      ligne et le fichier ; `supprimerCandidature` retire le dossier.
- [ ] Implémenter. Un fichier déjà absent ne fait pas échouer la
      suppression.
- [ ] Commit : `feat: documents, suppression et limite à 10 Mo`

## Tâche 6 : style et composants de base

- [ ] `npm i -D tailwindcss @tailwindcss/postcss`, créer
      `postcss.config.mjs`, puis `docker compose up --build -d -V`.
- [ ] `globals.css` : `@import "tailwindcss";` et un `@theme` « aéré et
      coloré » (thème clair, coins arrondis, une couleur par statut :
      ardoise, bleu, violet, vert, gris).
- [ ] `src/domain/libelles.ts` : libellés français de toutes les
      énumérations.
- [ ] `components/ui/` : `Bouton`, `Champ`, `PastilleStatut`,
      `Dialogue` (élément `<dialog>`), `Confirmation`.
- [ ] Contrastes AA, focus clavier visible, chaque champ avec son libellé.
- [ ] Restyler la page de connexion, sans changer sa logique.
- [ ] `typecheck`, `npm run build`, contrôle visuel de `/login`.
- [ ] Commit : `feat: nouveau style et composants de base`

## Tâche 7 : écran principal et liste

- [ ] `(suivi)/layout.tsx` charge `listerCandidatures()` et pose les deux
      colonnes. `(suivi)/page.tsx` invite à choisir ou ajouter une
      candidature ; `app/page.tsx` provisoire est supprimé.
- [ ] `components/liste/` : `BarreListe` (recherche, filtres avec
      compteurs, « à relancer », tri), `CarteCandidature`,
      `ListeCandidatures` (client, utilise `filtrerEtTrier`).
- [ ] La carte active est mise en évidence ; recherche et filtres
      survivent au changement de fiche.
- [ ] États vides distincts : aucune candidature ; aucun résultat (avec
      « effacer les filtres »).
- [ ] Contrôle dans le navigateur à 1440 px.
- [ ] Commit : `feat: liste des candidatures`

## Tâche 8 : ajout rapide

- [ ] `components/liste/AjoutRapide.tsx` : dialogue avec lien, texte,
      entreprise, poste, statut (motif si `Close`).
- [ ] Touche `N` : ignorée dans un champ de saisie, avec une touche
      modificatrice ou si un dialogue est ouvert.
- [ ] Après création : dialogue fermé, fiche ouverte.
- [ ] En cas d'erreur, la saisie est conservée. Fermer un dialogue rempli
      demande confirmation (un texte d'offre collé ne se perd pas).
- [ ] Contrôle dans le navigateur.
- [ ] Commit : `feat: ajout rapide d'une candidature`

## Tâche 9 : fiche et enregistrement automatique

- [ ] TDD de `src/lib/enregistrement.ts` (minuteries simulées) : un seul
      envoi après la pause ; `vider()` envoie tout de suite ; rien si la
      valeur n'a pas changé ; envois dans l'ordre ; erreur signalée et
      nouvel essai possible.

```ts
export type EtatEnregistrement = "repos" | "en_cours" | "enregistre" | "erreur";
type Retour = { ok: true } | { ok: false; message: string };

export function creerFileEnregistrement<T>(o: {
  initiale: T;
  enregistrer: (valeur: T) => Promise<Retour>;
  surEtat: (etat: EtatEnregistrement, message?: string) => void;
  delai?: number;
}) {
  let courante = o.initiale;
  let sauvee = o.initiale;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let chaine: Promise<void> = Promise.resolve();

  function vider() {
    clearTimeout(minuteur);
    chaine = chaine.then(async () => {
      if (Object.is(courante, sauvee)) return;
      const valeur = courante;
      o.surEtat("en_cours");
      try {
        const retour = await o.enregistrer(valeur);
        if (retour.ok) {
          sauvee = valeur;
          o.surEtat("enregistre");
        } else {
          o.surEtat("erreur", retour.message);
        }
      } catch {
        o.surEtat("erreur", "Une erreur inattendue est survenue.");
      }
    });
    return chaine;
  }

  return {
    saisir(valeur: T) {
      courante = valeur;
      clearTimeout(minuteur);
      minuteur = setTimeout(vider, o.delai ?? 800);
    },
    vider,
  };
}
```

- [ ] Hook client `useEnregistrementAuto` autour de cette file : envoi à la
      sortie du champ et au démontage.
- [ ] `candidatures/[id]/page.tsx` : `lireCandidature`, `notFound()`,
      `<Fiche key={id} />` pour repartir d'un état neuf.
- [ ] `components/fiche/` : `EnTete` (entreprise, poste, statut et motif,
      ouvrir le lien, supprimer avec confirmation), `Infos` (dont le lien,
      modifiable), `Offre`.
- [ ] Après suppression, retour à `/`.
- [ ] Contrôle dans le navigateur : modifier chaque champ, recharger,
      vérifier ; saisir puis changer aussitôt de fiche, rien n'est perdu.
- [ ] Commit : `feat: fiche modifiable avec enregistrement automatique`

## Tâche 10 : suivi, contacts, documents

- [ ] `components/fiche/Suivi.tsx` : relances et entretiens sur une frise,
      du plus récent au plus ancien, entretiens à venir signalés.
- [ ] Entretien : champ `datetime-local`, converti par
      `new Date(valeur).toISOString()` dans le navigateur.
- [ ] `Contacts.tsx`, `Documents.tsx` : ajouter, modifier, supprimer avec
      confirmation (document : ajouter, télécharger, supprimer).
- [ ] Contrôle dans le navigateur : chaque opération ; heure d'entretien
      identique après rechargement ; PDF de 9 Mo accepté, 11 Mo refusé
      avec un message lisible.
- [ ] Commit : `feat: suivi, contacts et documents dans la fiche`

## Tâche 11 : mobile, finitions, mise en production

- [ ] Sous 1024 px : la liste seule, ou la fiche seule avec un lien retour.
      Contrôle à 390 px : consulter et changer un statut.
- [ ] Parcours complet au clavier.
- [ ] README à jour (démarrage, migrations, tests, production ; la section
      qui dit le setup « uniquement destiné au développement » est périmée).
- [ ] `typecheck`, `npm test`, `npm run build`, image `Dockerfile.prod`
      construite et démarrée sur une base vide.
- [ ] Relecture du diff complet, puis commit.

**Arrêt obligatoire : accord explicite avant la suite.** La fusion efface
les candidatures de production.

- [ ] Sur le VPS, dans le dossier de l'app, sauvegarder **hors du dépôt** :

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c \
  'exec mariadb-dump -uroot -p"$MARIADB_ROOT_PASSWORD" --single-transaction "$MARIADB_DATABASE"' \
  > ~/sauvegarde-candidatures-$(date +%F).sql
docker compose -f docker-compose.prod.yml cp app:/app/uploads ~/sauvegarde-uploads-$(date +%F)
```

- [ ] Vérifier : restaurer l'export dans un MariaDB temporaire et comparer
      le nombre de lignes ; comparer le nombre de fichiers copiés.
- [ ] Vérifier ce que le déploiement GitHub exécute côté serveur (le
      workflow se contente d'ouvrir une session SSH ; `deploy.sh` est
      probablement lancé par la clé).
- [ ] Fusionner `refonte` dans `main`, pousser, suivre le déploiement.
- [ ] En ligne : connexion SSO, ajout d'une candidature, envoi d'un PDF de
      9 Mo (le proxy inverse peut imposer sa propre limite).

**Retour arrière** : annuler la fusion sur `main` ne restaure pas les
tables. Il faut aussi réimporter l'export, puis supprimer la ligne de la
migration `refonte` dans `_prisma_migrations` si l'export ne l'a pas déjà
remplacée.
