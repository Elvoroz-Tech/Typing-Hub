#!/bin/sh
# Daily maintenance call (VPS replacement for Vercel Cron). 03:00 IST.
apk add --no-cache curl tzdata >/dev/null 2>&1
while true; do
  now=$(date +%s)
  # 21:30 UTC = 03:00 IST
  target=$(date -u -d "$(date -u +%Y-%m-%d) 21:30:00" +%s 2>/dev/null || echo $((now + 86400)))
  [ "$target" -le "$now" ] && target=$((target + 86400))
  sleep $((target - now))
  curl -fsS -H "Authorization: Bearer ${CRON_SECRET}" http://app:3000/api/cron/cleanup || echo "cleanup call failed"
done
