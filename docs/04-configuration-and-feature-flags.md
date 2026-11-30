# 04 · Configuration & feature flags

All configuration is environment variables. Template: `/.env.example`. Server values are validated at first use by `src/lib/server/env.ts` (zod); an empty value (`KEY=""`) counts as **not set**.

## Renaming the site (one variable)
```env
NEXT_PUBLIC_APP_NAME="NewName"
```
Then **redeploy** (NEXT_PUBLIC values are compiled into the build). This changes: header/footer logo, every page title and meta description, Open Graph image, app icon letter, PWA manifest, JSON-LD, email subjects and bodies, legal pages, game/admin labels and the data-export filename.

It does **not** change the database: collection names use `DB_COLLECTION_PREFIX` (default `TypingHub`, matching the old backend's `${APP_NAME}_User` → `typinghub_users`). Never change the prefix after launch, or existing users will seem to disappear.

The official name and domain are **Typing Yatra** / **https://typingyatra.online** (the defaults when the variables are empty). The database prefix stays `TypingHub`.

Keep `.env` complete with `npm run env:setup` (adds any keys missing from `.env.example`, never overwrites values) and `npm run env:check`.

To move domains, change `NEXT_PUBLIC_SITE_URL` (canonical URLs, sitemap, OAuth redirect, email links) and redeploy.

## Feature switches
| Variable | Default | When `true` |
|---|---|---|
| `NEXT_PUBLIC_ENABLE_ADS` | `false` | Reforix ad slots + timed interstitials appear (see doc 12) |
| `NEXT_PUBLIC_ENABLE_PAID_PLANS` | `false` | `/user/subscription`, upgrade links, billing APIs for the provider in `PAYMENT_PROVIDER` (Razorpay default, Stripe alternative), Pro gating |
| `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN` | `false` | "Continue with Google" button + `/api/user/auth/google` (also needs client id/secret) |
| `NEXT_PUBLIC_ENABLE_INSTITUTES` | `false` | `/institute` + `/api/institutes/*` (teacher batches). Keep off on Vercel |
| `NEXT_PUBLIC_ENABLE_PWA` | `true` | Service worker, install button, offline practice |
| `NEXT_PUBLIC_ENABLE_BRAND_INTRO` | `true` | "Welcome to the Elvoroz family" door intro on page load (doc 29) |
| `NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS` | `2` | Minimum hours before the intro shows again in the same browser |
| AI keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`) | empty | AI rewording/variety on top of the fallbacks. Read once per deploy; `AI_MODE=off` forces fallback. Limits: `AI_DAILY_BUDGET`, `AI_RATE_*`, `AI_TIMEOUT_MS` (doc 21) |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION` | empty | Search console verification meta tags (doc 28) |
| `INDEXNOW_KEY` | empty | IndexNow key (8–128 letters/digits/dashes), served at `/indexnow.txt`; `npm run seo:indexnow` pings Bing & co. (doc 13) |
| `ROBOTS_BLOCK_AI_TRAINING` | `0` | `1` = robots.txt asks GPTBot, CCBot, Google-Extended, ClaudeBot not to crawl. Never affects Google Search |
| `NEXT_PUBLIC_GOOGLE_TAG_ID` | empty | Google Analytics / Google tag ID (`G-…`). Empty = no tracking script. Rebuild after changing (doc 33) |

**Vercel free plan:** keep ads and paid plans `false` — the Hobby plan forbids commercial use. **VPS:** set them to `true` in `.env` and rebuild.

## Full variable reference
| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | yes | Public site name |
| `NEXT_PUBLIC_APP_SHORT_NAME` | no | PWA label |
| `NEXT_PUBLIC_APP_TAGLINE`, `NEXT_PUBLIC_APP_DESCRIPTION` | no | Override default SEO copy |
| `NEXT_PUBLIC_SITE_URL` | yes | e.g. `https://example.com` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | no | Shown on contact/legal pages, default sender |
| `NEXT_PUBLIC_PUBLISHER_NAME` / `_URL` | no | Footer credit + JSON-LD (default Elvoroz) |
| `MONGODB_URI` | yes | Atlas connection string |
| `DB_COLLECTION_PREFIX` | no | Default `TypingHub` — never change |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | yes | ≥ 32 chars each |
| `JWT_ADMIN_SECRET` | recommended | ≥ 32 chars; also keys admin 2FA secret encryption |
| `ACCESS_TOKEN_TTL_MIN` | no | Default 15 |
| `REFRESH_TOKEN_TTL_DAYS` | no | Default 30 |
| `BCRYPT_SALT_ROUNDS` | no | 10–15, default 12 |
| `MAX_LOGIN_ATTEMPTS`, `LOCK_TIME_MIN` | no | Account lockout (5 / 30) |
| `ADMIN_BOOTSTRAP_KEY` | first run only | ≥ 24 chars; remove afterwards |
| `CRON_SECRET` | yes in prod | ≥ 16 chars; protects `/api/cron/cleanup` |
| `CERT_SIGNING_SECRET` | recommended | ≥ 32 chars; derives the Ed25519 certificate key. Set once, never change (doc 32). Empty = derived from `JWT_SECRET` |
| `EXTRA_ALLOWED_ORIGINS` | no | Extra origins allowed to POST |
| `EMAIL_PROVIDER` | no | `twilio` (production) · `console` (local dev; also used automatically in dev when Twilio keys are empty) |
| `TWILIO_EMAIL_API_KEY`, `TWILIO_EMAIL_API_SECRET` | with twilio | Twilio API Key SID + secret — `POST https://comms.twilio.com/v1/Emails`, HTTP Basic auth |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | no | Sender, default `noreply@typingyatra.online` / "Typing Yatra" |
| `CONTACT_EMAIL` | no | Shown at the bottom of every email ("Questions? Write to …"), default `contact@typingyatra.online` |
| `CLOUDINARY_*` | for avatars | Without it, avatar upload returns 503 |
| `GOOGLE_CLIENT_ID/SECRET` | for Google login | Redirect URI `<SITE_URL>/api/user/auth/google/callback` |
| `PAYMENT_PROVIDER` | no | `razorpay` (default) or `stripe` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_PRO_INR`, `RAZORPAY_PLAN_PRO_USD` | for paid plans (Razorpay) | See doc 12 |
| `STRIPE_*` | for paid plans (Stripe) | See doc 12 |
| `SITE_DOMAIN`, `BACKUP_TIME`, `BACKUP_RETENTION_DAYS`, `BACKUP_MAX_GB` | VPS only | See doc 15 |
| `ENABLE_REALTIME`, `TRUST_PROXY_HEADERS` | VPS only | Reserved switches |

Optional integrations never crash the app; the related endpoint answers `503` with a clear message.
