# hub_printers - Tek3D

Planning et supervision des 5 imprimantes Bambu Lab du hub (BDE Epitech Réunion) :
réservations en temps réel, télémétrie, caméras, mode kiosque et panneau admin.

Deux parties, un seul dépôt :

| Dossier   | Rôle                                                                 | Tourne sur      |
| --------- | -------------------------------------------------------------------- | --------------- |
| `web/`    | Site React + Vite (Supabase Auth / Postgres / Realtime / Storage)    | Vercel          |
| `bridge/` | Bridge Python : imprimantes (MQTT local) → Supabase, + commandes admin | Mac mini du hub |

```
hub_printers/
├── printers.json        Liste des imprimantes - source unique pour web/ et bridge/
├── .env.example         Toutes les variables (web + bridge) → copier en .env
├── supabase/schema.sql  Schéma complet : tables, RLS, bucket Storage, Realtime
├── web/                 Site (voir « Architecture du site »)
└── bridge/              Bridge (voir « Bridge »)
```

## 1. Configuration

```bash
cp .env.example .env    # puis remplir
```

Un seul `.env`, à la racine, lu par les deux parties :

- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` : site (clé **publishable**, `sb_publishable_…`).
- `SUPABASE_SECRET_KEY` : bridge uniquement (clé **secrète**, `sb_secret_…`, contourne le RLS).
  Jamais préfixée `VITE_` : elle ne doit pas finir dans le navigateur.
- `PRINTER_<ID>_ACCESS_CODE` : code d'accès LAN de chaque imprimante
  (écran de l'imprimante → Réglages → WLAN). Il change si on réactive le mode LAN.

### Supabase

1. **SQL Editor** → exécuter `supabase/schema.sql` (idempotent, relançable).
   Il crée `qp_reservations`, `qp_printer_telemetry`, `qp_printer_notes`,
   `qp_maintenance`, `qp_printer_commands`, le bucket public `qp-cameras`
   et active Realtime sur les tables nécessaires.
2. **Connexion GitHub** (voir « Connexion GitHub » ci-dessous).
3. Admin : l'email `ADMIN_LOGIN` dans `web/src/api/auth.js`.

### Connexion GitHub (@epitech.eu uniquement)

Le site se connecte via GitHub OAuth. Seuls les comptes dont l'**email principal
GitHub** finit par `@epitech.eu` sont acceptés, et c'est vérifié côté serveur :

- hook `hook_before_user_created` (dans `schema.sql`) : refuse la création de tout
  compte hors `@epitech.eu` ou qui ne passe pas par GitHub ;
- RLS : `qp_current_email()` renvoie `''` pour un compte hors `@epitech.eu`,
  donc aucune écriture possible même si un compte passait quand même.

Mise en place, une seule fois :

1. **GitHub** → Settings → Developer settings → OAuth Apps → *New OAuth App*
   (idéalement dans l'organisation GitHub du BDE) :
   - Homepage URL : l'URL Vercel du site ;
   - Authorization callback URL : `https://sebastien2-nourry-supabase.tekrun-global.duckdns.org/auth/v1/callback`
     (instance auto-hébergée, voir [`docs/selfhost.md`](docs/selfhost.md) ;
     sur Supabase Cloud ce serait `https://<ref>.supabase.co/auth/v1/callback`).
   Générer un *client secret*.
2. **Supabase** → Authentication → Sign In / Providers → **GitHub** : activer,
   coller Client ID + Client Secret.
3. **Supabase** → Authentication → URL Configuration : *Site URL* = URL Vercel,
   et ajouter dans *Redirect URLs* l'URL Vercel (`https://….vercel.app/**`) et
   `http://localhost:5173/**` pour le dev.
4. **Supabase** → Authentication → Auth Hooks → **Before User Created** →
   type *Postgres* → `public.hook_before_user_created` (après avoir exécuté `schema.sql`).

Il n'y a pas d'autre moyen de connexion : on peut désactiver le provider
**Email** dans Supabase (Authentication → Sign In / Providers).

### Ajouter / modifier une imprimante

Éditer `printers.json` (`id`, `name`, `model`, `hue`, `size`, `serial`), puis
ajouter `PRINTER_<ID>_ACCESS_CODE` dans `.env`. Aucune IP à renseigner.

## 2. Site (`web/`)

```bash
cd web
npm install
npm run dev       # http://localhost:5173
npm run build     # → web/dist
npm run lint
```

- `/` : planning (connexion GitHub, `@epitech.eu` uniquement)
- `/camera` : caméras, sans connexion
- `/kiosk` : écran d'affichage plein écran, sans connexion, avec un QR code vers le site

### Déployer sur Vercel

1. Pousser le dépôt sur GitHub, puis Vercel → *Add New → Project* → importer le dépôt.
2. **Root Directory = `web`** (framework détecté : Vite ; build `npm run build`,
   output `dist` par défaut). Laisser cochée l'option *Include files outside the
   root directory* : le build lit `printers.json` à la racine.
3. *Environment Variables* : `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`
   (jamais la clé secrète).
4. Une fois l'URL connue, la reporter dans Supabase (*Site URL* + *Redirect URLs*)
   et dans l'OAuth App GitHub (*Homepage URL*).

### Application installable (PWA)

Le site s'installe comme une app (icône sur l'écran d'accueil, plein écran) :
bouton **« Installer l'app »** dans l'en-tête et sur l'écran de connexion, avec
le tuto iPhone / Android / ordinateur. Fichiers : `web/public/manifest.webmanifest`,
`web/public/sw.js` (cache de l'interface, jamais des données Supabase) et les
icônes, régénérables avec :

```bash
bridge/.venv/bin/python web/scripts/make_icons.py
```

### Architecture du site

```
web/src/
├── index.html · camera/index.html   Points d'entrée (/ et /camera)
├── main.jsx · App.jsx               Bootstrap + shell (routing, session, vues)
├── config.js                        Limites, routes, réglages d'affichage
├── styles/global.css
├── api/        Accès Supabase - seul endroit qui parle à la DB
├── lib/        Logique pure : temps, planning, télémétrie, couleurs, thème
├── hooks/      État partagé + abonnements realtime (garde anti-réponses désordonnées)
├── components/ UI générique : Icon, Button, Avatar, StatePill, EmptyState, NotificationToast
├── layout/     AppHeader
└── features/   auth · planning · camera · kiosk · admin
```

- `lib/` ne dépend que de `lib/` ; `api/` ne dépend que de `api/` et `lib/`.
- Les composants passent par `api/`, jamais par `supabase` directement.
- Les temps sont en **minutes relatives à `NOW_FIXED`** (chargement de la page).

## 3. Bridge (`bridge/`)

Le bridge ne connaît **pas** les IP : il écoute les annonces SSDP que les
imprimantes diffusent sur le réseau local (UDP 2021 / 1990) et retrouve chacune
par son **numéro de série**. Si une imprimante redémarre et change d'IP, il se
reconnecte tout seul.

```
bridge/
├── main.py            Point d'entrée : découverte, workers, commandes admin
├── discovery.py       Découverte SSDP numéro de série → IP
├── worker.py          Un worker par imprimante : connexion, relevé, reconnexion, offline
├── printer_reader.py  Lecture MQTT (état, temp., AMS), snapshot caméra, miniature FTPS
├── supabase_api.py    REST + Storage (clé secrète)
├── config.py          Lecture de .env + printers.json
└── deploy/            Service launchd (install.sh, run.sh, plist)
```

### Lancer à la main

Python 3.11 à 3.13.

```bash
python3.13 -m venv bridge/.venv
bridge/.venv/bin/pip install -r bridge/requirements.txt

bridge/.venv/bin/python bridge/main.py --dry-run --once   # diagnostic, n'écrit rien
bridge/.venv/bin/python bridge/main.py                    # mode normal
bridge/.venv/bin/python bridge/discovery.py               # IP actuelles des imprimantes
```

Options : `--dry-run` (aucune écriture Supabase), `--once` (un relevé puis sortie),
`--only <id>` (répétable), `--no-camera`, `-v`.

### Déployer sur le Mac mini (service permanent)

Depuis la session de l'utilisateur qui fait tourner le bridge :

```bash
bridge/deploy/install.sh             # installe / met à jour + démarre
bridge/deploy/install.sh uninstall   # arrête et retire
tail -f bridge/logs/bridge.log
```

Le service `launchd` démarre à l'ouverture de session et redémarre le bridge
s'il s'arrête. Les logs tournent (5 Mo × 3) et ne contiennent que les
changements d'état, pas chaque cycle.

Le Mac doit être sur le même réseau que les imprimantes et accepter l'UDP entrant
(ports 2021 / 1990). Au premier lancement, macOS peut demander l'autorisation
réseau pour Python.

## Sécurité

- **RLS** (`supabase/schema.sql`) : lecture publique (kiosque, `/camera`) ;
  écriture des réservations et notes limitée à son propre compte ; maintenance
  et commandes imprimante réservées à l'admin (`qp_is_admin()`, à garder
  identique à `ADMIN_LOGIN` dans `web/src/api/auth.js`).
- La clé secrète ne sert qu'au bridge et ne doit jamais être préfixée `VITE_`.
- Les clés sont envoyées en `apikey`, et aussi en `Authorization: Bearer` quand
  ce sont des JWT (`eyJ…`) ; les formats `sb_publishable_` / `sb_secret_` marchent aussi.
- Un trigger sur `auth.users` (`qp_block_non_epitech_user`, dans `schema.sql`)
  empêche toute ligne hors `@epitech.eu` d'exister, même si le hook n'est pas activé ;
  `schema.sql` supprime aussi les comptes hors Epitech déjà créés.
- Inscription uniquement via GitHub, adresse `@epitech.eu` imposée par le hook
  « Before User Created » (voir « Connexion GitHub »). L'ancienne Edge Function
  OTP `bright-action` n'est plus utilisée et peut être supprimée.

## Dépannage

| Symptôme | Cause probable |
| --- | --- |
| `MQTT refusé : code d'accès incorrect ?` | Mettre à jour `PRINTER_<ID>_ACCESS_CODE` (écran de l'imprimante → WLAN) |
| `pas vue sur le réseau` | Imprimante éteinte, hors Wi-Fi, ou UDP 2021/1990 bloqué ; secours : `PRINTER_<ID>_IP` |
| `Clé refusée` au démarrage du bridge | `SUPABASE_SECRET_KEY` doit être la clé secrète (`sb_secret_…`), pas la publishable |
| Le site ne se met pas à jour sans recharger | Realtime inactif : relancer la fin de `supabase/schema.sql` |
| Caméras vides | Bucket `qp-cameras` absent ou non public |
| « Seules les adresses @epitech.eu… » à la connexion | Email principal GitHub hors Epitech : le changer dans GitHub → Settings → Emails |
| Retour GitHub vers la mauvaise URL / erreur `redirect_to` | Ajouter l'URL du site dans Supabase → Authentication → URL Configuration |
