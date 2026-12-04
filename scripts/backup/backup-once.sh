#!/usr/bin/env bash
# One compressed snapshot of the online MongoDB (Atlas) into $BACKUP_DIR.
# A nightly full snapshot contains everything changed that day; old snapshots
# are pruned after $BACKUP_RETENTION_DAYS so the VPS disk never fills up.
set -euo pipefail
: "${MONGODB_URI:?MONGODB_URI is required}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION="${BACKUP_RETENTION_DAYS:-14}"
MAX_GB="${BACKUP_MAX_GB:-5}"
stamp="$(TZ=Asia/Kolkata date +%Y-%m-%d_%H%M)"
mkdir -p "$BACKUP_DIR"
tmp="$BACKUP_DIR/.in-progress-$stamp.archive.gz"
final="$BACKUP_DIR/typingyatra-$stamp.archive.gz"

# The connection string goes into a private config file, never onto the command line
# (`ps` on the host shows every process's arguments to all users). Same method as Proofrix deploy/vps/backup.sh.
cfg="$(mktemp /tmp/dump.XXXXXX.yml)"
trap 'rm -f "$cfg"' EXIT
chmod 600 "$cfg"
printf 'uri: "%s"\n' "$MONGODB_URI" > "$cfg"

echo "[backup] $(date -Is) starting dump"
mongodump --config="$cfg" --archive="$tmp" --gzip --readPreference=secondaryPreferred --quiet
rm -f "$cfg"
mv "$tmp" "$final"
sha256sum "$final" > "$final.sha256"
echo "[backup] wrote $final ($(du -h "$final" | cut -f1))"

# Retention by age …
# (typinghub-* = archives made before the rename to Typing Yatra)
find "$BACKUP_DIR" \( -name 'typingyatra-*.archive.gz*' -o -name 'typinghub-*.archive.gz*' \) -mtime +"$RETENTION" -print -delete || true
# … and by total size (oldest first) as a hard disk-space guard.
while [ "$(du -s --block-size=1G "$BACKUP_DIR" | cut -f1)" -gt "$MAX_GB" ]; do
  oldest="$(ls -1t "$BACKUP_DIR"/typingyatra-*.archive.gz "$BACKUP_DIR"/typinghub-*.archive.gz 2>/dev/null | tail -1 || true)"
  [ -z "$oldest" ] && break
  echo "[backup] size cap reached, removing $oldest"
  rm -f "$oldest" "$oldest.sha256"
done
rm -f "$BACKUP_DIR"/.in-progress-* 2>/dev/null || true
echo "[backup] $(date -Is) done"
