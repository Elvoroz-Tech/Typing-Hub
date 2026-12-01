# Rules for keeping the docs up to date

**Who must follow this:** every developer and **every AI coding assistant** (Claude, Copilot, Cursor, Codex, Gemini, …) that changes this repository. You do not need to be asked — this is a standing instruction.

## The rule

After **any major change**, before you consider the task finished:

1. **Update the relevant file(s) in `docs/`** so they describe the code *as it is now*. Use the map below to find them.
2. **Add an entry to `/changelogs.md`** (newest at the top) with the date, a one-line summary and a bullet list of what changed and which docs you updated.
3. **Update the public `README.md`** only if the change affects something a visitor or self-hoster sees (features, setup, deployment). The README is public — never put secrets, internal URLs, admin paths or credentials in it.
4. If you added an environment variable, add it to **`.env.example`** *and* `docs/04-configuration-and-feature-flags.md`.
5. If you added/changed an exam, update **`src/data/exams.ts`** *and* `docs/EXAMS.md`.

6. **Deliver only the changed files** as described in [`FILE_DELIVERY.md`](FILE_DELIVERY.md) (same folder structure, one zip).

## What counts as a "major change"

* New page, route, API endpoint, model/collection or field
* Changed auth, security, rate limits, validation or headers
* New/changed environment variable or feature flag
* New game, exam, drill, ad placement or scoring rule
* Deployment, Docker, backup or cron changes
* Dependency upgrades that change behaviour (Next.js, Mongoose, Stripe…)
* Removing or renaming anything users or other code depend on

Typos, styling tweaks and refactors with no behaviour change don't need docs — but a changelog line is still welcome.

## Map: code → doc

| If you changed… | Update |
|---|---|
| `src/config/site.ts`, `.env.example`, `src/lib/server/env.ts` | `04-configuration-and-feature-flags.md` |
| `src/app/api/**` | `06-api-reference.md` |
| `src/models/**` | `07-data-models.md` |
| `src/lib/server/auth.ts`, `http.ts`, `rateLimit.ts`, `otp.ts`, `totp.ts`, `next.config.ts`, `src/proxy.ts` | `05-security.md` |
| `src/hooks/useTypingEngine.ts`, `src/lib/shared/scoring.ts`, `src/components/typing/**` | `08-typing-engine-and-scoring.md` |
| `src/data/exams.ts`, `src/components/exams/**` | `EXAMS.md`, `09-exam-practice.md` |
| `src/components/typing/HandGuide.tsx`, `src/data/keyboard.ts` | `10-hand-guide.md` |
| `src/components/games/**`, `src/data/games.ts` | `11-games.md` |
| `src/components/ads/**`, `src/data/ads.ts`, billing | `12-ads-and-paid-plans.md` |
| metadata, sitemap, JSON-LD | `13-seo.md` |
| `vercel.json`, Vercel settings | `14-deploy-vercel.md` |
| `Dockerfile`, `docker-compose.yml`, `scripts/backup/**` | `15-deploy-vps-docker-and-backups.md` |
| `src/app/admin/**`, `src/components/admin/**`, admin APIs | `16-admin-panel.md` |
| `src/styles/**`, layout/shell components | `17-ui-and-design-system.md` |
| anything else structural | `02-architecture.md` |

## Style

* Write for the next developer who has never seen the project.
* Prefer tables and short sections; include file paths.
* Describe current behaviour, not history (history belongs in `changelogs.md`).
* Keep `docs/README.md` (the index) in sync when you add a new doc file.
