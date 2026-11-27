# 19 · Migration from the legacy app

The old code is preserved in `legacy/` (not deployed, excluded from builds and Vercel uploads). Delete it once you're happy.

| Old | New |
|---|---|
| `typing_guru_frontend` (React + Vite SPA on Netlify) | `src/app` pages + `src/components` (Next.js) |
| `typing_guru_backend` (Express on Render) | `src/app/api/**/route.ts` |
| Express middleware (helmet, hpp, cors, rate-limit, passport) | `next.config.ts` headers, `route()` + zod, Mongo rate limiter, manual Google OAuth with PKCE |
| Socket.IO (no UI consumer) | Removed; can return on the VPS behind `ENABLE_REALTIME` |
| BullMQ email worker + Redis | Emails sent directly in the request |
| node-cron cleanup (twice daily) | `/api/cron/cleanup` — Vercel Cron daily / VPS scheduler container |
| `routes/admin.js` system tools | Not ported (security risk, never mounted) |
| `k8s/`, KEDA | Replaced by a single-server Docker Compose stack (`legacy/k8s` kept for reference) |
| JS + `{site}-{page}-{element}` CSS | TypeScript + `th-{area}-{element}` CSS |

## Data compatibility
* Users: same collection (`typinghub_users`) and bcrypt hashes → **existing users can sign in with their old passwords**. Old JWT cookies are invalid (new cookie names), so everyone signs in once.
* Admins: same collection; existing admins keep their passwords. Their old 2FA secrets used a different format, so they set 2FA up again.
* Leaderboard and exam calendar: same collections and fields; legacy exam ids kept.
* Old `testHistory` arrays on users are not migrated into `test_results` (they were inconsistent). Aggregates (`bestWPM`, `totalTests`, `xp`, …) are kept. Write a one-off script if you need the old history.
* Guest localStorage keys changed (`th.*.v2`), so old guest-only data isn't carried over.

## URL changes
| Old | New |
|---|---|
| `/contac-us` | `/contact-us` (301) |
| `/languages` | `/guides/hindi-typing` (308) |
| `/exams` (single page with a sidebar picker) | `/exams` catalog + `/exams/<slug>` per exam |
| `/games` (hub + in-page games) | `/games` + `/games/<slug>` |
Other paths are unchanged (`/drills`, `/daily`, `/word-excel-practice`, `/user/*`, `/admin/*`).
