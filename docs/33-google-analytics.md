# 33 · Google Analytics (Google tag)

Paste one value and every visitor and every page is tracked.

```env
NEXT_PUBLIC_GOOGLE_TAG_ID="G-XXXXXXXXXX"   # GA4 measurement ID (GT-/AW-/DC- IDs also work)
```
Empty = no Google script is loaded at all. It is a `NEXT_PUBLIC_` value, so **rebuild/redeploy** after changing it (Docker passes it as a build arg; on Vercel set it in Project → Settings → Environment Variables).

## What is tracked
- **Page views on every page**, including client-side navigation (Next.js doesn't reload pages, so `src/components/analytics/GoogleTag.tsx` sends `page_view` on every path/query change). Admin pages are excluded.
- Events: `test_complete` / `game_complete` (kind, language, WPM, accuracy, seconds), `search` (query length and chosen result type) — see `src/lib/client/analytics.ts` (`track()`).
- IP anonymisation is requested; no consent banner (owner's choice). The privacy page lists Google Analytics and its `_ga` cookies automatically when the ID is set.
- Campaign links (`?utm_source=…`) from the marketing playbook show up under **Reports → Acquisition → Traffic acquisition**.

## Security
The Content-Security-Policy in `next.config.ts` allows `googletagmanager.com` / `google-analytics.com` **only** when the ID matches `^(G|GT|AW|DC)-[A-Z0-9-]{4,}$`.
