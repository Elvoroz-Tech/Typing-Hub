# 15 · VPS deployment with Docker + nightly backups

The database stays **online on MongoDB Atlas**, the same as on Vercel. The VPS runs only the app and keeps compressed
backups, so the disk doesn't fill up with a live database.

Typing Yatra runs on the **shared OVH VPS** together with Proofrix, Caldoria and Market AI Pro. The rules for that
server (ports, names, memory, one build at a time) are in [`SHARED_SERVER.md`](SHARED_SERVER.md), which is the same
file in all four projects. The server commands (`app`, Caddy sites, certificates, firewall, alerts) live in Proofrix's
`docs/VPS_RUNBOOK.md` (§13 is this site). What was actually done, step by step, is logged in
[`FIRST_VPS_DEPLOYMENT.md`](FIRST_VPS_DEPLOYMENT.md) — **its "Open reminders" table lists the things still to do after
go-live** (Atlas `0.0.0.0/0`, a separate MongoDB account, the private repo, retiring Vercel).

## Stack

| Service | Image | Role | Shared VPS | PC / own server |
|---|---|---|---|---|
| `app` | `typingyatra-app` (built from `Dockerfile`) | Next.js standalone server, non-root, read-only FS, no Linux capabilities, health-checked (`/api/health`) | no ports; on network `edge` as **`typingyatra-web:3000`** | `127.0.0.1:${WEB_PORT:-3200}` |
| `backup` | `mongo:7` | `scripts/backup/backup-loop.sh`: nightly `mongodump` of Atlas → `./backups` | same | same |
| `scheduler` | `alpine:3.20` | `scripts/backup/cleanup-loop.sh`: calls `http://app:3000/api/cron/cleanup` daily at 03:00 IST with `CRON_SECRET` (replaces Vercel Cron); BusyBox `wget`, installs nothing, no Linux capabilities | same | same |
| `caddy` (profile `proxy`) | `caddy:2` | This project's own HTTPS on 80/443 for `SITE_DOMAIN` | **never** (Proofrix's Caddy is the front door) | optional |

Compose project name is fixed: `name: typingyatra` (containers, networks and volumes are `typingyatra_*`). Every
service has a memory limit (`TY_APP_MEM` 768m, `TY_BACKUP_MEM` 384m, scheduler 64m), a process limit, log rotation
(20 MB × 5) and `no-new-privileges`; `app` and `scheduler` also `cap_drop: ALL`. (`backup` keeps the defaults: it runs
as root inside the container to write `./backups`.)

Files:
- `docker-compose.yml`: the stack (PC and own-server mode, host port 3200 on 127.0.0.1).
- `docker-compose.vps.yml`: the shared-server overlay. Removes every host port (`ports: !reset []`), puts `app` on the
  external `edge` network with alias `typingyatra-web`, and stops the `caddy` service from ever starting. Needs Docker
  Compose 2.24+.
- `tests/deploy-config.test.ts`: fails if a `NEXT_PUBLIC_*` value the code reads is not passed to the Docker build, if
  `.env.example` lacks a variable, if a secret becomes a build arg, or if the capability / backup / CSP rules break.

### Build-time values (`NEXT_PUBLIC_*` and two switches)

`NEXT_PUBLIC_*` values are compiled into the site. Docker Compose reads them from `.env` and passes them as build args
(`docker-compose.yml` → `build.args`, `Dockerfile` → `ARG`). Also passed: `AI_MODE` and `PAYMENT_PROVIDER` (both read by
`next.config.ts`). **Secrets are never build args** — a build arg is stored in the image history — so the build cannot
see the AI keys: on the VPS set **`NEXT_PUBLIC_AI_AVAILABLE=1`** when `ANTHROPIC_API_KEY` (or OpenAI) is set, otherwise
the browser hides AI features (doc 21).

After changing any build-time value: `app typingyatra update` (it rebuilds even when git has nothing new). After
changing a server-only value (keys, secrets, database link): `app typingyatra compose up -d app` (recreates the
container). **`app typingyatra restart` keeps the old values** (Proofrix lesson 7).

## Shared OVH VPS (the real deployment)

On the server the project is a git clone in `/opt/apps/typingyatra` (owner `deploy`), pulled from
`github.com/Elvoroz-Tech/Typing-Hub` with a read-only deploy key, and managed by Proofrix's `app` command (run as
`ubuntu`; it acts as `deploy`):

```bash
app typingyatra update      # git pull --ff-only → npm run stack:vps:up → health check → record the commit
app typingyatra rollback    # back to the last commit that passed the health check
app typingyatra ps          # app (healthy), backup, scheduler — and no PORTS column
app typingyatra logs app    # or backup / scheduler   (TAIL=300 app typingyatra logs app)
app typingyatra compose up -d app   # recreate after a server-only .env change
app typingyatra shell       # a shell as `deploy` in the folder (nano .env, npm run …); `exit` to leave
```

| Command (inside the folder) | What it does |
|---|---|
| `npm run stack:vps:up` | env:setup, creates the `edge` network if missing, builds and starts with the overlay (no ports) |
| `npm run stack:vps:pull` | `git pull --ff-only` + `stack:vps:up` (the `app` command does this for you) |
| `npm run stack:vps:config` | Checks the merged Compose file (`CONFIG-OK`) |
| `npm run stack:vps:ps` / `stack:vps:logs` / `stack:vps:down` | Status / follow logs / stop this project only |
| `npm run stack:vps:backup-now` | One database backup now |

**Never run `docker:up` or `docker:up:proxy` on the shared server:** they publish ports, and the proxy profile would
fight Proofrix's Caddy for 80/443.

The domain is routed by Proofrix's Caddy (a site file in Proofrix `deploy/sites/`; the domain names are defaults in
Proofrix `docker-compose.prod.yml`, so Proofrix's `.env` needs no change):

| Stage | Proofrix site file | Certificate (Proofrix `deploy/certs/`) | This project's `.env` |
|---|---|---|---|
| 1. Test on the VPS while the live site stays on Vercel | `typingyatra-staging.caddy` (adds `X-Robots-Tag: noindex, nofollow`) | `typingyatra-origin.pem/.key` (Origin CA for `typingyatra.online, *.typingyatra.online`) | `NEXT_PUBLIC_SITE_URL=https://staging.typingyatra.online` |
| 2. Go live (move the domain) | `typingyatra.caddy` (apex + `www` → apex redirect); remove the staging file | same certificate | `NEXT_PUBLIC_SITE_URL=https://typingyatra.online` |

Values are never checked by printing them. To see whether one is set: `grep -c '^MONGODB_URI=mongodb' .env` (prints
1 or 0), or inside the container `app typingyatra exec app sh -c 'test -n "$CRON_SECRET" && echo "set (${#CRON_SECRET})" || echo EMPTY'`.

### Cloudflare zone `typingyatra.online` (once, before stage 1)

1. DNS: **leave the apex and `www` records (Vercel) exactly as they are, DNS only (grey)**. Add `A staging →
   15.235.199.103` and `AAAA staging → 2402:1f00:8000:800::16b1`, both **Proxied** (orange). Leave the email records
   (`em8418`, `s1/s2._domainkey`, MX, the one `_dmarc`, SPF) and the Google/Yandex TXT records untouched.
2. SSL/TLS → **Full (strict)** (only affects proxied names; Vercel is not affected).
3. SSL/TLS → Edge Certificates: **Minimum TLS Version 1.2**, TLS 1.3 on, Always Use HTTPS on.
4. SSL/TLS → Origin Server → **Create certificate** for `typingyatra.online, *.typingyatra.online`, 15 years, RSA.
   The private key is shown once: paste it straight into the server (`nano`) and keep a copy in the password manager.
5. SSL/TLS → Origin Server → **Authenticated Origin Pulls → On for this zone** (Proofrix's Caddy requires Cloudflare's
   client certificate; without it every request fails). It is switched per zone.
6. Security → **Bot Fight Mode → Off** (it breaks APIs and webhooks).

### Stage 1: test on `staging.typingyatra.online` (ads and payments switched on)

`.env` on the VPS (mode 600; `npm run env:setup` creates it and fills the `[auto]` secrets):

| Key | Staging value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://staging.typingyatra.online` |
| `NEXT_PUBLIC_ENABLE_ADS`, `NEXT_PUBLIC_ENABLE_PAID_PLANS` | `true` (allowed on the VPS, not on Vercel Hobby) |
| `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN` | `true`, plus the redirect URI `https://staging.typingyatra.online/api/user/auth/google/callback` in Google Cloud (keep the live one) |
| `NEXT_PUBLIC_GOOGLE_TAG_ID`, `NEXT_PUBLIC_CF_BEACON_TOKEN` | the real values (owner's choice; filter staging in GA by hostname) |
| `NEXT_PUBLIC_APP_DESCRIPTION`, `_TAGLINE`, `_GOOGLE_SITE_VERIFICATION`, `_BING_SITE_VERIFICATION` | **empty** (as on Vercel) |
| other `NEXT_PUBLIC_*` | as on Vercel |
| `NEXT_PUBLIC_AI_AVAILABLE` | `1` (an Anthropic key is set) |
| `MONGODB_URI` | same cluster, database **`TypingYatra_staging`** (never the live `TypingYatra`) |
| `DB_COLLECTION_PREFIX` | `TypingYatra` — exactly as on Vercel (the live data's prefix) |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ADMIN_SECRET`, `CRON_SECRET`, `CERT_SIGNING_SECRET` | the **new** ones `env:setup` generated |
| `ADMIN_BOOTSTRAP_KEY` | generated; emptied after the first admin (doc 03) |
| `EMAIL_PROVIDER` + Twilio keys, `EMAIL_FROM*`, `CONTACT_EMAIL`, Cloudinary, Google, AI keys and limits | as on Vercel |
| `PAYMENT_PROVIDER` / `RAZORPAY_*` | `razorpay`, **live keys** (owner's decision). The live webhook can only be added after Razorpay verifies the live site, so on staging subscriptions rely on the status sync (v2.7.0). Test with your own account only and cancel/refund in the Razorpay dashboard: staging users and subscriptions are not moved to the live database |
| `TRUSTED_PROXY_HOPS` / `TRUST_CLOUDFLARE` | `1` / `false` |
| `TY_APP_MEM` / `TY_BACKUP_MEM` / `BACKUP_TIME` | `768m` / `384m` / `02:30` |

Atlas → Network Access must allow the VPS (`15.235.199.103/32`, or the existing `0.0.0.0/0` until reminder R1). The
staging database is created automatically on the first write.

Then: `app typingyatra update` (first build 3–6 minutes), `app typingyatra ps`, Proofrix `audit.sh`, the header checks
and the test list in `FIRST_VPS_DEPLOYMENT.md`.

Ads: AdSense reviews and approves the **apex domain**, and approved sites can show ads on their subdomains. Until then
the site shows its own ads (Reforix creatives, doc 12). AdSense needs its hosts added to the CSP (doc 05) first.

### Stage 2: move the live domain from Vercel

**Before:** copy these from Vercel (Settings → Environment Variables → Production) into the password manager,
**exactly**: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ADMIN_SECRET`, `CRON_SECRET` and **`CERT_SIGNING_SECRET` (it exists
on Vercel)**. Certificates are signed with `CERT_SIGNING_SECRET` (doc 32): a different value makes every certificate
already issued show as *tampered*; different JWT secrets sign everyone out. Take a fresh database backup just before.

**`JWT_ADMIN_SECRET` also encrypts every admin's 2FA key** (`src/lib/server/totp.ts`). Changing it makes every
authenticator code fail ("incorrect or already used"). Keep the value the admins set up 2FA with; if it has to change,
every admin must set up 2FA again. On 4 Dec 2026 the live database had no admins, so the staging value was kept.

**Check the live data first** (4 Dec 2026 lesson): before switching, list what the live database actually holds
(names and counts only — doc FIRST_VPS_DEPLOYMENT step 11). An almost empty dump (a few KB) means the link points at
the wrong database.

1. `.env`: `NEXT_PUBLIC_SITE_URL=https://typingyatra.online`; `MONGODB_URI` → the **live** database `TypingYatra`; the
   five secrets above pasted over the staging ones; `npm run env:check`.
2. Proofrix: `cp deploy/sites/typingyatra.caddy.example deploy/sites/typingyatra.caddy`, delete
   `typingyatra-staging.caddy`, `npm run stack:prod:caddy-validate && npm run stack:prod:caddy-reload` (not
   `app proofrix update`: an unchanged Caddy container is not recreated, so it would keep the old sites); health URL in
   `/etc/proofrix/apps.conf` → `https://typingyatra.online/api/health`.
3. Cloudflare DNS: apex and `www` → `A 15.235.199.103` / `AAAA 2402:1f00:8000:800::16b1` (`www` may be a CNAME to
   `typingyatra.online`), all **Proxied**; delete the `staging` records.
4. `app typingyatra update` (rebuild with the real URL).
5. Checks: an existing account signs in; an **old certificate** on `/verify` is valid; a small live payment (then
   refund); SEO checks below; SSL Labs and securityheaders.com; direct-IP request times out; `/.env` → 404.
6. Razorpay: add the live webhook `https://typingyatra.online/api/subscription/razorpay-webhook` once the site is
   verified; secret → `RAZORPAY_WEBHOOK_SECRET`; `app typingyatra compose up -d app`.
7. **Rollback in the first days:** point the apex and `www` back to Vercel's CNAME (DNS only) — the Vercel copy works as
   long as it is not deleted.
8. After a stable week: Vercel → remove the domains, then delete the project; Atlas: delete `0.0.0.0/0` (reminder R1);
   make the GitHub repo private (R5).

### SEO: what must stay the same

Search engines index **URLs**, not servers: same domain + same URLs + same content = no ranking loss.

1. **Verification survives:** Google and Yandex are verified by DNS TXT records and Bing by import from Search Console;
   none of them depends on the server.
2. **Same text:** description/tagline stay empty (built-in text), every other `NEXT_PUBLIC_*` copied from Vercel.
3. **`NEXT_PUBLIC_SITE_URL=https://typingyatra.online` at go-live, then rebuild.** Otherwise canonical links, the
   sitemap and Open Graph URLs point at staging. Check:
   `curl -s https://typingyatra.online/ | grep -o '<link rel="canonical"[^>]*>'`,
   `curl -s https://typingyatra.online/sitemap.xml | head -5` (only `https://typingyatra.online/…`, never "staging"),
   `curl -sI https://typingyatra.online | grep -i x-robots` (**nothing**; noindex is only on staging).
4. **Same URLs and redirects:** redirects live in `next.config.ts`; `www` → apex in Proofrix `typingyatra.caddy`;
   robots.txt, sitemap and `/indexnow.txt` come from the code. `vercel.json` only held the daily cron (now `scheduler`).
5. **No long downtime:** Cloudflare switches DNS almost instantly; staging is tested first.
6. **Retire the Vercel copy** after a stable week (its `*.vercel.app` address is a duplicate site).
7. After go-live: Search Console → URL Inspection → Test live URL (home page); Sitemaps → resubmit; watch Pages and
   Crawl stats for a week (a short crawl dip is normal, errors are not). Bing Webmaster and Yandex: resubmit the
   sitemap. Optionally `npm run seo:indexnow` (doc 13).

### Visitor IP behind the proxy

Proofrix's Caddy reads the real visitor address from `CF-Connecting-IP` (trusted only from Cloudflare's ranges) and
passes it as `X-Forwarded-For` / `X-Real-IP`. So keep `TRUSTED_PROXY_HOPS=1` and `TRUST_CLOUDFLARE=false`
(`src/lib/server/http.ts`). Rate limits and sign-in lockouts then apply per visitor, not to everyone at once.

### Lessons from the Proofrix deployment that apply here

| Situation | Do this |
|---|---|
| Changed a server-only `.env` value | `app typingyatra compose up -d app` — `restart` keeps the old environment |
| Changed a `NEXT_PUBLIC_*` value, `AI_MODE` or `PAYMENT_PROVIDER` | `app typingyatra update` (rebuild) |
| SSL Labs shows **B** | Cloudflare → Edge Certificates → Minimum TLS **1.2** |
| Every request fails with a TLS/handshake error, or Cloudflare shows **520** even for `/.env` and the site's access log stays empty | the zone's SSL settings: SSL/TLS → Overview → Configure → **Custom → Full (strict)** (new zones start on "Automatic"), and **Authenticated Origin Pulls On** for this zone (it is per zone). Seen 4 Dec 2026 |
| Twilio 400 "from.address domain … not valid or authorized" | Twilio → Email → Domains → **Verify Status**, wait a few minutes |
| Need to see whether a secret is set | print `set (length)` / `EMPTY`, never the value; never `bash -x` a script that reads secrets |
| `journalctl` shows "No entries" | `sudo journalctl …` |
| "typingyatra not answering" phone alert between the clone and the first good start | expected; clears once `/api/health` answers |
| Added, changed or removed a Proofrix site file (`deploy/sites/*.caddy`) | `app proofrix shell` → `npm run stack:prod:caddy-validate && npm run stack:prod:caddy-reload`. `app proofrix update` does **not** reload Caddy when its image and Caddyfile are unchanged |
| `KEY DOES NOT MATCH` / "No such file" after pasting a certificate | the file was not saved: in nano Ctrl+O, Enter, then Ctrl+X; check with `ls -l deploy/certs/typingyatra-origin.*` |

## PC or a server of its own

```bash
npm run env:setup             # creates .env (or adds missing keys); fill everything, ENABLE flags as wanted
npm run docker:up             # app + backup + scheduler on 127.0.0.1:3200 (WEB_PORT)
npm run docker:up:proxy       # same + this project's own Caddy HTTPS on 80/443 for SITE_DOMAIN
npm run docker:down           # stop everything
```
Port 3200 (not 3000) so it never clashes with Caldoria or Market AI Pro running on the same PC. `npm run dev` still
uses 3000 (Next.js picks the next free port if 3000 is busy).

## Backups

* **When:** every night at `BACKUP_TIME` (IST, default `02:30`).
* **What:** a full, gzip-compressed `mongodump --archive` of the whole database, which includes everything that changed that day, plus a `.sha256` checksum. It reads from a secondary when available, so production isn't slowed down.
* **How the link is passed:** `backup-once.sh` writes `MONGODB_URI` into a private config file inside the container (`mongodump --config`), deleted right after — never on the command line, where `ps` on the host would show it.
* **Where:** `./backups/typingyatra-YYYY-MM-DD_HHMM.archive.gz` (archives from before the rename are `typinghub-*` and are pruned the same way).
* **Disk safety:** files older than `BACKUP_RETENTION_DAYS` (default 14) are deleted, and if the folder grows beyond `BACKUP_MAX_GB` (default 5) the oldest are removed first.
* **Off the server:** on the shared VPS, Proofrix's nightly encrypted backup (07:45 IST) also copies this project's `.env` and its newest dump (last 26 hours), and sends them off-site with the rest (Proofrix `docs/BACKUP_RESTORE.md`).
* **Run one now:** `app typingyatra shell` → `npm run stack:vps:backup-now` (`npm run docker:backup-now` on a PC).
  Any one-off command in the `backup` service needs `--entrypoint bash` (its entrypoint is the nightly timer, which
  ignores the command and just waits for 02:30 — fixed in the npm scripts in v2.9.4; seen 4 Dec 2026).
* **Logs:** `app typingyatra logs backup` (or `docker compose logs backup`); files: `sudo ls -lh /opt/apps/typingyatra/backups`.

Why full nightly dumps instead of "only the changes"? Atlas shared tiers don't expose the oplog needed for true incremental backups, and compressed full dumps of a typing site's data are small. Each nightly file is a complete, independently restorable copy, so there's no chain to break.

## Restore
Restore into a **new or empty** database first and check it. The target link is typed into a hidden prompt, so it
never appears on screen, in the shell history or on a command line (`restore.sh` also passes it via a config file):
```bash
app typingyatra shell
read -rs -p "restore URI: " RESTORE_URI; echo; export RESTORE_URI
docker compose -f docker-compose.yml -f docker-compose.vps.yml run --rm -e RESTORE_URI --entrypoint bash backup \
  /scripts/restore.sh /backups/typingyatra-2026-12-01_0230.archive.gz
unset RESTORE_URI; exit
```
To overwrite the database in `.env` (careful): leave out `RESTORE_URI` and add `--drop` after the file name.

## Updating
Push to GitHub from your PC, then on the VPS: `app typingyatra update` (`app typingyatra rollback` if something is
wrong). On a PC or own server: `git pull --ff-only && npm run docker:up`.

## Ops scripts inside the container (v2.9.0)
`scripts/ops/` is copied into the image (Dockerfile). They talk to the running app on `127.0.0.1:3000` with the
container's own `CRON_SECRET` and print no secrets.
```bash
app typingyatra exec app node scripts/ops/store.mjs status   # paid side checklist (plans, add-ons, codes, keys set/EMPTY)
app typingyatra exec app node scripts/ops/store.mjs setup    # create what is missing (doc 12 "Store set-up")
```
On a PC with `npm run dev` running and `CRON_SECRET` exported: `npm run store:status` / `npm run store:setup`.

## Not verified in the build environment
Checked: `docker compose … config` for both file sets (no host ports on the shared VPS, `edge` alias present, Caddy
never starts there, `cap_drop` on app and scheduler), a production standalone `next build`, the tests. **Not** checked:
Docker images were not built or run (no Docker daemon in the build environment), and nothing ran on the real server.
After the first start check `app typingyatra ps`, `/api/health`, `app typingyatra logs scheduler` after 03:00 IST
("cleanup call OK"), `app typingyatra logs backup` after the first night, the visitor IP seen by rate limits, the image
optimizer and the service worker behind Cloudflare, and the CSP with Google Analytics on the real domain.
