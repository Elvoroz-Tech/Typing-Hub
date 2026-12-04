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
| R2 | After R1 | **Move Typing Yatra to its own MongoDB account** (owner's decision, 4 Dec 2026): new Atlas account/project/cluster, a database user that can only reach the Typing Yatra database, VPS IP only in Network Access. Steps: backup now (`npm run stack:vps:backup-now`), restore into the new cluster (doc 15 "Restore", `DB_COLLECTION_PREFIX` stays `TypingYatra`), change `MONGODB_URI`, `app typingyatra compose up -d app`, test sign-in and an old certificate. | ☐ |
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
| Database | Same Atlas cluster as today; live database **`TypingYatra`**, staging database **`TypingYatra_staging`**; `DB_COLLECTION_PREFIX=TypingYatra` — the owner's live value on Vercel and on the PC (the docs and `.env.example` said `TypingHub` until 4 Dec 2026; corrected in the next delivery). Network Access currently `0.0.0.0/0` — stays until after go-live (reminder R1), then a separate MongoDB account (R2). |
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

### Step 3 — Cloudflare zone typingyatra.online (4 Dec 2026) · doc 15 "Cloudflare zone"
- DNS: `A staging → 15.235.199.103` and `AAAA staging → 2402:1f00:8000:800::16b1`, both **Proxied**. Apex and `www`
  stay CNAME → Vercel (`…vercel-dns-017.com`), **DNS only**. Email records (`em8418`, `s1/s2._domainkey`, 3 × MX
  Cloudflare Email Routing, `cf2024-1._domainkey`, one `_dmarc`, SPF) and the Google/Yandex TXT records untouched.
- Origin CA certificate created for `typingyatra.online, *.typingyatra.online` (15 years). The key Cloudflare produced
  is an **ECDSA** key (241 bytes) rather than RSA — works the same with Caddy and Cloudflare. Key kept in the password
  manager.
- First test after step 4: `https://staging.typingyatra.online` → **HTTP 520**, even `/.env` (answered by Caddy itself)
  → 520, and `typingyatra-access.log` stayed at 0 bytes: the TLS handshake Cloudflare → Caddy failed before any HTTP
  request (Caddy does not log refused handshakes). Cause: the zone's SSL settings were not set yet (new zones start on
  "Automatic SSL/TLS", and Authenticated Origin Pulls is per zone — on for proofrix.com only).
- Fix: SSL/TLS → Overview → Configure → **Custom → Full (strict)**; SSL/TLS → Origin Server → **Authenticated Origin
  Pulls On**; Edge Certificates minimum TLS 1.2, TLS 1.3, Always Use HTTPS; Bot Fight Mode off.
- After: `/.env` → **404** (Caddy's scanner block), `/` → **502** (app not running yet), both in
  `typingyatra-access.log`. `server: cloudflare`. (No `X-Robots-Tag` on Caddy's own 502 error reply; to be checked on
  a real 200 at step 7.)
- Result: done.

### Step 4 — Origin certificate + Caddy staging site in Proofrix (4 Dec 2026)
- `app proofrix shell` → `umask 077` → `nano deploy/certs/typingyatra-origin.pem` and `.key`, `chmod 600` key / `644` pem.
- First check: `No such file or directory` for the `.key` (nano had not saved it) → `KEY DOES NOT MATCH`; the check
  script printed `MISS typingyatra-origin.pem / typingyatra-origin.key`. Fixed by saving the key again.
- Second check: SAN `DNS:*.typingyatra.online, DNS:typingyatra.online`, `notAfter=Nov 30 06:08:00 2041 GMT`,
  **`KEY MATCHES`**; `-rw------- deploy typingyatra-origin.key`, `-rw-r--r-- deploy typingyatra-origin.pem`.
- `cp deploy/sites/typingyatra-staging.caddy.example deploy/sites/typingyatra-staging.caddy`;
  `bash deploy/vps/cloudflare-certs.sh` → `OK   typingyatra-staging.caddy -> typingyatra-origin.pem (valid until Nov 30
  06:08:00 2041 GMT)`; `npm run stack:prod:caddy-validate` → **`Valid configuration`** (OCSP stapling warnings are
  normal for Origin CA certificates: they have no OCSP URL; Proofrix's certificate shows the same).
- **Plan correction:** the plan said `app proofrix update` to activate the site. It would not: Compose does not recreate
  the Caddy container when its image and Caddyfile are unchanged, so the new site file would not be loaded. Use
  `npm run stack:prod:caddy-reload` (graceful; a bad config is refused). Doc 15 and `SHARED_SERVER.md` corrected.
- `app proofrix shell` → `npm run stack:prod:caddy-reload` → `using config from file` / `adapted config to JSON`, no
  error. `https://proofrix.com` still `HTTP/2 200`.
- Result: done.

### Step 5 — Deploy key + clone (4 Dec 2026)
- `sudo bash /opt/apps/proofrix/deploy/vps/github-key.sh typingyatra` → key `deploy@vps-650088b4:typingyatra`
  (ED25519, fingerprint `SHA256:7n1SVmNu…`).
- First `ssh -T` → `Permission denied (publickey)`: the key had not been added on GitHub yet. Added in
  `Elvoroz-Tech/Typing-Hub` → Settings → Deploy keys (title `vps`, write access off).
- `sudo -u deploy ssh -T git@github-typingyatra` → `Hi Elvoroz-Tech/Typing-Hub! You've successfully authenticated…`.
- Clone into `/opt/apps/typingyatra`: 984 objects. HEAD `6e9e31c` "v2.6.2: VPS fixes …" = `origin/main`;
  `package.json` version 2.6.2. `app list` → `typingyatra /opt/apps/typingyatra main - 0 running`.
- From here the 5-minute health check includes Typing Yatra ("not answering" alerts until step 7 are expected).
- Result: done.

### Step 6 — .env for staging (4 Dec 2026)
- `app typingyatra shell` → `npm run env:setup` → `.env` created from 91 keys, 6 secrets generated → `nano .env`.
- Check (no values printed): `-rw------- deploy .env`; staging URL, ads / paid plans / Google login on, institutes off,
  `NEXT_PUBLIC_AI_AVAILABLE="1"`, `EMAIL_PROVIDER="twilio"`, `PAYMENT_PROVIDER="razorpay"`, `TRUSTED_PROXY_HOPS=1`,
  `TRUST_CLOUDFLARE=false`, `BACKUP_TIME="02:30"`; generated secrets `set (64)`; Twilio, Cloudinary, Google and
  Razorpay (live) keys set; `env:check` → all 91 keys; `stack:vps:config` → `CONFIG-OK`.
- **Caught before the first start:** `MONGODB_URI` still pointed at the **live** database (`/TypingYatra?`). Changed to
  `/TypingYatra_staging?` before anything ran — no data touched.
- `DB_COLLECTION_PREFIX`: `env:setup` wrote `TypingHub` (from `.env.example`); the owner set **`TypingYatra`**, the
  value on Vercel and on the PC. `.env.example`, the code default and docs 04/15/20 corrected to `TypingYatra`.
- Empty at first: `ANTHROPIC_API_KEY` (new key `typingyatra-vps` suggested), `NEXT_PUBLIC_GOOGLE_TAG_ID`,
  `NEXT_PUBLIC_CF_BEACON_TOKEN`, `INDEXNOW_KEY` (marked "Sensitive" on Vercel, so not readable there; all three are
  public and can be read from the live site).
- Four values filled (new Anthropic key; GA ID, beacon token and IndexNow key read from the live site); staging DB
  link confirmed (`staging 1 / live 0`).
- Result: done.

### Step 7 — First start (4 Dec 2026)
- `app typingyatra update` → image `typingyatra-app` built in 63 s; network `typingyatra_default`; app, backup and
  scheduler started; `health: https://staging.typingyatra.online/api/health -> 200`;
  `[typingyatra] deployed 6e9e31c v2.6.2 …`.
- `app typingyatra ps`: `typingyatra-app-1` Up (healthy), `typingyatra-backup-1`, `typingyatra-scheduler-1` Up. PORTS
  shows only the image's internal `3000/tcp` / `27017/tcp`, nothing published on the host.
- `free -h`: 1.1 GiB used of 11 GiB, swap 0 B used.
- Proofrix `audit.sh`: **0 FAIL, 0 WARN** — incl. "only Proofrix's Caddy publishes ports",
  `/opt/apps/typingyatra/.env is 600`, `/opt/apps/typingyatra matches its commit`, `staging.typingyatra.online
  certificate: 83 days left` (Cloudflare edge certificate), HSTS, `/.env -> 404`.
- From the PC: `/api/health` → `{"ok":true,"db":"up",…}`; `HTTP/2 200`, `server: cloudflare`,
  `x-robots-tag: noindex, nofollow`, CSP present (includes `static.cloudflareinsights.com`); `/.env` → 404; direct
  request to `15.235.199.103:443` → timeout (`000`).
- Result: done.

### Step 8 — First admin (4 Dec 2026)
- Bootstrap key copied by hand from `.env` (nano, not printed); `POST /api/admin/auth/bootstrap` from the PC with hidden
  `read -s` prompts → admin created. Key emptied in `.env`, `app typingyatra compose up -d app`, check → `EMPTY`.
- Admin sign-in at `/admin/login` works.
- 2FA setup: the setup key could not be entered in the authenticator ("Key value has illegal character") and there was
  no QR code. The key itself was valid base32 (A–Z, 2–7), but typed by hand the letters O / I are easily entered as
  0 / 1, which base32 does not have. Fix in v2.6.3: QR code generated on the server, key shown in groups of four in a
  monospace font with "no 0, 1, 8 or 9" and a Copy button. (Part of the shown key was pasted in a chat, masked; it was
  never activated, and the next "Set up 2FA" makes a new one.)
- v2.6.3 applied, `app typingyatra update`; 2FA set up with the QR code (owner: "done").
- Result: done.

### Step 8b — v2.7.0 prepared (4 Dec 2026)
- Admin-managed pricing (INR, USD = INR ÷ 95 rounded, India → INR / elsewhere → USD from Cloudflare's country),
  Razorpay plans created by the server, Pro activation without the webhook, ads hidden for Pro (Pro previously gave
  nothing), one admin level with 2FA required, fresh code for sensitive actions, one-time codes, email alerts, Admins
  and Audit log tabs. Zip `typingyatra_v2.7.0_pricing_admin.zip`. Tests 91/91 in the build environment; database parts
  are tested on staging (step 9).
- Applied and pushed; `app typingyatra update` → image built in 56 s, `health … -> 200`,
  `[typingyatra] deployed d7f0a38 v2.7.0 …`; app healthy.
- Result: done.

### Step 8c — v2.8.0 prepared (4 Dec 2026)
- Owner's request: codes (discount, free trial, gift; single and batch), free access for one / many members, add-ons
  (admin-defined; researched starting set), payments page with refunds, subscriptions management, filters / sort /
  advanced pagination on every list, modern admin UI keeping every feature. Decisions (owner): both coupon kinds, add-ons
  admin-defined + proposals, refunds and cancellations from the panel, **member pages untouched** — the code box and
  add-on list on `/user/subscription` wait for the owner's go-ahead.
- Zip `typingyatra_v2.8.0_admin_money.zip`. Tests 101/101, lint 0 errors, production build OK.
- Applied, pushed, `app typingyatra update` → `deployed 85dcd1d v2.8.0`, app healthy.
- Owner: Subscriptions, Admins and other pages empty; Members 0 entries; "Give free access" did nothing visible. The
  panel hid failed requests (blank / endless spinner). v2.8.1 shows every error on screen; cause on the server to be read
  from those messages and `app typingyatra logs app`.
- v2.8.1 applied → `deployed d3f3243 v2.8.1`, healthy. Owner: buttons that open dialogs (Create codes, Give free
  access, Add event…) still did nothing; no browser or server errors; overview looked old.
- **Cause:** ad blockers hide elements with classes starting `ad-`, which every admin class used. Not a server problem.
  v2.8.2 renames them to `tya-` (guard test added) and redesigns the overview. Rule recorded in doc 16.
- v2.8.2 applied and pushed, `app typingyatra update`; owner: dialogs open now.
- Result: done.

### Step 8d — v2.9.0 prepared (4 Dec 2026)
- Owner approved the member-page code box and add-on list ("do these properly and gracefully") and asked for the plans
  and everything else the paid side needs to be created by a script.
- New: store set-up (admin card + `scripts/ops/store.mjs status|setup`), 12 premium starter passages, starter codes
  LAUNCH20 / TRY7 / YEARLY15 (paused), Exam Mock Pack only on sale with ≥ 10 premium passages; `/user/subscription`
  gets "Have a code?" and Add-ons. Tests 109/109, production build OK, checked in headless Chrome.
- Applied, `app typingyatra update` → `deployed d329719 v2.9.0`. `store.mjs status` → plans MISSING, 0 premium
  passages; `store.mjs setup` → 12 passages added, 4 plans created (monthly INR `plan_U7xmfCB6LMzRKM`, monthly USD
  `plan_U7xmfbpfIyFaPB`, yearly INR `plan_U7xmfugiLUVDHN`, yearly USD `plan_U7xmgFYLwURWhQ` — USD accepted), starter
  codes created paused. "Ready to sell in India: yes"; only the webhook secret left (R7).
- Owner: the Plans page looked broken / old → v2.9.1 redesign of `/user/subscription` (owner asked for it).
- v2.9.1 applied (owner). Owner meant the ADMIN Subscriptions page → v2.9.2 redesign of it (member redesign kept).
- Result: v2.9.0 and v2.9.1 done; v2.9.2 delivered.
- Owner: member-page buttons (homepage Full screen, Exit, + / −, …) had no styles. Cause: focus.css, viz.css and
  responsive.css were never imported (already so in the original code). v2.9.3 imports them + guard test.
- v2.9.3 applied (styles fixed).
- Result: done.

### Step 9 — Staging tests (the list; tick and note results)
Admin panel
- [ ] Sign in with password + code; the **same code again** (sign out, sign in within 30 s with the same code) is refused.
- [ ] Admins tab: you are listed, 2FA "on". Audit log tab shows `admin.login` entries.
- [ ] A second admin (your other email): invite (asks for code) → email arrives + every admin gets "Admin invitation
      sent" → accept → sign in → **only the Security tab** until 2FA is set up → set up → full panel; everyone gets "New
      admin account created" and "Two-factor authentication turned on".
- [ ] Deactivate that admin (code) → they are signed out at once; email to all; reactivate works. Your own row has no
      Deactivate button.
Pricing and payments (live Razorpay keys — use your own account only)
- [ ] `app typingyatra exec app node scripts/ops/store.mjs setup` → every step ✔ or · (USD may be "!" with Razorpay's
      reason); `… store.mjs status` → "Ready to sell in India: yes". Admin → Subscriptions shows "ready to sell".
- [ ] Admin → Pricing shows ₹149 / $2 and ₹1,199 / $13. **Save prices** (code) → two INR plan ids appear; USD plan ids
      appear **or** the Razorpay reason why not (then enable international payments for subscriptions, save again).
      Every admin gets "Prices changed". Razorpay Dashboard → Subscriptions → Plans shows the new plans.
- [ ] `/user/subscription` from India shows ₹ only (monthly/yearly). From abroad (a VPN, or ask someone) shows $ only.
- [ ] Upgrade (monthly) → Razorpay page → pay → come back → "Waiting for the payment confirmation…" turns into "Pro is
      active" within a minute **without any webhook**; ads disappear on the typing pages.
- [ ] Cancel subscription → "ends on …"; in Razorpay the subscription shows cancelled at cycle end. Refund the payment
      in the Razorpay dashboard.
Codes, free access, add-ons, refunds (v2.8.0)
- [ ] Admin → Members: filters, sort, page size, Go to page all work; click a member → side panel.
- [ ] Give yourself (a test member) **Pro for 7 days** → email to admins; the member sees no ads; Free access shows it;
      revoke → ads back. The second action within 5 minutes does not ask for a code again.
- [ ] Codes → create a **gift** code (Ad-free Pass 30 days) and a **batch** of 5; CSV downloads; turn off the batch.
- [ ] Codes → switch on **LAUNCH20** and **TRY7**. As a member: redeem the gift code as a member; a 20 % **discount** code at checkout →
      Razorpay shows the lower price; a 7-day **trial** code → no charge now, status "Free trial".
- [ ] Subscriptions → Add-ons: the three starting add-ons are listed with USD prices; edit one price.
- [ ] Payments: the live test payment appears (amount, Razorpay id); **refund** it from the side panel → Razorpay shows
      the refund; admins get "Payment refunded".
- [ ] Passages: mark one approved passage premium → only a member with the Exam Mock Pack gets it.
Site basics
- [ ] Sign-up → verification email arrives (Twilio); sign-in; password reset email.
- [ ] Typing test (English and Hindi), a game, results dashboard; Google sign-in button appears and works.
- [ ] Certificate: issue one, open `/verify` with its code → valid.
- [ ] `/sitemap.xml`, `/robots.txt` load (staging URLs on staging — expected); `X-Robots-Tag: noindex, nofollow`.
- [ ] After 03:00 IST: `app typingyatra logs scheduler` → "cleanup call OK".
- [ ] After 02:30 IST: `app typingyatra logs backup`, `sudo ls -lh /opt/apps/typingyatra/backups`; next morning the
      Proofrix "Backup OK" includes `shared/typingyatra/`.

<!-- Next steps (fill in as they happen):
### Step 10 — First nightly backup + Proofrix backup includes it
### Step 11 — Live settings + live data check (4 Dec 2026, evening)
- Owner decided to go live the same day. Step 9 payment tests moved to after the switch (staging already used the live
  Razorpay keys).
- `.env` backed up as `.env.before-golive` (600). Changed: `NEXT_PUBLIC_SITE_URL=https://typingyatra.online`,
  `MONGODB_URI` → `/TypingYatra?`, `EXTRA_ALLOWED_ORIGINS=https://staging.typingyatra.online` (temporary, to test live
  data on the staging name), and the 5 secrets (first try: only 3 keys changed — the secrets had not been replaced;
  second try: 8 keys changed, all `set (64)`). Vercel shows these values as hidden, so they came from the owner's own copy.
- `npm run stack:vps:backup-now` **hung** at "scheduler up — nightly at 02:30": the backup service's entrypoint is the
  nightly timer, which ignores the command. Ctrl+C; ran with `--entrypoint bash` instead → backup written in 3 s.
  npm scripts and the restore commands fixed in v2.9.4.
- That backup was only **1.6 KB** → stopped before switching. Read-only listing (names + counts only): `TypingYatra` on
  `elvorozcluster` had 0 users, 0 passages, only rate-limit records; no other database on the cluster holds Typing Yatra
  data. Owner: the site is new, visitors test without accounts. **Conclusion: no live data to move, no certificates
  exist** (so the secrets cannot invalidate anything).
- Staging set-up copied into the live database (mongodump `--db=TypingYatra_staging` without `rate_limit_windows` and
  `auth_sessions` → mongorestore `--nsFrom TypingYatra_staging.* --nsTo TypingYatra.*`): **24 documents, 0 failed**
  (admin with 2FA, 12 premium passages, 3 add-ons, billing config with the 4 Razorpay plans, 3 starter codes).
  `store.mjs status` on live → "Ready to sell in India: yes". (First attempt used `--nsInclude` on mongodump, which only
  mongorestore has — nothing ran.)
- Admin sign-in then failed with "That authenticator code is incorrect or was already used" for every code. Cause:
  `JWT_ADMIN_SECRET` also encrypts the stored 2FA key; it had been replaced. Fix: the staging `JWT_ADMIN_SECRET`
  restored from `.env.before-golive` (no admins existed in the live database, so nothing depends on Vercel's value) →
  `compose up -d app` → **sign-in works**. Warning added to `.env.example` and doc 15.
- Result: done.

### Step 12 — Switch the domain (4 Dec 2026, ~21:00 IST)
- Proofrix: `typingyatra.caddy` enabled; `cloudflare-certs.sh` → `OK typingyatra.caddy -> typingyatra-origin.pem`;
  `caddy-validate` → Valid; `caddy-reload` OK.
- Cloudflare DNS: Vercel CNAMEs for apex and `www` deleted; `A @ 15.235.199.103`, `AAAA @ 2402:1f00:8000:800::16b1`,
  `CNAME www → typingyatra.online`, all Proxied; `staging` records deleted. Email, DKIM, DMARC, SPF, Google and Yandex
  TXT records unchanged.
- `/etc/proofrix/apps.conf`: health URL → `https://typingyatra.online/api/health`.
- Checks: `/api/health` → `{"ok":true,"db":"up"}`; `HTTP/2 200`, `server: cloudflare`, HSTS present, **no**
  `x-robots-tag`; `www` → `301 https://typingyatra.online/`; canonical `https://typingyatra.online`; sitemap only
  `https://typingyatra.online/…`; `/.env` → 404. Direct-IP test run **on the server itself** gave 308 (Caddy's HTTPS
  redirect — the firewall does not filter the host's own traffic); to be repeated from outside.
- Staging removed: `typingyatra-staging.caddy` deleted + reload; `EXTRA_ALLOWED_ORIGINS=""` + `compose up -d app`.
- **Rollback (first days):** put the two Vercel CNAMEs back (DNS only); Vercel still runs.
- Result: done — **typingyatra.online is served from the VPS.**
- After: direct IP from the owner's PC → timed out (good). Live payment works without the webhook. Search Console /
  Bing / Yandex re-indexing requested by the owner.
- v2.9.5 prepared: settings rows fold away while typing in Focus view (owner request).
### Step 13 — Post-switch checks (SEO, certificates, payments)
### Step 14 — Vercel retired
### Step 15 — Repo private
-->
