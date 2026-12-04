# 05 · Security

## Authentication & sessions (`src/lib/server/auth.ts`)
| Piece | Design |
|---|---|
| Access token | HS256 JWT, **15 min**, audience-bound (`typinghub:user` vs `typinghub:admin`), separate secrets per kind, httpOnly cookie |
| Refresh token | 256-bit random string in a second httpOnly cookie; **only its SHA-256 is stored** (`auth_sessions`) |
| Rotation | Every refresh issues a new refresh token; the old hash moves to `previousHashes` |
| Theft detection | Presenting an already-rotated token **revokes the whole session family** |
| Revocation | Every request checks the session isn't revoked → logout, password change and admin blocking take effect immediately |
| Cookies | `httpOnly`, `SameSite=Lax`, `Secure` + `__Host-` prefix in production |
| Passwords | bcrypt (12 rounds, compatible with legacy hashes), 8–128 chars with upper/lower/digit; admins 12+ |
| Timing | Login runs bcrypt even for unknown emails so response time doesn't reveal accounts |
| Lockout | 5 failed logins → 30-min lock (configurable); admins: 5 → 30 min |

## One-time codes (`otp.ts`)
6 digits from `crypto.randomInt`, stored as `sha256(purpose:userId:code)` (never plaintext — the old backend stored them in plain text), 10-minute expiry, max 5 wrong guesses, purpose-bound (verify ≠ reset), timing-safe comparison.

## Account enumeration
`forgot-password` and `send-email-otp` always return the same message. Login returns one generic error for unknown email and wrong password.

## CSRF
SameSite cookies **plus** an explicit Origin/Sec-Fetch-Site check on every state-changing API request (`assertSameOrigin`). OAuth callbacks and webhooks are the only routes that skip it (they have their own state/signature checks).

## Input handling
* zod schemas for every body/query (`src/lib/shared/validators.ts`, shared with forms).
* JSON body limit 256 KB, `Content-Type` enforced.
* `mongoose.set("sanitizeFilter")` blocks query-operator injection; admin search escapes regex.
* Avatar uploads: 2 MB cap, MIME allow-list **and** magic-byte check, re-encoded by Cloudinary.
* Contact form: honeypot field + per-IP and per-email limits.
* Results: server **plausibility check** — WPM must match characters ÷ time (±15%), accuracy must match keystrokes, >250 WPM sustained is rejected → leaderboard can't be trivially forged.

## Rate limits (`rateLimit.ts`)
Fixed windows stored in MongoDB (`rate_limit_windows`, TTL index) so they work across serverless instances; falls back to per-instance memory if the DB is unreachable.

| Bucket | Limit |
|---|---|
| signup | 5 / 15 min / IP |
| login | 10 / 15 min / IP and 8 / 15 min / email |
| OTP send | 3 / 5 min / IP and / email |
| OTP verify, reset | 10 / 15 min / IP |
| password reset request | 3 / hour / IP and / email |
| refresh | 60 / 15 min / IP |
| save result | 60 / 10 min / user |
| contact | 3 / hour / IP and / email |
| avatar upload | 5 / hour / user |
| admin login | 5 / 15 min / IP and / email |
| checkout | 10 / hour / user |

## Admin hardening
Separate cookies/secret/audience, 12-hour max session, TOTP 2FA (RFC 6238, secrets AES-256-GCM encrypted at rest) **required for every admin** (the server refuses every admin action until it is on, v2.7.0), each code accepted **once** (last step stored atomically), a **fresh code for sensitive actions** (prices, inviting / deactivating admins, turning 2FA off with password + code), no 2FA change while it is on, email alerts to all admins for admin and 2FA changes and price changes, invite-only accounts (48-hour single-use tokens stored hashed), first admin only via one-time bootstrap key, one admin level (all admins have full rights; the protections above replace roles), audit log for every sign-in and admin action (`security_audit_logs`, 180-day TTL) with an Audit log tab. Details: doc 16.

## HTTP headers (`next.config.ts`)
CSP (`default-src 'self'`, no third-party scripts, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`; Stripe hosts only when paid plans are on and Stripe is the provider; Razorpay uses a redirect and needs none), HSTS (2 years, preload), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP, `poweredByHeader: false`, `Cache-Control: no-store` on all APIs.

**CSP trade-off:** `script-src` includes `'unsafe-inline'` because Next.js injects inline bootstrap scripts; a nonce would force every page to render dynamically (slower, costs more on the free tier, worse SEO). Risk is reduced by React's escaping, JSON-LD escaping (`JsonLd.tsx`) and having no third-party script hosts.

## Other
* Open-redirect protection on `?next=` after login.
* Google OAuth uses PKCE + state cookie and requires a verified Google email.
* Admin money powers (v2.8.0: free access, codes, add-ons, refunds, cancellations, bulk block) need a fresh authenticator code or the 5-minute confirmed window of that session, are audit-logged, and the large ones are emailed to every admin. Premium passages are answered `private, no-store` so a cache never hands them to others. The payments ledger records only this site's Razorpay objects (shared account). Every new Mongo filter is checked against Mongoose's real `sanitizeFilter` in `tests/admin-v28.test.ts`.
* Payments: the currency is decided on the server from Cloudflare's `CF-IPCountry` (India → INR, elsewhere → USD), never by the browser; a subscription fetched from Razorpay is applied only to the user named in its `notes.userId`.
* Payment webhooks verify signatures against the raw body (Razorpay: HMAC-SHA256 with timing-safe compare; Stripe: `constructEvent`) and are idempotent (status is set, not toggled).
* Errors never leak stack traces in production; unexpected errors are logged server-side.
* Docker: non-root user, read-only filesystem, `no-new-privileges`, **every Linux capability dropped** (`cap_drop: ALL`) for `app` and `scheduler`, memory/process limits; on the shared VPS no host ports at all (Proofrix's Caddy reaches the app on the `edge` network), on a PC the port is bound to 127.0.0.1. API keys and secrets are runtime-only, never Docker build args (build args are stored in the image history). The nightly backup passes the database link through a private config file, never on a command line.

## Third-party scripts in the CSP
The CSP (`next.config.ts`) allows no outside script hosts by default. Exceptions are added only when their feature is configured:
* Stripe (`js.stripe.com`, `api.stripe.com`, `checkout.stripe.com`) — paid plans on with `PAYMENT_PROVIDER=stripe`.
* Cloudflare Web Analytics (`static.cloudflareinsights.com` script, `cloudflareinsights.com` connect) — `NEXT_PUBLIC_CF_BEACON_TOKEN` set.
* Google tag / GA4 (`www.googletagmanager.com` script; `*.google-analytics.com`, `*.analytics.google.com`, `*.googletagmanager.com` connect and img) — `NEXT_PUBLIC_GOOGLE_TAG_ID` is a valid `G-`/`GT-`/`AW-`/`DC-` ID (same test as `src/lib/client/analytics.ts`). `tests/deploy-config.test.ts` checks this.
Any other analytics/ads host must be added here too, or the browser blocks it silently (no request, often no visible error).
