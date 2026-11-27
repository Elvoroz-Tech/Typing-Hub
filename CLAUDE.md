# Instructions for AI assistants working on this repo

1. Read `docs/README.md` first for the project map.
2. **Always follow `docs/AI_DOCS_UPDATE_RULES.md`:** after any major change, update the matching docs, add a dated entry to `changelogs.md`, and keep `.env.example` in sync. Do this without being asked.
3. Conventions: TypeScript everywhere; Lucide icons only; SweetAlert2 for alerts/confirmations (`src/lib/client/alerts.ts`); plain CSS files in `src/styles/` with `th-{area}-{element}` class names; the public site name comes only from `siteConfig.name` (never hard-code it); collection names come from `DB_COLLECTION_PREFIX` (never from the site name).
4. Security: every API route uses `route()` from `src/lib/server/http.ts`, validates input with zod, and rate-limits sensitive actions. Never return stack traces or secrets.
5. Free tools only: don't add paid services. AI features (if ever added) must support both OpenAI and Claude keys, work without keys, and be rate-limited.
