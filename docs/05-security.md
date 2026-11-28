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
* `mongoose.set("sanitizeFilter")` blocks query-operator injection; admin search escapes regex. Operators **our code** writes must be wrapped with `op()` from `lib/server/db.ts` (`{ expiresAt: op({ $gt: now }) }`) — unwrapped, Mongoose turns them into `$eq` and the query silently matches nothing (fixed in v2.4.1 for sessions, sign-out-other-devices, invitations, certificates cooldown, cleanup cron, calendar, leaderboard rank, admin counts).
* Avatar uploads: 2 MB cap, MIME allow-list **and** magic-byte check, re-encoded by Cloudinary.
* Contact form: honeypot field + per-IP and per-email limits.
* Results: server **plausibility check** — WPM must match characters ÷ time (±15%), accuracy must match keystrokes, >250 WPM sustained is rejected → leaderboard can't be trivially forged.

## Rate limits (`rateLimit.ts`)
Fixed windows stored in MongoDB (`rate_limit_windows`, TTL index) so they work across serverless instances; falls back to per-instance memory if the DB is unreachable (AI limits instead fail CLOSED — doc 21).

The client IP comes from `clientIp()` in `http.ts`: the entry `TRUSTED_PROXY_HOPS` from the RIGHT of `X-Forwarded-For` (the one our proxy wrote) — the left entries are client-controlled and are ignored. `TRUST_CLOUDFLARE=true` reads `CF-Connecting-IP`; on Vercel `x-vercel-forwarded-for` is used. IPv6 is grouped per /64.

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
| AI endpoint | 30 / min / IP, then the AI guard (doc 21) |

## Admin hardening
Separate cookies/secret/audience, 12-hour max session, TOTP 2FA (RFC 6238, secrets AES-256-GCM encrypted at rest), invite-only accounts (48-hour single-use tokens stored hashed), first admin only via one-time bootstrap key, role checks (`Super Admin`, `Admin`, `Support`, `Read Only`), audit log for every sign-in and admin action (`security_audit_logs`, 180-day TTL).

## HTTP headers (`next.config.ts`)
CSP (`default-src 'self'`, no third-party scripts, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`; Stripe hosts only when paid plans are on and Stripe is the provider; Razorpay uses a redirect and needs none), HSTS (2 years, preload), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP, `poweredByHeader: false`, `Cache-Control: no-store` on all APIs.

**CSP trade-off:** `script-src` includes `'unsafe-inline'` because Next.js injects inline bootstrap scripts; a nonce would force every page to render dynamically (slower, costs more on the free tier, worse SEO). Risk is reduced by React's escaping, JSON-LD escaping (`JsonLd.tsx`) and having no third-party script hosts.

## Other
* Open-redirect protection on `?next=` after login.
* Google OAuth uses PKCE + state cookie and requires a verified Google email.
* Payment webhooks verify signatures against the raw body (Razorpay: HMAC-SHA256 with timing-safe compare; Stripe: `constructEvent`) and are idempotent (status is set, not toggled).
* Errors never leak stack traces in production; unexpected errors are logged server-side.
* Docker: non-root user, read-only filesystem, `no-new-privileges`, app port bound to localhost only.
