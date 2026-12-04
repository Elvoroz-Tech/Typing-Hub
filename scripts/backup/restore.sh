#!/usr/bin/env bash
# Restore a snapshot into a database (default: the URI in .env).
# Usage (on the VPS):
#   docker compose -f docker-compose.yml -f docker-compose.vps.yml run --rm --entrypoint bash backup /scripts/restore.sh /backups/typingyatra-2026-12-01_0230.archive.gz [--drop]
# (--entrypoint bash is required: the backup service's entrypoint is the nightly timer, which ignores any command.)
# Restoring into a NEW/empty database first is strongly recommended. Type the target link without echoing it
# (docs/15-deploy-vps-docker-and-backups.md "Restore"):
#   app typingyatra shell                       (as deploy, in /opt/apps/typingyatra)
#   read -rs -p "restore URI: " RESTORE_URI; echo; export RESTORE_URI
#   docker compose -f docker-compose.yml -f docker-compose.vps.yml run --rm -e RESTORE_URI --entrypoint bash backup \
#     /scripts/restore.sh /backups/<file>.archive.gz
#   unset RESTORE_URI; exit
set -euo pipefail
file="${1:?archive path required}"
shift || true
uri="${RESTORE_URI:-${MONGODB_URI:?}}"
if [ -f "$file.sha256" ]; then sha256sum -c "$file.sha256"; fi
echo "Restoring $file → $(echo "$uri" | sed -E 's#//[^@]+@#//***@#')"
# Connection string via a private config file, never on the command line (visible in `ps`).
cfg="$(mktemp /tmp/restore.XXXXXX.yml)"
trap 'rm -f "$cfg"' EXIT
chmod 600 "$cfg"
printf 'uri: "%s"\n' "$uri" > "$cfg"
mongorestore --config="$cfg" --archive="$file" --gzip "$@"
