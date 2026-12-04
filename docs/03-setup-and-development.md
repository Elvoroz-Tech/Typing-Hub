# 03 · Setup & development

## Requirements
Node.js ≥ 20.9 (22 recommended), npm, a MongoDB database (free Atlas M0 is fine).

## First run
```bash
npm ci
npm run env:setup               # .env from .env.example (JWT secrets generated); fill MONGODB_URI
                                # and set NEXT_PUBLIC_SITE_URL=http://localhost:3000 for local dev
npm run dev                     # http://localhost:3000 (runs env:setup again first — adds new keys only)
```
Generate secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
With `EMAIL_PROVIDER=console` (or `twilio` without keys, in dev), OTP emails are printed in the terminal — handy for local signup.

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | ESLint (Next config) |
| `npm run check` | typecheck + lint + unit tests |
| `npm run clean` | delete `.next` |
| `npm run env:setup` | Create/complete `.env` from every `.env.example` in the repo (missing keys appended with their comments under a dated header; existing values never touched). `--target .env.local` or `--dir <folder>` to narrow it |
| `npm run env:check` | Report missing keys, exit 1 if any |
| `npm run env:secret` | Print a random secret |
| `npm run docker:up` | env:setup, then build + start the whole stack (site + API, backups, scheduler) |
| `npm run docker:up:proxy` | Same + Caddy HTTPS |
| `npm run docker:down` | Stop and remove the stack (including Caddy) |
| `npm run docker:restart` / `docker:logs` / `docker:ps` | Restart / follow logs / status |
| `npm run docker:backup-now` | Run one backup immediately |

## Create the first admin
1. Set `ADMIN_BOOTSTRAP_KEY` (24+ random characters; `npm run env:setup` generates one) in your env and deploy/restart.
2. Call once from your PC. The key and the password are typed into hidden prompts, so they never appear on screen,
   in the command line or in the shell history (`~/.bash_history`):
```bash
read -rs -p "bootstrap key: " K; echo; read -rs -p "admin password (12+): " P; echo
curl -sS -X POST https://<site>/api/admin/auth/bootstrap -H "Content-Type: application/json" \
  --data-binary @- <<EOF
{"key":"$K","name":"Your Name","email":"you@example.com","password":"$P"}
EOF
unset K P
```
   Use a password without `"` or `\` so the JSON stays valid. The reply says the admin was created.
   (On the VPS the key is in `.env`: open it with `nano .env` and copy it by hand; never `cat` or `grep` it.)
3. Remove the `ADMIN_BOOTSTRAP_KEY` value. On the VPS: `app typingyatra shell` → `nano .env` → empty it → `exit` →
   `app typingyatra compose up -d app` (a server-only value: recreate, no rebuild; `restart` would keep the old value).
4. Sign in at `/admin/login` and turn on 2FA under **Security**.

## Conventions
* TypeScript strict; path alias `@/` → `src/`.
* Icons: Lucide only. Alerts/confirms: SweetAlert2 through `src/lib/client/alerts.ts`.
* CSS: plain files in `src/styles/`, class names `th-{area}-{element}`; tokens in `tokens.css`.
* Never hard-code the site name — use `siteConfig.name`.
* Every API route: wrap with `route()`, validate with zod, rate-limit anything sensitive.
* After major changes, follow `AI_DOCS_UPDATE_RULES.md`.
