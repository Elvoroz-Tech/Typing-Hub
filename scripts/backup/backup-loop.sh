#!/usr/bin/env bash
# Runs backup-once.sh every night at BACKUP_TIME (IST, HH:MM). Default 02:30.
set -uo pipefail
BACKUP_TIME="${BACKUP_TIME:-02:30}"
echo "[backup] scheduler up — nightly at $BACKUP_TIME IST"
while true; do
  now=$(TZ=Asia/Kolkata date +%s)
  target=$(TZ=Asia/Kolkata date -d "today $BACKUP_TIME" +%s)
  [ "$target" -le "$now" ] && target=$(TZ=Asia/Kolkata date -d "tomorrow $BACKUP_TIME" +%s)
  sleep $((target - now))
  bash /scripts/backup-once.sh || echo "[backup] FAILED at $(date -Is) — will retry tomorrow"
done
