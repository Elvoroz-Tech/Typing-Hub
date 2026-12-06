# 04 · Configuration & feature flags

All configuration is environment variables. Template: `/.env.example`. Server values are validated at first use by `src/lib/server/env.ts` (zod); an empty value (`KEY=""`) counts as **not set**.

## Renaming the site (one variable)
```env
NEXT_PUBLIC_APP_NAME="NewName"
```
Then **redeploy** (NEXT_PUBLIC values are compiled into the build; on the VPS: `app typingyatra update` — a restart is not enough). This changes: header/footer logo, every page title and meta description, Open Graph image, app icon letter, PWA manifest, JSON-LD, email subjects and bodies, legal pages, game/admin labels and the data-export filename.

It does **not** change the database: collection names use `DB_COLLECTION_PREFIX` (`<prefix>_User` → collection `<prefix lowercased>_users`). Typing Yatra's live value is **`TypingYatra`** (set on Vercel and on the owner's PC; the code default matches since v2.6.2 — older docs said `TypingHub`). Never change the prefix on an existing database, or existing users will seem to disappear; when moving servers or databases, copy it exactly.

To move domains, change `NEXT_PUBLIC_SITE_URL` (canonical URLs, sitemap, OAuth redirect, email links) and redeploy.

## Feature switches
| Variable | Default | When `true` |
|---|---|---|
| `NEXT_PUBLIC_ENABLE_ADS` | `false` | Ads can appear; everything else (ads, placements, timing, pages) is set in Admin → Advertising (doc 12). **Build time:** rebuild after changing. Also allows `https:` images/videos in the CSP |
| `NEXT_PUBLIC_ENABLE_PAID_PLANS` | `false` | `/user/subscription`, upgrade links, billing APIs for the provider in `PAYMENT_PROVIDER` (Razorpay default, Stripe alternative), Pro gating |
| `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN` | `false` | "Continue with Google" button + `/api/user/auth/google` (also needs client id/secret) |
| `NEXT_PUBLIC_ENABLE_INSTITUTES` | `false` | `/institute` + `/api/institutes/*` (teacher batches). Keep off on Vercel |
| `NEXT_PUBLIC_ENABLE_PWA` | `true` | Service worker, install button, offline practice |
| `NEXT_PUBLIC_CF_BEACON_TOKEN` | empty | Cloudflare Web Analytics beacon (needed when the domain isn't proxied by Cloudflare). Also opens the CSP for Cloudflare's two hosts |
| `NEXT_PUBLIC_ENABLE_BRAND_INTRO` | `true` | "Welcome to the Elvoroz family" door intro on page load (doc 29) |
| `NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS` | `2` | Minimum hours before the intro shows again in the same browser |
| AI keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`) | empty | AI rewording/variety on top of the fallbacks. Read once per deploy; `AI_MODE=off` forces fallback. Limits: `AI_DAILY_BUDGET`, `AI_RATE_*`, `AI_TIMEOUT_MS`, abuse guard `AI_USER_*`, `AI_IP_DAILY`, `AI_GLOBAL_PER_MINUTE`, token budgets, `AI_STRIKE_LIMIT`, `AI_BAN_HOURS` (doc 21) |
| `NEXT_PUBLIC_AI_AVAILABLE` | empty | **Docker/VPS:** set `1` when an AI key is set. The Docker build never sees the keys (they are runtime-only so they are not stored in the image), so this tells the browser to use the AI endpoints. On Vercel leave it empty (detected from the keys). `0` forces the browser fallback |
| `NEXT_PUBLIC_GOOGLE_TAG_ID` | empty | Google Analytics 4 (`G-…`); opens the CSP for Google's hosts only when the ID is valid (doc 33) |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION` | empty | Search console verification meta tags (doc 28). Typing Yatra verifies by DNS TXT (Google, Yandex) and Search Console import (Bing), so they stay empty |

**Vercel free plan:** keep ads and paid plans `false` — the Hobby plan forbids commercial use. **VPS:** set them to `true` in `.env` and rebuild.

## Full variable reference
| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | yes | Public site name |
| `NEXT_PUBLIC_APP_SHORT_NAME` | no | PWA label |
| `NEXT_PUBLIC_APP_TAGLINE`, `NEXT_PUBLIC_APP_DESCRIPTION` | no | Override default SEO copy (empty = the built-in text in `src/config/site.ts`, which the live site uses) |
| `NEXT_PUBLIC_SITE_URL` | yes | e.g. `https://example.com` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | no | Shown on contact/legal pages, default sender |
| `NEXT_PUBLIC_PUBLISHER_NAME` / `_URL` | no | Footer credit + JSON-LD (default Elvoroz) |
| `MONGODB_URI` | yes | Atlas connection string |
| `DB_COLLECTION_PREFIX` | no | `TypingYatra` (live value and default) — must equal the live data's prefix; never change |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | yes | ≥ 32 chars each |
| `JWT_ADMIN_SECRET` | recommended | ≥ 32 chars; also keys admin 2FA secret encryption |
| `ACCESS_TOKEN_TTL_MIN` | no | Default 15 |
| `REFRESH_TOKEN_TTL_DAYS` | no | Default 30 |
| `BCRYPT_SALT_ROUNDS` | no | 10–15, default 12 |
| `MAX_LOGIN_ATTEMPTS`, `LOCK_TIME_MIN` | no | Account lockout (5 / 30) |
| `ADMIN_BOOTSTRAP_KEY` | first run only | ≥ 24 chars; remove afterwards |
| `CERT_SIGNING_SECRET` | recommended | ≥ 32 chars; signs certificates (doc 32; falls back to `JWT_SECRET`). Never change it after certificates exist; when moving servers copy it exactly |
| `INDEXNOW_KEY` | no | Served at `/indexnow.txt`; used by `npm run seo:indexnow` (doc 13) |
| `ROBOTS_BLOCK_AI_TRAINING` | no | `1` = robots.txt disallows AI-training crawlers (never Google Search) |
| `CRON_SECRET` | yes in prod | ≥ 16 chars; protects `/api/cron/cleanup` |
| `EXTRA_ALLOWED_ORIGINS` | no | Extra origins allowed to POST |
| `EMAIL_PROVIDER` | no | `twilio` (Twilio Email API, production) · `console` (prints to the server log, dev). Nothing else is supported |
| `TWILIO_EMAIL_API_KEY`, `TWILIO_EMAIL_API_SECRET` | for twilio | API key `SK…` + secret; the sender domain must be **Verified** in Twilio → Communications → Email → Domains |
| `EMAIL_FROM`, `EMAIL_FROM_NAME`, `CONTACT_EMAIL` | no | Sender address and name; contact address shown under every email |
| `CLOUDINARY_*` | for avatars | Without it, avatar upload returns 503 |
| `GOOGLE_CLIENT_ID/SECRET` | for Google login | Redirect URI `<SITE_URL>/api/user/auth/google/callback` |
| `PAYMENT_PROVIDER` | no | `razorpay` (default) or `stripe`. Also a Docker build arg (decides whether Stripe hosts go into the CSP) |
| `AI_MODE` | no | `auto` / `off`. Also a Docker build arg, so `off` hides AI in the browser too |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | for paid plans (Razorpay) | Prices and plans are set in Admin → Pricing, which creates the Razorpay plans (doc 12) |
| `RAZORPAY_WEBHOOK_SECRET` | after Razorpay verifies the site | Optional before that: Pro is also switched on by asking Razorpay directly |
| `RAZORPAY_PLAN_PRO_INR`, `RAZORPAY_PLAN_PRO_USD` | no | Leave empty; only a fallback for an older monthly plan until the first save in Admin → Pricing |
| `STRIPE_*` | for paid plans (Stripe) | See doc 12 |
| `SITE_DOMAIN`, `BACKUP_TIME`, `BACKUP_RETENTION_DAYS`, `BACKUP_MAX_GB` | VPS only | See doc 15 |
| `WEB_PORT` | PC / own server | Host port for `npm run docker:up` (default `3200`, bound to 127.0.0.1). Not used on the shared VPS |
| `TRUSTED_PROXY_HOPS` | VPS | How many proxies sit in front (default `1`). Behind Proofrix's Caddy keep `1`: Caddy rewrites `X-Forwarded-For` to the real visitor IP |
| `TRUST_CLOUDFLARE` | VPS | `true` reads `CF-Connecting-IP`. Keep `false` on the shared VPS (Caddy already handles Cloudflare); only for a server where Cloudflare connects to the app directly |
| `TY_APP_MEM`, `TY_BACKUP_MEM` | VPS | Container memory ceilings (default `768m` / `384m`; docs/SHARED_SERVER.md §4) |
| `ENABLE_REALTIME`, `TRUST_PROXY_HEADERS` | VPS only | Reserved switches |

Optional integrations never crash the app; the related endpoint answers `503` with a clear message.
