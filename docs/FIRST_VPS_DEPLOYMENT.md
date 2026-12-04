# First VPS deployment log — Typing Yatra on the shared OVH VPS

A record of every step actually done to move Typing Yatra from Vercel to the shared VPS, in order, with the date and
the result. It sits next to the deployment doc (`docs/15-deploy-vps-docker-and-backups.md`: how it works) and the
shared-server rules (`docs/SHARED_SERVER.md`). The server itself, the `app` command and Proofrix's Caddy are described
in Proofrix `docs/VPS_RUNBOOK.md` (§13 is Typing Yatra) and Proofrix `docs/FIRST_DEPLOYMENT.md`. When a step went
differently from the plan, the difference is written here and the doc was corrected.

**Never write passwords, private keys, API keys, tokens, connection strings or `.env` values in this file** — not even
partly masked. Variable *names*, IP addresses, file names and command output without secrets are fine.

---

## ⚠ Open reminders (do not forget — tick when done)

| # | When | What | Done |
|---|---|---|---|
| R1 | **After go-live + basic testing** | **MongoDB Atlas → Network Access: delete `0.0.0.0/0`** (open to the whole internet, needed only by Vercel). Keep `15.235.199.103/32` (the VPS). Check the site and Proofrix still work afterwards. | ☐ |
| R2 | After R1 | **Move Typing Yatra to its own MongoDB account** (owner's decision, 4 Dec 2026): new Atlas account/project/cluster, a database user that can only reach the Typing Yatra database, VPS IP only in Network Access. Steps: backup now (`npm run stack:vps:backup-now`), restore into the new cluster (doc 15 "Restore", `DB_COLLECTION_PREFIX` stays `TypingHub`), change `MONGODB_URI`, `app typingyatra compose up -d app`, test sign-in and an old certificate. | ☐ |
| R3 | After R2 | Change the password of the old Atlas database user that Vercel used (parts of it were shown in a chat on 4 Dec 2026; masked, but rotate anyway), or delete that user if nothing else uses it. | ☐ |
| R4 | After go-live | Twilio: optionally give Typing Yatra its own API key (the current one is shared with Proofrix and Reforix), then delete nothing until the new one works. | ☐ |
| R5 | After go-live | Make `Elvoroz-Tech/Typing-Hub` **private**; check `app typingyatra update` still pulls. | ☐ |
| R6 | A week after go-live | Vercel: remove the domains, then delete the project (its `*.vercel.app` copy is a duplicate site). Google Cloud: remove the staging redirect URI. | ☐ |
| R7 | After go-live | Razorpay: add the live webhook `https://typingyatra.online/api/subscription/razorpay-webhook` once Razorpay has verified the site; put its secret in `RAZORPAY_WEBHOOK_SECRET`; `app typingyatra compose up -d app`. | ☐ |

---

## Decisions taken before starting (4 December 2026)

| Topic | Decision |
|---|---|
| Starting point | Typing Yatra v2.6.1 (shared-VPS changes) confirmed in the fresh zip; v2.6.2 adds the fixes found in review (step 2) |
| Stages | 1 = `staging.typingyatra.online` on the VPS while the live site stays on Vercel; 2 = move `typingyatra.online` |
| Search engines | Google: **DNS TXT** (`google-site-verification=…`); Yandex: **DNS TXT** (`yandex-verification: …`); Bing: **imported from Google Search Console**. Nothing depends on the server or on meta tags, so the move cannot break verification. `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `_BING_` stay empty. |
| Search text | `NEXT_PUBLIC_APP_DESCRIPTION` / `_TAGLINE` are not set on Vercel → keep them empty on the VPS (same built-in text = no change in search results) |
| Email | Twilio Email API, same as Vercel (`EMAIL_PROVIDER=twilio`, sender name "Typing Yatra", `CONTACT_EMAIL` on typingyatra.online). The typingyatra.online sender domain records (`em8418`, `s1/s2._domainkey`, DNS only) are already in Cloudflare; one `_dmarc` record. No code change needed. |
| Database | Same Atlas cluster as today; live database **`TypingYatra`**, staging database **`TypingYatra_staging`**; `DB_COLLECTION_PREFIX=TypingHub` unchanged. Network Access currently `0.0.0.0/0` — stays until after go-live (reminder R1), then a separate MongoDB account (R2). |
| Certificates | `CERT_SIGNING_SECRET` **exists on Vercel** → at go-live it must be copied exactly (with `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ADMIN_SECRET`, `CRON_SECRET`) |
| Payments | **Razorpay live keys on staging too** (owner's decision: the account and keys already take real payments in other projects; no test mode). Live webhooks only after Razorpay verifies the live site (R7). Plans and admin-managed pricing (INR for India, USD elsewhere at 95 INR = 1 USD) follow in v2.7.0. |
| Analytics | `NEXT_PUBLIC_GOOGLE_TAG_ID` and `NEXT_PUBLIC_CF_BEACON_TOKEN` set to the **real values on staging as well** (owner's decision: visitors without accounts are users too). Staging visits can be filtered in GA by hostname. |
| Google login | Credentials exist; it did not show on Vercel (to be found on staging: `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN=true` at build time + redirect URI `https://staging.typingyatra.online/api/user/auth/google/callback` in Google Cloud). |
| Ads | Own ads first (Reforix creatives in `public/ads/`); AdSense later (needs a CSP change then) |
| AI | Anthropic key (as on Vercel); on the VPS also `NEXT_PUBLIC_AI_AVAILABLE=1` (v2.6.2) |
| Cloudinary | In use (avatars), same keys as Vercel |
| PC folder | `New Projects (ELVOROZ)/Typing Yatra` |
| Admins | Only admins (no separate super-admin tier needed in practice); panel to be hardened in v2.7.0 |
| Money | Free tools only |

---

## Steps done

### Step 1 — Decisions (4 Dec 2026)
- Owner answered the plan's questions (table above). Vercel Production variable names listed by the owner (names only).
- Code review of v2.6.1 against the answers found: three `NEXT_PUBLIC_*` values not passed to the Docker build; AI
  would be hidden on the VPS (decided at build time from the API key, which Docker never sees); **Google Analytics
  blocked by the CSP** (doc 33 promised the hosts, `next.config.ts` did not have them — probably also on Vercel);
  ~20 variables missing from `.env.example` (and SendGrid/SMTP still documented although the code only knows Twilio).
- Result: done.

### Step 2 — Typing Yatra v2.6.2 prepared (4 Dec 2026)
- Changed-files zip `typingyatra_v2.6.2_vps_fixes.zip` (see `changelogs.md` 2.6.2). Checks in the build environment:
  type check OK, lint 0 errors, all tests pass (6 new deployment guards), `docker compose … config -q` OK for both
  file sets, production standalone build OK. Images not built with Docker here (no Docker daemon).
- Owner: apply, review `git diff`, commit, push.
- Result: _pending (owner)._

<!-- Next steps (fill in as they happen):
### Step 3 — Cloudflare zone typingyatra.online (staging records, SSL Full strict, min TLS 1.2, Origin certificate, AOP on, Bot Fight Mode off)
### Step 4 — Origin certificate + Caddy staging site in Proofrix (app proofrix update)
### Step 5 — Deploy key + clone (/opt/apps/typingyatra)
### Step 6 — .env for staging
### Step 7 — First start (app typingyatra update), audit.sh, headers
### Step 8 — First admin (staging)
### Step 9 — Staging tests
### Step 10 — First nightly backup + Proofrix backup includes it
### Step 11 — Secrets copied from Vercel (go-live preparation)
### Step 12 — Switch the domain
### Step 13 — Post-switch checks (SEO, certificates, payments)
### Step 14 — Vercel retired
### Step 15 — Repo private
-->
