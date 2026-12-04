# Refonte du suivi de candidatures

**Date** : 2026-12-04
**Statut** : approuvé le 2026-12-04
**Remplace** : `2026-08-20-suivi-candidatures-design.md`

## Objectif

Un suivi de candidatures personnel, manuel, simple et agréable, utilisé
surtout sur PC. Les deux irritants à corriger : la saisie pénible et le
look / l'ergonomie.

## Décisions prises

| Sujet | Choix |
|---|---|
| Périmètre | Suivi seul, bien fait |
| Entrée des offres | Saisie manuelle rapide : lien **et** texte de l'offre collés (le texte reste si le lien disparaît) |
| Écran principal | Liste + volet de détail |
| Contenu d'une fiche | Offre, infos, notes, relances, entretiens, contacts, documents |
| Étapes | 5 statuts |
| Style | Aéré et coloré |
| Appareils | PC surtout ; mobile pour consulter et changer un statut |
| Données actuelles | On repart de zéro, l'ancienne base est seulement sauvegardée |
| Socle | Next.js, Prisma, MariaDB, Docker, SSO Authelia et déploiement conservés |

La collecte automatique d'offres, envisagée au début du cadrage, est
abandonnée.

## Écrans

### Écran principal (unique)

- **À gauche, la liste** : une carte par candidature (entreprise, poste,
  statut coloré, lieu, date, signal « à relancer » ou date limite proche).
- **Au-dessus** : bouton « Ajouter », recherche (entreprise, poste, lieu,
  texte de l'offre), filtres par statut avec compteurs, filtre « à
  relancer », tri (dernière activité, date de candidature, date limite,
  entreprise).
- **À droite, le volet** de la candidature sélectionnée. Chaque
  candidature a sa propre URL.
- Sur écran étroit : la liste, puis la fiche en plein écran.

### Ajout rapide

- Ouvert par le bouton ou la touche `N`.
- Champs visibles : lien, texte de l'offre, entreprise, poste, statut.
- Seuls entreprise et poste sont obligatoires. Le reste se complète plus
  tard dans la fiche.

### Fiche

Tout est modifiable sur place, avec enregistrement automatique et
indication visible de l'état (enregistré / erreur).

1. **En-tête** : entreprise, poste, statut, bouton ouvrir le lien.
2. **Infos** : lieu, télétravail, contrat, fourchette de salaire, date de
   candidature, date limite, notes.
3. **Offre** : le texte collé, lisible avec ses retours à la ligne.
4. **Suivi** : relances et entretiens réunis sur une frise chronologique.
5. **Contacts** : nom, rôle, email, téléphone.
6. **Documents** : CV, lettre, autre (PDF ou DOCX, 10 Mo maximum).

Chaque élément peut être ajouté, modifié et supprimé. Toute suppression
demande confirmation.

## Règles métier

### Statuts

`À postuler` → `Postulé` → `Entretiens` → `Offre` → `Close`

- `Close` exige un motif : refus, abandon ou sans réponse.
- Passer à `Postulé` remplit la date de candidature avec la date du jour
  si elle est vide.

### À relancer

- Concerne les statuts `Postulé` et `Entretiens`.
- Déclenché 10 jours après le dernier contact : date de candidature,
  relance ou entretien passé.
- Jamais déclenché si un entretien à venir est planifié.

L'ancienne règle ignorait les entretiens.

## Modèle de données

- `Application` : entreprise, poste, statut, motifCloture, lienOffre,
  texteOffre (`MediumText`), localisation, teletravail, typeContrat,
  salaireMin, salaireMax, dateCandidature, dateLimite, notes.
- `Relance` : date, note.
- `Entretien` : date **et heure**, type, compte rendu, prochaine étape.
- `Contact` : nom, rôle, email, téléphone.
- `Document` : nom du fichier, type, chemin, date d'ajout.
- `User` : inchangé.

## Technique

- Conservés : Next.js (App Router), Prisma, MariaDB, Docker Compose, mode
  mot de passe et mode SSO, limitation des tentatives de connexion.
- Interface : système de style à neuf (proposition : Tailwind CSS),
  libellés en français partout, aucun code technique affiché.
- Chaque lecture et écriture côté serveur vérifie la session.
- Validation Zod côté serveur.
- Tests : unitaires sur les règles métier, intégration sur les actions.
- README mis à jour.

## Bascule en production

- Le développement se fait sur une branche : tout push sur `main` déploie.
- Le conteneur lance `prisma migrate deploy` au démarrage. La migration
  qui repart de zéro effacera donc les données dès le déploiement.
- Avant la fusion dans `main` : export de la base et copie du volume des
  pièces jointes, tous deux vérifiés.

## Hors scope

Collecte d'offres, extraction automatique ou IA, notifications et emails,
agenda, multi-utilisateur, vue Kanban.

## Propositions validées

Ces points, non demandés pendant le cadrage, ont été approuvés avec la
spec :

1. Le Kanban disparaît au profit de la liste.
2. La page « Tableau de bord » disparaît : les compteurs par statut dans
   les filtres la remplacent (plus de taux de réponse).
3. Le seuil de relance reste fixé à 10 jours, sans réglage à l'écran.
4. Thème clair uniquement.
