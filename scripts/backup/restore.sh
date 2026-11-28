#!/usr/bin/env bash
# Restore a snapshot into a database (default: the URI in .env).
# Usage (on the VPS):
#   docker compose run --rm backup bash /scripts/restore.sh /backups/typingyatra-2026-12-01_0230.archive.gz [--drop]
# Restoring into a NEW/empty Atlas cluster first is strongly recommended:
#   RESTORE_URI="mongodb+srv://…/newdb" docker compose run --rm -e RESTORE_URI backup bash /scripts/restore.sh <file>
set -euo pipefail
file="${1:?archive path required}"
shift || true
uri="${RESTORE_URI:-${MONGODB_URI:?}}"
if [ -f "$file.sha256" ]; then sha256sum -c "$file.sha256"; fi
echo "Restoring $file → $(echo "$uri" | sed -E 's#//[^@]+@#//***@#')"
mongorestore --uri="$uri" --archive="$file" --gzip "$@"
