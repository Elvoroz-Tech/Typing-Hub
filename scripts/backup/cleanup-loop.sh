#!/bin/sh
# Daily maintenance call (VPS replacement for Vercel Cron). 03:00 IST.
# Uses BusyBox wget, which is built into alpine: nothing is installed at start-up, so the container needs no
# network download and runs with every Linux capability dropped (docker-compose.yml cap_drop: ALL).
echo "[scheduler] up — daily clean-up at 03:00 IST"
[ -n "${CRON_SECRET:-}" ] || echo "[scheduler] WARNING: CRON_SECRET is empty — the clean-up call will be refused (401)"
while true; do
  now=$(date +%s)
  # 21:30 UTC = 03:00 IST
  target=$(date -u -d "$(date -u +%Y-%m-%d) 21:30:00" +%s 2>/dev/null || echo $((now + 86400)))
  [ "$target" -le "$now" ] && target=$((target + 86400))
  sleep $((target - now))
  if wget -q -T 60 -O /dev/null --header "Authorization: Bearer ${CRON_SECRET}" http://app:3000/api/cron/cleanup; then
    echo "[scheduler] $(date -u +%Y-%m-%dT%H:%MZ) cleanup call OK"
  else
    echo "[scheduler] $(date -u +%Y-%m-%dT%H:%MZ) cleanup call failed"
  fi
done
