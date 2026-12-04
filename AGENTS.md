# Instructions for AI assistants working on this repo

1. Read `docs/README.md` first for the project map.
2. **Always follow `docs/AI_DOCS_UPDATE_RULES.md`:** after any major change, update the matching docs, add a dated entry to `changelogs.md`, and keep `.env.example` in sync. Do this without being asked.
3. Conventions: TypeScript everywhere; Lucide icons only; SweetAlert2 for alerts/confirmations (`src/lib/client/alerts.ts`); plain CSS files in `src/styles/` with `th-{area}-{element}` class names; the public site name comes only from `siteConfig.name` (never hard-code it); collection names come from `DB_COLLECTION_PREFIX` (never from the site name).
4. Security: every API route uses `route()` from `src/lib/server/http.ts`, validates input with zod, and rate-limits sensitive actions. Never return stack traces or secrets.
5. Shared server: before adding or changing a port, container, volume, network, Docker image or background job, read `docs/SHARED_SERVER.md` (this site shares one VPS with three other projects; no `ports:` on the VPS, fixed Compose name `typingyatra`). Every `NEXT_PUBLIC_*` the code reads must also be a `Dockerfile` ARG, a `docker-compose.yml` build arg and a `.env.example` line (`tests/deploy-config.test.ts` enforces it); secrets are never build args. Log every VPS step in `docs/FIRST_VPS_DEPLOYMENT.md`, and never write or ask for secret values there or in a chat (print `set`/`EMPTY` or a length instead).
6. Free tools only: don't add paid services. AI features (if ever added) must support both OpenAI and Claude keys, work without keys, and be rate-limited.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
