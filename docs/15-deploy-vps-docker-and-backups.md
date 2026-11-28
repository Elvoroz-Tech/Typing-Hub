# 15 · VPS deployment with Docker + nightly backups

The database stays **online on MongoDB Atlas** — the same as on Vercel. The VPS runs only the app and keeps compressed backups, so the disk doesn't fill up with a live database.

## Stack (`docker-compose.yml`)
| Service | Image | Role |
|---|---|---|
| `app` | built from `Dockerfile` | Next.js standalone server on `127.0.0.1:3000`, non-root, read-only FS, health-checked |
| `backup` | `mongo:7` | Runs `scripts/backup/backup-loop.sh`: nightly `mongodump` of Atlas → `./backups` |
| `scheduler` | `alpine` | Calls `/api/cron/cleanup` daily at 03:00 IST (replaces Vercel Cron) |
| `caddy` (profile `proxy`) | `caddy:2` | Automatic HTTPS on 80/443 for `SITE_DOMAIN` |

## First deployment
```bash
git clone <repo> && cd <repo>
npm run env:setup             # creates .env (or adds missing keys); fill everything, ENABLE flags as wanted
npm run docker:up             # app + backup + scheduler (the whole project — DB stays on Atlas)
npm run docker:up:proxy       # same + Caddy HTTPS for SITE_DOMAIN (typingyatra.online)
npm run docker:down           # stop everything
```
If you already run Nginx/another Caddy for other projects, skip the profile and point your proxy at `127.0.0.1:3000`.

Rebuild after changing any `NEXT_PUBLIC_*` value (they are build args): `docker compose up -d --build app`.

In Atlas, allow the VPS's IP under Network Access.

## Backups
* **When:** every night at `BACKUP_TIME` (IST, default `02:30`).
* **What:** a full, gzip-compressed `mongodump --archive` of the whole database, which includes everything that changed that day, plus a `.sha256` checksum. It reads from a secondary when available, so production isn't slowed down.
* **Where:** `./backups/typingyatra-YYYY-MM-DD_HHMM.archive.gz` (archives from before the rename are `typinghub-*` and are pruned the same way` on the VPS.
* **Disk safety:** files older than `BACKUP_RETENTION_DAYS` (default 14) are deleted, and if the folder grows beyond `BACKUP_MAX_GB` (default 5) the oldest are removed first.
* **Run one now:** `npm run docker:backup-now` (or `docker compose run --rm backup bash /scripts/backup-once.sh`).
* **Logs:** `docker compose logs backup`.

Why full nightly dumps instead of "only the changes"? Atlas shared tiers don't expose the oplog needed for true incremental backups, and compressed full dumps of a typing site's data are small. Each nightly file is a complete, independently restorable copy, so there's no chain to break.

## Restore
Restore into a **new or empty** database first and check it:
```bash
RESTORE_URI="mongodb+srv://user:pass@cluster/restored" \
docker compose run --rm -e RESTORE_URI backup bash /scripts/restore.sh /backups/typingyatra-2026-12-01_0230.archive.gz
```
To overwrite the live DB (careful): run without `RESTORE_URI` and add `--drop`.

## Off-site copy (recommended)
A VPS backup sits on the same machine as the app. Copy `./backups` somewhere else occasionally (e.g. `rclone` to Google Drive's free 15 GB, or `scp` to your PC).

## Updating
```bash
git pull && docker compose up -d --build
```

## Not verified in the build environment
Docker images couldn't be pulled in the environment where this was written (Docker Hub was blocked). The shell scripts pass syntax checks and the Next.js standalone build works, but run the stack once on the VPS and check `docker compose ps`, `curl 127.0.0.1:3000/api/health` and `docker compose logs backup`.
