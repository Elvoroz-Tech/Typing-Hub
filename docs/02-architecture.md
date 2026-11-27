# 02 · Architecture

## One app, no separate backend
The old project was a Vite SPA (Netlify) + Express API (Render). Everything now lives in **one Next.js app**: pages in `src/app/**/page.tsx`, API in `src/app/api/**/route.ts`. Same origin → no CORS, no proxy redirects, cookies are first-party.

## Rendering strategy
| Kind | How | Why |
|---|---|---|
| Marketing/SEO pages (home, exams, exam detail, games, guides, legal) | **Static** (prerendered at build; exam & game pages via `generateStaticParams`) | Fast, cheap on the free tier, fully crawlable |
| Interactive parts (typing test, runner, games, dashboards) | Client components inside static pages | Real-time typing needs the browser |
| API | Route handlers (Node runtime) | Run as serverless functions on Vercel, as one Node server on the VPS |
| Private pages | Static shell + client fetch; `src/proxy.ts` redirects signed-out visitors to sign-in | Keeps pages cacheable; real auth is enforced by the APIs |

## Request flow (API)
```
browser ──fetch──▶ route.ts
                   └─ route(handler)          src/lib/server/http.ts
                        ├─ assertSameOrigin   CSRF guard for POST/PATCH/DELETE
                        ├─ enforce(limit)     Mongo-backed rate limit
                        ├─ readJson(schema)   size + content-type + zod validation
                        ├─ requireUser()      JWT cookie → session check → user
                        └─ uniform JSON errors (no stack traces in prod)
```

## Client data flow
* `AuthProvider` loads `/api/user/auth/me` once; exposes `user`, `setUser`, `logout`.
* `lib/client/api.ts` wraps `fetch`: same-origin cookies, JSON, and **one automatic token refresh** on `401 AUTH_REQUIRED`.
* Guests: results are saved to `localStorage` (`th.guest.results.v2`) and **imported into the account after sign-in** (`POST /api/user/profile/progress`, max 50, each validated).

## Key modules
| Module | Role |
|---|---|
| `hooks/useTypingEngine.ts` | The single typing engine used by test, exams, drills, daily, race and detective |
| `components/typing/TypingStage.tsx` | Responsive passage "ribbon" (no fixed characters-per-line) |
| `components/typing/HandGuide.tsx` | Animated SVG keyboard + hands |
| `lib/shared/scoring.ts` | Exam scoring models + server plausibility check |
| `lib/shared/textgen.ts` | Passage generation (seeded for the daily challenge) |
| `components/games/core/WordGame.tsx` | Canvas game engine for 10 word-target games |
| `lib/server/auth.ts` | Sessions, cookies, refresh rotation, `requireUser` / `requireAdmin` |

## Vercel vs VPS differences
| Concern | Vercel (testing) | VPS (Docker) |
|---|---|---|
| Runtime | Serverless functions | One long-running Node server (`output: standalone`) |
| Daily cleanup | Vercel Cron (`vercel.json`) | `scheduler` container calls the same endpoint |
| Backups | Use Atlas' own snapshot/export | `backup` container: nightly `mongodump` to `./backups` |
| Commercial features | Must stay **off** (Hobby plan) | Turn on via `.env` |
| Real-time sockets | Not used (no consumer existed in the old UI) | Can be added later behind `ENABLE_REALTIME` |
