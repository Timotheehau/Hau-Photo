# Hau Photo

Site de photographe : portfolio public (50 photos HD max), galerie « nu » avec avertissement 18+,
galeries clients privées protégées par mot de passe (consultation + téléchargement), messagerie privée
pour les prospects. Conforme RGPD.

**Stack** : React (Vite) · NestJS · PostgreSQL · stockage S3 · Caddy · Docker Compose.

## Architecture

```
                    ┌──────────────── VPS (docker compose) ───────────────┐
 Navigateur ──HTTPS──▶ web : Caddy ── /api/* ──▶ api : NestJS ──▶ db : Postgres
     │               │  (React statique,         │  (réseau interne,      │
     │               │   TLS auto, CSP)          │   jamais exposé)       │
     │               └───────────────────────────┼────────────────────────┘
     └── URLs signées (lecture seule, 2 h) ──▶ S3 (bucket privé) ◀── upload
```

- **Pas de worker** : miniatures générées à l'upload (sharp, dans l'API), purge RGPD par une tâche
  `@Cron` dans le process de l'API, ZIP des galeries client envoyé en streaming S3 → navigateur.
- **Bucket S3 privé** : le navigateur ne reçoit que des URLs signées à durée limitée. Elles sont
  arrondies à l'heure pour rester cachables.
- Postgres stocke uniquement les clés S3 et les données de l'application.

## Budget (~10–15 €/mois)

| Poste | Exemple | Ordre de prix* |
|---|---|---|
| VPS 2 vCPU / 4 Go | Hetzner CX22, OVH VPS, Scaleway | ~4–7 €/mois |
| Stockage S3 | Hetzner Object Storage (forfait 1 To) ou Scaleway (à l'usage) | ~1–6 €/mois |
| Front statique | servi par Caddy sur le même VPS | 0 € |
| HTTPS | Let's Encrypt via Caddy | 0 € |
| E-mails | Brevo / Mailjet offre gratuite (facultatif) | 0 € |
| Nom de domaine | | ~1 €/mois |

\* Vérifiez les grilles tarifaires actuelles. Choisissez un hébergeur **UE** pour le RGPD.

## Sécurité

| Couche | Mise en œuvre |
|---|---|
| Middlewares d'entrée | `RequestLoggerMiddleware` (sans IP ni query string), `NoStoreMiddleware`, `OriginCheckMiddleware` (anti-CSRF), helmet, JSON limité à 64 ko |
| Validation | `ValidationPipe` global : `whitelist` + `forbidNonWhitelisted` (champ inconnu → 400), DTO class-validator |
| Authentification | **Guard global** : toute route est protégée sauf `@Public()`. JWT d'accès 15 min (en mémoire côté front) + refresh token opaque 30 j en cookie `httpOnly`/`SameSite=Strict`/`Secure`, **rotation** et **détection de réutilisation** (révocation de toutes les sessions) |
| Rôles | `@Roles()` + `RolesGuard`. **ADMIN** : tout. **EDITOR** : galeries et upload de photos, sans suppression ni messagerie |
| Galeries clients | mot de passe argon2id → jeton JWT signé par un secret distinct, **limité à une galerie**, 2 h |
| Prospects | jeton secret 256 bits, stocké **haché** (SHA-256), transmis dans le fragment `#` de l'URL (jamais envoyé au serveur ni journalisé) |
| Force brute | rate limiting global 120/min, login et déverrouillage de galerie 5/min, contact 3/10 min, champ piège anti-spam |
| Uploads | format vérifié sur le contenu (sharp), une photo par requête, taille max configurable |
| Réseau | Postgres sur réseau Docker `internal`, API non exposée, CSP stricte, HSTS, `X-Frame-Options: DENY` |
| Mots de passe | argon2id, temps de réponse constant (pas d'énumération de comptes) |

## RGPD

- **Minimisation** : pas de compte prospect, pas de cookie hors session admin, donc pas de bandeau cookies.
  Pas d'analytics, pas de police externe, pas d'IP dans les logs.
- **Consentement** explicite et horodaté (`consentAt`) sur le formulaire de contact.
- **Droits** : depuis son lien, le prospect peut **exporter** (JSON) ou **effacer** ses données lui-même.
- **Durées de conservation** automatiques : conversations 12 mois après la dernière activité,
  galeries client 30 jours après expiration (photos S3 comprises), sauvegardes 14 jours.
- **EXIF/GPS** supprimés des versions web. Les originaux client sont conservés tels quels : exportez-les
  depuis Lightroom sans données de localisation si besoin.
- Page `/confidentialite` : les mentions légales (identité, SIRET, adresse, hébergeur) se règlent avec les variables `LEGAL_*` du `.env` du serveur. Elles ne sont jamais dans le dépôt Git.

## API

| Méthode | Route | Accès |
|---|---|---|
| POST | `/api/auth/login` · `/refresh` · `/logout` | public (rate limité) |
| GET | `/api/auth/me` | connecté |
| GET | `/api/galleries` · `/api/galleries/:slug` | public (`X-Age-Confirmed: true` pour le nu) |
| POST | `/api/client-galleries/:slug/unlock` | public, 5/min |
| GET | `/api/client-galleries/:slug` · `/photos/:id/download` | `X-Gallery-Token` |
| POST/GET | `/api/client-galleries/:slug/archive-link` → `/archive?t=` | jeton galerie → jeton ZIP 5 min |
| POST | `/api/conversations` | public, consentement requis |
| GET/POST/DELETE | `/api/conversations/me` · `/me/messages` · `/me/export` | `X-Conversation-Token` |
| CRUD | `/api/admin/galleries` · `POST /:id/photos` · `PUT /:id/photos/order` | ADMIN, EDITOR (suppression : ADMIN) |
| DELETE | `/api/admin/photos/:id` | ADMIN |
| CRUD | `/api/admin/conversations` | ADMIN |
| CRUD | `/api/admin/users` | ADMIN |
| GET | `/api/health` | public |

## Lancer en local

```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

Ouvrez http://localhost puis http://localhost/admin (identifiants `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
En local, un S3 compatible (RustFS) remplace celui de l'hébergeur.

Développement à chaud : `npm run start:dev` dans `backend/` (avec un `DATABASE_URL` vers un Postgres local)
et `npm run dev` dans `frontend/` (proxy `/api` → `localhost:3000`).
Après modification de `prisma/schema.prisma` : `npx prisma migrate dev --name ma_modif`.

## Déployer en production

1. Créez un VPS (Debian/Ubuntu), installez Docker, et pointez le DNS de votre domaine (A/AAAA) vers lui.
   Pare-feu : n'ouvrez que 22, 80 et 443.
2. Créez un **bucket privé** chez votre fournisseur S3 et une clé d'accès limitée à ce bucket.
3. Configurez le **CORS du bucket** si nécessaire (GET depuis `https://votre-domaine`).
4. Copiez le projet sur le serveur, puis `cp .env.example .env` et remplissez :
   - `DOMAIN=photo.mondomaine.fr`, `PUBLIC_URL=https://photo.mondomaine.fr`
   - secrets : `openssl rand -base64 48` pour chaque `JWT_*` et `POSTGRES_PASSWORD`
   - S3 : `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT` (le même), `S3_PUBLIC_ORIGIN` (origine des URLs
     signées, ex. `https://<bucket>.fsn1.your-objectstorage.com`), `S3_FORCE_PATH_STYLE=false`,
     `S3_AUTO_CREATE_BUCKET=false`
5. `docker compose up -d --build` : Caddy obtient le certificat HTTPS automatiquement.
6. Sauvegarde : ajoutez `scripts/backup-db.sh` au crontab de l'hôte et copiez `backups/` hors du serveur.
7. Changez le mot de passe admin initial (créez un nouvel ADMIN, supprimez le premier), puis retirez
   `ADMIN_PASSWORD` du `.env`.
