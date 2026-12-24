# Shared server: Proofrix + Typing Yatra + Caldoria + WebPatrolz + Market AI Pro on ONE VPS

> The same file is in all five projects (`docs/SHARED_SERVER.md`; Market AI Pro gets it when it is ready). If you
> change it in one project, copy it to the others. **Read it before you add or change a port, container, volume,
> network, Docker image, Caddy file, background job or server script in any of the projects.**

Added December 2026 (Proofrix Session 14; `/opt/apps` layout, `app` command and GitHub pull in Session 14b; Typing
Yatra, real domains and the deploy order in Session 14c; WebPatrolz added 10 Dec 2026, WebPatrolz Session 2). The server: OVHcloud VPS-3, 6 vCores, 12 GB RAM, 100 GB
NVMe, Ubuntu 26.04 with Docker Engine + the Compose plugin (2.24 or newer, for `!reset` / `!override` in the VPS
overlay files).

## 0. Projects, domains, order

| # | Project | Domain | GitHub repo | Folder on the VPS | When |
|---|---|---|---|---|---|
| 1 | Proofrix | `proofrix.com` | `Elvoroz-Tech/Proofrix` | `/opt/apps/proofrix` | first (owns Caddy) |
| 2 | Typing Yatra | `typingyatra.online` (tested first on `staging.typingyatra.online`; live on Vercel until then) | `Elvoroz-Tech/Typing-Hub` (public until the move, then private) | `/opt/apps/typingyatra` | right after Proofrix |
| 3 | Caldoria | `caldoria.org` | not on GitHub yet | `/opt/apps/caldoria` | in about 15–30 days |
| 4 | WebPatrolz | `webpatrolz.world` | not on GitHub yet | `/opt/apps/webpatrolz` | after Caldoria (or before, it is independent) |
| 5 | Market AI Pro | not bought yet | not on GitHub yet | `/opt/apps/marketai` | last (not ready) |

One project at a time: each is deployed, checked and left running for a few days before the next one starts.
Cloudflare's free plan sits in front of every domain (Proofrix `docs/VPS_DEPLOY_PLAN.md` §0 explains why); all the domains
are already managed in Cloudflare.

## 1. Layout on the server

All five are git clones side by side in `/opt/apps/` (short names without spaces; owned by the `deploy` account,
mode 750). Code arrives with `git pull --ff-only` through a read-only GitHub deploy key per repo, and one command
manages all of them: `app <project> update | rollback | ps | logs | shell` (Proofrix `deploy/vps/app`, settings
`/etc/proofrix/apps.conf`; plan `docs/VPS_DEPLOY_PLAN.md`, commands `docs/VPS_RUNBOOK.md`).

```
/opt/apps/
├── proofrix/      Caddy (the only public entry) + Proofrix web + API
├── typingyatra/   Typing Yatra app (Next.js, site + API) + nightly Atlas backup + clean-up scheduler
├── caldoria/      Caldoria web + docintel (OCR) + Redis          (later)
├── webpatrolz/    WebPatrolz web + auth + core (+ Chromium worker) + Postgres + Redis + nightly pg_dump
└── marketai/      Market AI web + API + worker + Redis           (added last)
```
On a PC the folders keep their long names; nothing depends on the folder name (Compose project names are fixed).

```
Internet ──► Cloudflare ──► :80 / :443 ──► Caddy (Proofrix stack, the ONLY container with host ports)
                                             │  Docker network "edge" (external, created once)
                                             ├── proofrix.com           → proofrix-web:80, proofrix-backend:5301 (Proofrix's own network)
                                             ├── TYPINGYATRA_(STAGING_)DOMAIN → typingyatra-web:3000
                                             ├── CALDORIA_DOMAIN        → caldoria-web:3000
                                             ├── WEBPATROLZ_DOMAIN      → webpatrolz-core:5002 (/socket.io)
                                             │                            webpatrolz-web:3000 (everything else)
                                             └── MARKETAI_DOMAIN        → marketai-api:7000 (/api /uploads /l /t /f /socket.io)
                                                                          marketai-web:3000 (everything else)
Private to each project: Proofrix → MongoDB (external) · Typing Yatra → MongoDB Atlas (external), backup, scheduler
                         Caldoria → docintel, redis, Neon · Market AI → redis, worker, Neon
                         WebPatrolz → postgres (LOCAL, primary), redis, auth-service, worker, seo-nlp, backup
```

## 2. The rules (never break these)

1. **Only Proofrix's Caddy publishes host ports** (80/tcp, 443/tcp, 443/udp). No other container on this server has
   a `ports:` entry, not even `127.0.0.1:…`. On the VPS, Typing Yatra, Caldoria, WebPatrolz and Market AI start with their VPS
   overlay file, which removes every port (`ports: !reset []`). Docker-published ports skip the UFW firewall, so a
   stray `"6379:6379"` puts a database on the internet. `audit.sh` fails if any other container has a host port.
2. **Caddy reaches other containers only by their unique edge aliases** (table below). Never by a plain service name
   like `app`, `web`, `api`, `backend` or `redis`: several projects have a `web` and a `redis`, and Docker DNS would
   answer with either.
3. **Only web-facing containers join `edge`.** Redis, Postgres, docintel, workers, backup and scheduler containers stay
   on their own project network. (WebPatrolz's core-service joins `edge` only so Caddy can reach its Socket.IO path.)
4. **Every container has a memory limit and log rotation** (section 4). A new container must get both.
5. **The server is hardened once, with Proofrix's `deploy/vps/harden.sh`.** Caldoria's `deploy/harden.sh` refuses
   to run here (it would rewrite SSH, UFW and Docker settings differently). Typing Yatra's own Caddy (profile
   `proxy`) never runs here; its VPS overlay disables it. `harden.sh` also creates the `edge` network.
6. **These stay off this server:** Proofrix's runner box (needs the Docker socket: a container escape would reach every
   project), Judge0 (4–8 GB of its own) and LiveKit (CPU- and bandwidth-heavy). Give each its own small VPS.
7. **Build one project at a time.** A Next.js build needs 2–4 GB of RAM for a few minutes. Running two at once can
   push the server into swap while the live sites are running. `app` takes a lock.
8. **Fixed Compose project names**, so containers, volumes and networks never collide: `proofrix`, `typingyatra`,
   `caldoria`, `webpatrolz`, `marketaipro`. Never change them: the volume names (and the backups) depend on them.
9. **On the VPS use only the VPS commands:** Proofrix `stack:prod:*`, the others `stack:vps:*`. Never the PC commands
   (`docker:up`, `stack:up`), which publish ports and skip the `edge` network.

## 3. Port and name registry

### On the VPS

| Project | Compose project | Service | Listens on (inside) | Edge alias | Host port |
|---|---|---|---|---|---|
| Proofrix | `proofrix` | caddy | 80, 443 | (is the edge) | **80/tcp, 443/tcp, 443/udp** |
| Proofrix | `proofrix` | web (nginx) | 80 | `proofrix-web` (own network only) | none |
| Proofrix | `proofrix` | backend (API) | 5301 | `proofrix-backend` (own network only) | none |
| Proofrix | `proofrix` | ntfy (optional profile) | 80 | none | none |
| Typing Yatra | `typingyatra` | app (Next.js, site + API) | 3000 | `typingyatra-web` | none |
| Typing Yatra | `typingyatra` | backup (mongodump loop) | none | not on edge | none |
| Typing Yatra | `typingyatra` | scheduler (daily clean-up call) | none | not on edge | none |
| Typing Yatra | `typingyatra` | caddy (profile `proxy`) | — | **never started on the VPS** | none |
| Caldoria | `caldoria` | web (Next.js) | 3000 | `caldoria-web` | none |
| Caldoria | `caldoria` | docintel (Python OCR) | 8090 | not on edge | none |
| Caldoria | `caldoria` | redis | 6379 | not on edge | none |
| WebPatrolz | `webpatrolz` | web (Next.js; /api via rewrites) | 3000 | `webpatrolz-web` | none |
| WebPatrolz | `webpatrolz` | core-service (API + Socket.IO) | 5002 | `webpatrolz-core` (only /socket.io routed) | none |
| WebPatrolz | `webpatrolz` | auth-service | 5001 | not on edge | none |
| WebPatrolz | `webpatrolz` | worker (Chromium checks) | none | not on edge | none |
| WebPatrolz | `webpatrolz` | seo-nlp-service (optional) | 5003 | not on edge | none |
| WebPatrolz | `webpatrolz` | postgres (primary DB) | 5432 | not on edge | none |
| WebPatrolz | `webpatrolz` | redis | 6379 | not on edge | none |
| WebPatrolz | `webpatrolz` | backup (pg_dump loop) | none | not on edge | none |
| Market AI | `marketaipro` | web (Next.js) | 3000 | `marketai-web` | none |
| Market AI | `marketaipro` | api (Express + Socket.IO) | 7000 | `marketai-api` | none |
| Market AI | `marketaipro` | worker (BullMQ) | none | not on edge | none |
| Market AI | `marketaipro` | redis | 6379 | not on edge | none |

Containers can all use the same *inside* port (three use 3000, two use 6379): every container has its own network
address, so inside ports never clash. Only **host** ports can clash, and on the VPS only Caddy has any.

Open on the server firewall: SSH (22, or your `--ssh-port`), 80, 443/tcp, 443/udp (80/443 only from Cloudflare with
`--cloudflare-only`). Nothing else. Check with `sudo ss -tlnp` (expect only sshd and docker-proxy/Caddy on 80/443)
and `docker ps --format '{{.Names}}\t{{.Ports}}'` (only the `proofrix-caddy-1` line shows ports).

### On a development PC (no VPS overlay)

Host ports are bound to `127.0.0.1` only, so they are never reachable from the network.

| Project | Host ports | Change with |
|---|---|---|
| Proofrix | web 5371 (`docker-compose.yml`); dev servers: API 5301, runner 5390 | `docker-compose.yml`, backend `.env` |
| Typing Yatra | Docker: 3200 (`npm run docker:up`); `npm run dev`: 3000 | `WEB_PORT` in `.env` |
| Caldoria | web 3000 | `WEB_PORT` in `.env` |
| WebPatrolz | web 3400 (`npm run dev:web` too), auth 5401, core 5402, Redis 6479, Postgres 5442 (`npm run dev:*` servers: auth 5001, core 5002) | root `.env`: `WEB_PORT`, `AUTH_HOST_PORT`, `CORE_HOST_PORT`, `REDIS_HOST_PORT`, `PG_PORT` |
| Market AI | web 3000, API 7000, Redis 6379 | `WEB_PORT`, `API_PORT`, `REDIS_PORT` in `infra/.env` |

Caldoria and Market AI both default to 3000. To run both stacks on one PC, set `WEB_PORT=3100` in Market AI's
`infra/.env`. Typing Yatra's Docker stack uses 3200 and WebPatrolz uses 3400/5401/5402/5442/6479, so neither clashes with anyone.

### Reserved names (keep them unique when adding anything)

| Thing | Names in use |
|---|---|
| Docker networks | `edge` (shared, external), `proofrix_default`, `typingyatra_default`, `caldoria_default`, `webpatrolz_default`, `marketaipro_default` |
| Docker volumes | `proofrix_caddy_data`, `proofrix_caddy_config`, `proofrix_media`, `proofrix_files`, `proofrix_ntfy_data`, `typingyatra_caddy_data` (PC/own server only), `caldoria_uploads`, `caldoria_backups`, `webpatrolz_pg_data`, `webpatrolz_redis_data`, `marketaipro_redis-data`, `marketaipro_uploads` |
| Bind folders | Typing Yatra `/opt/apps/typingyatra/backups` (its nightly Atlas dumps, git-ignored); WebPatrolz `/opt/apps/webpatrolz/backups` (nightly pg_dump, git-ignored) |
| Edge aliases | `proofrix-web`, `proofrix-backend`, `typingyatra-web`, `caldoria-web`, `webpatrolz-web`, `webpatrolz-core`, `marketai-web`, `marketai-api` (new ones: `<project>-<service>`) |
| Images | `proofrix-*`, `typingyatra-app`, `caldoria-*`, `webpatrolz/*` (auth-service, core-service, worker, web, seo-nlp-service), `marketaipro/api`, `marketaipro/web` |
| Caddy site files | Proofrix `deploy/sites/typingyatra-staging.caddy`, `typingyatra.caddy`, `caldoria.caddy`, `webpatrolz.caddy`, `marketai.caddy` (copies of the `.example` files) |
| Caddy access logs | Proofrix `deploy/logs/access.log`, `typingyatra-access.log`, `caldoria-access.log`, `webpatrolz-access.log`, `marketai-access.log` (fail2ban reads `*access.log`) |
| Cloudflare origin certs | Proofrix `deploy/certs/origin.*` (Proofrix), `typingyatra-origin.*`, `caldoria-origin.*`, `webpatrolz-origin.*`, `marketai-origin.*` (one per zone; the origin-pull CA file is shared) |
| Domain settings | Proofrix root `.env`: `DOMAIN`, `TYPINGYATRA_DOMAIN`, `TYPINGYATRA_STAGING_DOMAIN`, `CALDORIA_DOMAIN`, `WEBPATROLZ_DOMAIN`, `MARKETAI_DOMAIN` |
| Server folders/units | `/opt/apps/{proofrix,typingyatra,caldoria,webpatrolz,marketai}` (owner `deploy`), `/etc/proofrix/` (alerts, backup settings, `apps.conf`, `SHARED_VPS` marker), `/var/backups/proofrix/`, `/var/lib/proofrix-apps/` (deployed commits), systemd `proofrix-*` timers, `/usr/local/bin/app` |
| Accounts | `ubuntu` (admin, SSH key, sudo; NOT in the docker group), `deploy` (owns `/opt/apps`, only docker-group member, no password, no SSH) |
| GitHub deploy keys | `~deploy/.ssh/gh_<project>`, SSH aliases `github-proofrix`, `github-typingyatra`, `github-caldoria`, `github-webpatrolz`, `github-marketai` (read-only, one per repo) |
| Redis | each project has its OWN Redis container; never point two projects at the same Redis |

## 4. Memory and CPU budget (12 GB / 6 vCores)

| Container | Limit | Setting |
|---|---|---|
| Proofrix caddy | 256 MB | fixed in `docker-compose.prod.yml` |
| Proofrix backend | 1 GB | `API_MEM_LIMIT` (Proofrix root `.env`) |
| Proofrix web | 256 MB | `WEB_MEM_LIMIT` |
| Typing Yatra app | 768 MB | `TY_APP_MEM` (Typing Yatra `.env`) |
| Typing Yatra backup | 384 MB (busy a few minutes a night) | `TY_BACKUP_MEM` |
| Typing Yatra scheduler | 64 MB | fixed |
| Caldoria web | 1 GB | `CALDORIA_WEB_MEM` (Caldoria `.env`) |
| Caldoria docintel | 1 GB, **2 CPUs** | `CALDORIA_DOCINTEL_MEM`, `DOCINTEL_CPUS` |
| Caldoria redis | 256 MB (data capped at 128 MB, LRU) | `CALDORIA_REDIS_MEM` |
| WebPatrolz postgres | 512 MB | `WP_PG_MEM` (WebPatrolz root `.env`) |
| WebPatrolz redis | 256 MB (data capped at 200 MB, noeviction) | `WP_REDIS_MEM`, `WP_REDIS_MAXMEMORY` |
| WebPatrolz auth-service | 384 MB | `WP_AUTH_MEM` |
| WebPatrolz core-service | 1 GB | `WP_CORE_MEM` |
| WebPatrolz worker (Chromium) | 1 GB | `WP_WORKER_MEM`, `WP_WORKER_REPLICAS` (1) |
| WebPatrolz web | 512 MB | `WP_WEB_MEM` |
| WebPatrolz seo-nlp (optional) | 256 MB | `WP_NLP_MEM` (stop it to save memory; Node fallback) |
| WebPatrolz backup | 256 MB (busy a few minutes a night) | `WP_BACKUP_MEM` |
| Market AI api | 1 GB | `MAI_API_MEM` (Market AI `infra/.env`) |
| Market AI worker | 1 GB | `MAI_WORKER_MEM` |
| Market AI web | 768 MB | `MAI_WEB_MEM` |
| Market AI redis | 512 MB (data capped at 256 MB, noeviction) | `MAI_REDIS_MEM`, `MAI_REDIS_MAXMEMORY` |
| **All limits together** | **≈ 12.5 GB with WebPatrolz (≈ 8.3 GB without)** | over the 12 GB RAM: fine while traffic is small, because limits are ceilings, not reservations |

**WebPatrolz pushes the total over the ~9 GB guideline** (owner's choice: full stack with a local Postgres). Real
use stays far lower at first (all five ≈ 4–5 GB), but watch `docker stats` weekly and **upgrade to VPS-4 (24 GB)
before Market AI Pro goes live** (section 9). Quick savings if memory gets tight: stop WebPatrolz's seo-nlp-service
(−256 MB, Node fallback), lower `WP_CORE_MEM` to 768m.

Limits are ceilings, not reservations: with few users the whole server uses about 2–3 GB. If a container is
killed for memory (`docker inspect <name> --format '{{.State.OOMKilled}}'`), raise its limit in its `.env`. Keep the
total under about 9 GB. `harden.sh swap` adds a 4 GB swap file as a cushion for builds. When Market AI Pro grows
(it is expected to get big), check `docker stats` before adding it and plan the upgrade in section 9. With WebPatrolz
on the server, the upgrade is no longer optional before Market AI Pro.

Log rotation: every service sets `json-file`, 20 MB × 5 files. `harden.sh` also makes that the Docker default in
`/etc/docker/daemon.json`. Disk: clean the build cache monthly with `docker builder prune -af --filter until=168h`
and `docker image prune -f`.

## 5. First start (in this order)

Full commands: Proofrix `docs/VPS_RUNBOOK.md`. In short:

```bash
# 0. once per server, as root: hardening, firewall, Docker (from Docker's repo), the deploy account, the edge network
sudo bash harden.sh --user ubuntu packages time swap sysctl journald      # then: ssh (test a 2nd login!), then:
sudo bash harden.sh --user ubuntu --cloudflare-only firewall docker appuser fail2ban audit

# 1. Proofrix (owns Caddy)
sudo bash github-key.sh proofrix  &&  sudo -u deploy git clone git@github-proofrix:Elvoroz-Tech/Proofrix.git /opt/apps/proofrix
app proofrix shell   # npm run env:setup, edit .env + backend/.env, npm run env:check, exit
app proofrix update  # build + start + health check
sudo bash /opt/apps/proofrix/deploy/vps/install-alerts.sh               # alerts + nightly backup timer

# 2. Typing Yatra (staging first; the live domain stays on Vercel until stage 2 — runbook §13)
sudo bash /opt/apps/proofrix/deploy/vps/github-key.sh typingyatra && sudo -u deploy git clone git@github-typingyatra:Elvoroz-Tech/Typing-Hub.git /opt/apps/typingyatra
app typingyatra shell   # npm run env:setup; .env: NEXT_PUBLIC_SITE_URL=https://staging.typingyatra.online, staging DB, test keys
app typingyatra update  # its stack:vps:up (no ports, joins edge)
app proofrix shell      # cp deploy/sites/typingyatra-staging.caddy.example deploy/sites/typingyatra-staging.caddy
                        # npm run stack:prod:caddy-validate && npm run stack:prod:caddy-reload; exit
# NOT `app proofrix update` for a new site file: Compose does not recreate an unchanged Caddy container, so it would
# keep the old configuration (found 4 Dec 2026). caddy-reload is graceful; a bad config is refused and the old one kept.

# 3. Caldoria (later): the same with caldoria (APP_URL=https://caldoria.org, TRUST_PROXY=true, Neon URLs;
#    first time npm run stack:migrate; deploy/sites/caldoria.caddy)
# 4. WebPatrolz: github-key.sh webpatrolz; clone to /opt/apps/webpatrolz; app webpatrolz shell → npm run env:init
#    (generates POSTGRES_PASSWORD/REDIS_PASSWORD), set CLIENT_URL/SOCKET_CORS_ORIGIN=https://webpatrolz.world,
#    TRUST_PROXY=3, TRUST_CF_HEADER=true in both service .env files; npm run stack:vps:up; npm run stack:vps:migrate;
#    Proofrix: WEBPATROLZ_DOMAIN in root .env, deploy/certs/webpatrolz-origin.*, cp deploy/sites/webpatrolz.caddy.example
#    deploy/sites/webpatrolz.caddy; npm run stack:prod:up (new env value) — WebPatrolz docs/DEPLOY_SHARED_VPS.md
# 5. Market AI Pro (last): the same with marketai (infra/.env; WEB_URL=https://<market domain>, NEXT_PUBLIC_SOCKET_URL empty;
#    root .env MARKETAI_DOMAIN; deploy/sites/marketai.caddy)
```

Point each domain's DNS at the VPS (Proxied in Cloudflare) and put its Cloudflare Origin certificate in
`deploy/certs/<name>-origin.pem/.key` **before** enabling its site file: in Cloudflare mode Caddy refuses to start
without the files. Use `stack:prod:up` after changing the root `.env` (a plain Caddy reload does not see new
environment values). Use `stack:prod:caddy-reload` after editing only a `.caddy` file.

If Proofrix's stack is down, the other projects keep running but are unreachable (Caddy is the front door).
`npm run stack:prod:down` never touches the other projects.

## 6. Updates

| Project | Command (on the VPS) |
|---|---|
| Proofrix | `app proofrix update` (git pull --ff-only + `npm run stack:prod:up` + health check); `app proofrix rollback` |
| Typing Yatra | `app typingyatra update` (its `stack:vps:up`); `app typingyatra rollback` |
| Caldoria | `app caldoria update` (its `stack:vps:up`; then `npm run stack:migrate` in `app caldoria shell` if the release notes say so) |
| WebPatrolz | `app webpatrolz update` (its `stack:vps:up`); then `npm run stack:vps:migrate` in `app webpatrolz shell` when the release has a new Prisma migration |
| Market AI | `app marketai update` |

Never run the PC commands on the VPS (rule 9). Building in CI and pulling images is the better path once releases
get frequent (Market AI Pro will need it first).

## 7. Backups

- Databases are online: Proofrix → MongoDB (dumped nightly by `backup.sh`), Typing Yatra → MongoDB Atlas (dumped
  nightly by its own `backup` container into `/opt/apps/typingyatra/backups`), Caldoria and Market AI → Neon (turn on
  point-in-time restore; Caldoria's own nightly `pg_dump` job also runs), WebPatrolz → LOCAL Postgres (its own `backup`
  container: nightly `pg_dump` into `/opt/apps/webpatrolz/backups`, 7 daily + 4 weekly, and an essential-data copy to
  its own Neon free project every 1–2 days; WebPatrolz `docs/DATABASE.md`).
- Proofrix's `deploy/vps/backup.sh` (nightly, encrypted) also copies the upload volumes of the other projects,
  Typing Yatra's, Caldoria's and WebPatrolz's newest dumps (last 26 hours), the enabled Caddy site files and the
  `.env` files of Typing Yatra, Caldoria, WebPatrolz and Market AI. Restore: Proofrix `docs/BACKUP_RESTORE.md`.
- OVH's included VPS backup keeps only the last 24 hours. Set `BACKUP_RCLONE_REMOTE` (Cloudflare R2, free 10 GB) in
  `/etc/proofrix/alerts.env` for a real off-site copy.

## 8. Adding something new later (checklist)

- [ ] New container → unique service purpose, `mem_limit`, `pids_limit`, log rotation, `no-new-privileges`; add it to section 4.
- [ ] Needs to be public → join `edge` with alias `<project>-<service>`, add the route in a Proofrix `deploy/sites/*.caddy`
      file. **No `ports:`.**
- [ ] New volume → it gets the project prefix automatically; add it to `BACKUP_VOLUMES` if it holds user files.
- [ ] New domain → Proofrix root `.env` key `<PROJECT>_DOMAIN`, pass it to the caddy service in `docker-compose.prod.yml`,
      a Cloudflare Origin certificate `deploy/certs/<project>-origin.*`, an access log `<project>-access.log` (harden.sh fail2ban step).
- [ ] New project → a line in `/etc/proofrix/apps.conf` (and `deploy/vps/apps.conf.example`), a deploy key
      (`github-key.sh <project>`), a VPS overlay file without ports, and the tables above.
- [ ] Background jobs that need many CPUs or GBs (OCR, video, AI models, code runners) → CPU limit (`cpus:`), or their own server.
- [ ] Update the tables above and copy this file to all the projects.

## 9. Upgrading the server

When `docker stats` shows memory regularly above ~9 GB, or CPU regularly above ~70%: upgrade in place to OVH VPS-4
(1-click, data kept, cannot be undone), or move one project to its own VPS (Market AI Pro is the likely first one).
Moving is easy because each project is already isolated: copy its folder, `.env` and volumes, run it with its own
Caddy, and change DNS.
