# Supabase auto-hébergé

Le plan gratuit de Supabase Cloud ne suffisait plus (quota de logs dépassé :
le bridge réécrivait l'état des 5 imprimantes toutes les 12 s, et chaque écriture
déclenchait un refetch par onglet ouvert). Supabase tourne désormais sur une VM
du lab ; le site (Vercel) et la connexion GitHub pointent déjà dessus.

Le bridge, lui, reste sur le Mac mini : il doit être sur le réseau local des
imprimantes (MQTT/FTPS en LAN), que la VM ne peut pas joindre.

```
imprimantes ──LAN── Mac mini (bridge) ──HTTPS──▶ VM du lab (Supabase) ◀──HTTPS── site Vercel / navigateurs
```

## L'instance

| | |
|---|---|
| URL publique | `https://sebastien2-nourry-supabase.tekrun-global.duckdns.org` |
| Machine | VM du lab `hub-printers` (192.168.102.24), Debian 13, 2 cœurs, 4 Go de RAM, 20 Go de disque, gérée par un administrateur du lab |
| Accès SSH | `ssh aurelien-loyer-hub-printers` (configuration ci-dessous) |
| Distribution | Supabase officiel, `self-hosted/v0.8.6`, dans `~/supabase` |
| Services lancés | `db auth rest realtime storage imgproxy meta studio api-gw` (pas `functions` ni `supavisor`) |
| Exposition | passerelle (`api-gw`) sur le port 20240, publiée via le portail du lab (uplink zeop, HTTPS Let's Encrypt) |
| Sauvegarde | `~/backups/backup.sh`, tous les jours à 3 h 15, 14 jours gardés, **locale à la VM seulement** |
| Secrets | `~/supabase/.env` sur la VM (jamais dans ce dépôt) |

Redémarrer les services (après un reboot de la VM, une mise à jour…) :

```bash
cd ~/supabase && docker compose up -d --wait db auth rest realtime storage imgproxy meta studio api-gw
```

L'URL publique dépend du compte qui gère la VM sur le portail (elle a changé
quand un administrateur l'a reprise). Si elle change encore, la mettre à jour :
`SUPABASE_URL` du bridge, `VITE_SUPABASE_URL` sur Vercel (puis redéployer),
`API_EXTERNAL_URL` / `SUPABASE_PUBLIC_URL` dans `~/supabase/.env` (puis relancer
`auth`), et la callback de l'OAuth App GitHub.

Callback OAuth GitHub : `https://sebastien2-nourry-supabase.tekrun-global.duckdns.org/auth/v1/callback`.

> La sauvegarde reste sur la VM : si la VM est perdue, les sauvegardes aussi.
> En copier une ailleurs de temps en temps.

## Accès SSH à la VM

La VM n'est joignable que par rebond via la passerelle du lab. Dans `~/.ssh/config` :

```
Host aurelien-loyer-hub-printers
    HostName 192.168.102.24
    User aurelien-loyer
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ProxyJump aurelien-loyer@tekrun-global.duckdns.org:45817

Host tekrun-global.duckdns.org
    Port 45817
    User aurelien-loyer
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
```

La clé `~/.ssh/id_ed25519` de la machine doit être enregistrée sur le portail
du lab ; sinon l'y ajouter (contenu de `~/.ssh/id_ed25519.pub`).

## Brancher le bridge (Mac mini)

À faire sur le Mac mini, dans le clone du dépôt :

1. Récupérer le code à jour :
   ```bash
   git checkout main && git pull
   ```
2. Ajouter les blocs SSH ci-dessus dans `~/.ssh/config`, puis vérifier :
   ```bash
   ssh aurelien-loyer-hub-printers true
   ```
3. Dans le `.env` **à la racine du dépôt** (celui que lit le bridge) :
   ```
   SUPABASE_URL=https://sebastien2-nourry-supabase.tekrun-global.duckdns.org
   SUPABASE_SECRET_KEY=<valeur affichée par la commande ci-dessous>
   ```
   La clé secrète se lit sur la VM :
   ```bash
   ssh aurelien-loyer-hub-printers 'grep ^SUPABASE_SECRET_KEY= ~/supabase/.env'
   ```
   (Si `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` servent aussi en
   local pour `npm run dev`, les faire pointer sur la nouvelle instance.)
4. Relancer le service :
   ```bash
   bridge/deploy/install.sh
   ```
   En cas de souci, lancer le bridge à la main pour voir les erreurs
   (arrêter le service avant avec `bridge/deploy/install.sh uninstall`, puis
   relancer `install.sh` une fois corrigé) :
   ```bash
   bridge/deploy/run.sh -v
   ```
5. Vérifier sur https://hub-printers.cayo.re que les imprimantes repassent à
   jour en moins d'une minute.

## Moins d'écritures

Pour ne pas retomber dans le même problème (logs, CPU de la VM) :

- le bridge n'écrit la télémétrie que si elle change (températures ignorées,
  elles bougent d'1 °C en permanence), plus un battement de cœur toutes les 60 s
  pour que le site ne la juge pas périmée (seuil : 120 s, `web/src/lib/telemetry.js`) ;
- le site s'appuie sur le realtime ; les pollings de secours (maintenance,
  réservations en mode kiosque) passent à 5 min.

## Un bridge qui ne s'arrête pas

- `bridge/deploy/install.sh` installe un service launchd (`KeepAlive`) : relancé
  30 s après tout arrêt, et au démarrage de la session.
- Bambu Studio ouvert sur le Mac mini (n'importe quel compte) occupe les ports
  SSDP 2021 / 1990. Avant, le bridge plantait au démarrage et launchd le relançait
  en boucle. Désormais la découverte passe par un port libre (réponses aux
  recherches) et reprend les ports 2021 / 1990 dès qu'ils se libèrent.
- Supabase injoignable au démarrage (VM qui redémarre…) : le bridge réessaie
  toutes les 30 s au lieu de quitter.
- Le service launchd est lié à la session de l'utilisateur : après un redémarrage
  du Mac mini, il faut que cette session soit ouverte (ouverture de session
  automatique dans Réglages Système > Utilisateurs et groupes).
