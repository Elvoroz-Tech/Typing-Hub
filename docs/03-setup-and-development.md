# 03 · Setup & development

## Requirements
Node.js ≥ 20.9 (22 recommended), npm, a MongoDB database (free Atlas M0 is fine).

## First run
```bash
npm ci
cp .env.example .env.local      # fill MONGODB_URI and the three JWT secrets at minimum
npm run dev                     # http://localhost:3000
```
Generate secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
With `EMAIL_PROVIDER=console`, OTP emails are printed in the terminal — handy for local signup.

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | ESLint (Next config) |
| `npm run docker:up` | Build + start the VPS stack |
| `npm run docker:backup-now` | Run one backup immediately |

## Create the first admin
1. Set `ADMIN_BOOTSTRAP_KEY` (24+ random characters) in your env and deploy/restart.
2. Call once:
```bash
curl -X POST https://<site>/api/admin/auth/bootstrap -H "Content-Type: application/json" \
  -d '{"key":"<ADMIN_BOOTSTRAP_KEY>","name":"Your Name","email":"you@example.com","password":"<12+ chars>"}'
```
3. Remove `ADMIN_BOOTSTRAP_KEY`, sign in at `/admin/login`, and turn on 2FA under **Security**.

## Conventions
* TypeScript strict; path alias `@/` → `src/`.
* Icons: Lucide only. Alerts/confirms: SweetAlert2 through `src/lib/client/alerts.ts`.
* CSS: plain files in `src/styles/`, class names `th-{area}-{element}`; tokens in `tokens.css`.
* Never hard-code the site name — use `siteConfig.name`.
* Every API route: wrap with `route()`, validate with zod, rate-limit anything sensitive.
* After major changes, follow `AI_DOCS_UPDATE_RULES.md`.
