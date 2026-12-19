# Suivi candidatures

Application personnelle de suivi de candidatures : Next.js, Prisma,
MariaDB, NextAuth et Tailwind CSS, le tout sous Docker Compose.

## Ce qu'elle fait

- **Liste + volet** : les candidatures à gauche, la fiche à droite. Sur un
  écran étroit, l'une ou l'autre.
- **Ajout rapide** (bouton « Ajouter » ou touche `N`) : on colle le lien et
  le texte de l'offre, qui reste consultable si le lien disparaît.
- **Enregistrement automatique** des champs de la fiche.
- **Suivi** par candidature : relances, entretiens, contacts, documents
  (PDF ou DOCX, 10 Mo au plus).
- **Cinq statuts** : À postuler, Postulé, Entretiens, Offre, Close (avec un
  motif : refus, abandon ou sans réponse).
- **À relancer** : candidature « Postulé » ou « Entretiens », sans entretien
  à venir, dont le dernier contact date d'au moins 10 jours.
- **Échéance** signalée sur les offres « À postuler » dont la date limite est
  dépassée ou tombe dans les 7 jours.

Les seuils sont dans `src/domain/relance.ts`. Le jour courant est calculé
à l'heure de La Réunion (`FUSEAU` dans `src/domain/dates.ts`).

## Démarrage rapide

```bash
cp .env.example .env
# éditer .env si besoin (voir "Avant tout déploiement réel")

docker compose up --build -d

docker compose exec app npm run prisma:migrate:deploy
docker compose exec app npm run prisma:seed
```

L'application est ensuite disponible sur http://localhost:3000, avec un
compte créé à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD` (voir `.env`).

### En développement

Le code est monté dans le conteneur (`.:/app`), mais les dépendances et le
client Prisma restent dans l'image.

- **Sous Windows**, le serveur de développement ne voit pas les fichiers
  nouvellement créés : `docker compose restart app`.
- **Après un changement de dépendances** :

```bash
docker compose build app
docker compose up -d --force-recreate -V app
```

(`-V` remplace l'ancien volume `node_modules`.)

## Connexion

Par défaut, un formulaire e-mail et mot de passe. Avec `AUTH_MODE=sso`,
seule la connexion par Authelia (OIDC) est proposée :

| Variable | Rôle |
| --- | --- |
| `SSO_ISSUER` | adresse d'Authelia (défaut dans `src/lib/sso.ts`) |
| `SSO_CLIENT_ID` | identifiant du client, `emploi` par défaut |
| `SSO_CLIENT_SECRET` | obligatoire |
| `SSO_ALLOWED_USERS` | utilisateurs autorisés, séparés par des virgules |

## Accès pour Claude (serveur MCP)

`POST /api/mcp` est un serveur MCP (transport HTTP, sans état) : Claude y lit et modifie les
candidatures (lister, voir, créer, modifier, changer le statut, ajouter relance, entretien ou contact ;
pas de suppression). Il appelle les mêmes opérations que l'interface (`src/server/operations.ts`), donc
les mêmes validations. Même principe que dans l'app `taches`.

- Accès par jeton porteur, hors NextAuth (la route est exclue de `src/proxy.ts`). Le `.env` ne contient
  que l'empreinte du jeton, `MCP_TOKEN_SHA256` ; vide = serveur désactivé (503).
- Créer un jeton : `openssl rand -hex 32`, son empreinte : `printf %s "$JETON" | sha256sum`, puis
  `docker compose -f docker-compose.prod.yml up -d app` pour la prendre en compte.
- Côté Claude Code : `claude mcp add --scope user --transport http candidatures https://emploi.rivierenathan.fr/api/mcp --header "Authorization: Bearer $JETON"`.
- Côté claude.ai (web et mobile) : connecteur personnalisé avec OAuth. Authelia est le serveur
  d'autorisation (client `claude-candidatures`, jetons d'accès JWT RS256) ; l'app vérifie signature,
  émetteur, audience et client (`src/server/mcp/oauth.ts`). Variables : `MCP_RESOURCE_URL`,
  `MCP_OAUTH_ISSUER`, `MCP_OAUTH_CLIENT_ID` (les trois, sinon OAuth désactivé). Claude trouve Authelia
  via `/.well-known/oauth-protected-resource` (public).

## Avant tout déploiement réel

Les valeurs de `.env.example` sont des valeurs de développement, **à
changer** sur tout environnement exposé :

- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — identifiants du compte.
- `NEXTAUTH_SECRET` — secret des sessions (par exemple
  `openssl rand -base64 32`), et `NEXTAUTH_URL` — adresse publique.
- `MARIADB_ROOT_PASSWORD`, `MARIADB_USER`, `MARIADB_PASSWORD` — et
  `DATABASE_URL` en conséquence.

## Migrations Prisma

```bash
docker compose exec app npm run prisma:migrate
```

**Limitation connue** : l'utilisateur `candidatures` ne peut pas créer la
base « shadow », donc `prisma migrate dev` échoue avec l'erreur **P3014**.
Générer alors la migration en comparant la base réelle au schéma :

```bash
TS=$(date -u +%Y%m%d%H%M%S)
MIGDIR="prisma/migrations/${TS}_<nom>"
mkdir -p "$MIGDIR"

docker compose exec -T app npx prisma migrate diff \
  --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma --script \
  > "$MIGDIR/migration.sql"

docker compose exec app npx prisma migrate deploy
```

Relire le SQL avant de l'appliquer. Après tout changement de schéma :

```bash
docker compose exec app npm run prisma:generate
docker compose restart app
```

## Tests

```bash
docker compose exec app npm run typecheck
docker compose exec app npm run test:unit
docker compose exec app npm run test:integration
docker compose exec app npm test            # unitaires puis intégration
```

Les tests d'intégration utilisent la base `candidatures_test`, créée au
premier démarrage de la base par `docker/init-test-db.sql` :

```bash
cp .env.test.example .env.test
docker compose exec app npm run test:db:push   # après chaque changement de schéma
```

Si d'anciennes lignes bloquent `test:db:push`, cette base jetable peut être
remise à zéro (jamais la base `candidatures`) :

```bash
docker compose exec app npx dotenv -e .env.test -o -- prisma db push --force-reset --skip-generate
```

Pour vérifier le build de production sans toucher au conteneur de
développement :

```bash
docker build -f Dockerfile.prod -t suivi-candidatures:verification .
```

## Production

`docker-compose.prod.yml` construit l'image avec `Dockerfile.prod`. Au
démarrage, le conteneur applique les migrations (`prisma migrate deploy`)
puis lance `next start` ; il écoute sur `127.0.0.1:4600`, derrière le proxy
inverse du serveur. Les documents sont dans le volume `uploads_data`.

**Tout push sur `main` déploie** : le workflow `.github/workflows/deploy.yml`
ouvre une connexion SSH au serveur, où `deploy.sh` (`git pull`, build,
`up -d`) doit être lancé par la configuration de la clé, hors de ce dépôt.

### Passage à la refonte : les données sont effacées

La migration `20261204060000_refonte` **supprime les tables de
candidatures** et les recrée vides (les comptes sont conservés). Avant de la
déployer, sur le serveur, sauvegarder hors du dépôt :

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c \
  'exec mariadb-dump -uroot -p"$MARIADB_ROOT_PASSWORD" --single-transaction "$MARIADB_DATABASE"' \
  > ~/sauvegarde-candidatures-$(date +%F).sql
docker compose -f docker-compose.prod.yml cp app:/app/uploads ~/sauvegarde-uploads-$(date +%F)
```

Vérifier la sauvegarde en la restaurant dans un MariaDB temporaire. Revenir
en arrière demande d'annuler la fusion **et** de réimporter cet export (puis
de retirer la ligne de la migration `refonte` de `_prisma_migrations` si elle
y est encore).
