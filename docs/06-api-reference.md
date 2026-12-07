# 06 · API reference

All endpoints are under `/api`, return JSON `{ success: boolean, message?, ...data }`, and are same-origin. Errors use HTTP status codes; some include a machine-readable `code` (`AUTH_REQUIRED`, `EMAIL_NOT_VERIFIED`, `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED`, `TOTP_REQUIRED`, `TOTP_INVALID`). `429` responses include `retryAfter` seconds.

Auth: **U** = signed-in user, **A** = admin (role in brackets), **—** = public, **C** = cron secret.

## User auth — `/api/user/auth/*`
| Method | Path | Auth | Body | Notes |
|---|---|---|---|---|
| POST | `/signup` | — | `{name,email,password}` | Creates unverified user, emails OTP. Re-signup of an unverified email resends the code |
| POST | `/send-email-otp` | — | `{email}` | Resend verification code (same answer whether or not the email exists) |
| POST | `/verify-email` | — | `{email,otp}` | Verifies and **signs in** (sets cookies) |
| POST | `/login` | — | `{email,password}` | `403 EMAIL_NOT_VERIFIED` (new code sent) · `423` locked |
| POST | `/refresh` | cookie | — | Rotates refresh token |
| POST | `/logout` | cookie | — | Revokes the session |
| GET | `/me` | U | — | `{ user }` |
| POST | `/forgot-password` | — | `{email}` | Always same answer |
| POST | `/reset-password` | — | `{email,otp,password}` | Signs out all devices, emails a notice |
| GET | `/google` → `/google/callback` | — | — | Only when Google login is enabled |

## Profile — `/api/user/profile/*` (all **U**)
| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET / PATCH | `/` | `{name?, phone?}` | |
| PATCH | `/preferences` | partial `{theme, sound, handGuide, keyboardLayout, defaultLanguage, fontSize}` | |
| POST | `/password` | `{currentPassword,newPassword}` | Signs out other devices |
| POST | `/avatar` | multipart `avatar` (JPG/PNG/WebP ≤ 2 MB) | Needs Cloudinary |
| POST | `/results` | `TestResultInput` (see validators) | Plausibility-checked; updates XP, level, streak, weekly goal, problem keys, achievements, leaderboard. Returns `{xpGained, unlocked[], user}` |
| GET | `/results` | `?page&limit&kind&days` | History + daily aggregates (incl. candle `open/close/low`) + by-kind + `hours` (weekday × hour, IST) + `recent` (last 300, compact) + problem keys |
| POST | `/progress` | `{results: TestResultInput[] ≤50}` | Imports guest results after sign-in |
| GET / DELETE | `/sessions` | — | List devices / sign out all others |
| GET | `/export` | — | JSON download of profile + results |
| POST | `/stats-reset` | `{confirm:"RESET"}` | |
| DELETE | `/account` | `{password?, confirm:"DELETE"}` | Soft delete; purged after 30 days |

## Public
| Method | Path | Notes |
|---|---|---|
| GET | `/api/leaderboard/[examId]?language&limit` | Top entries + your rank if signed in |
| GET | `/api/exam-calendar` | Active events (−3 to +180 days), edge-cached 10 min |
| POST | `/api/contact` | `{name,email,subject,message,website(honeypot)}` |
| GET | `/api/health` | `{ok, db}` — 503 when the DB is down |
| GET | `/api/campaigns/live` | Ad feed (v2.10.0): active ads, enabled placements, display settings; `{enabled:false}` when ads are off or the DB is down; cached 30 s |
| POST | `/api/presence` | Visitor analytics beacon (v2.10.0, doc 36), sent by the inline script (v2.11.0): `{t:"view",vid,sid,path,…}` → `{pv}` or `{t:"leave",pv,sid,ms,a}`; 120/min per IP; bots counted apart; always 200 — every view is recorded by outcome in `VisitCheck` |
| POST | `/api/campaigns/event` | `{events:[{a:adId,p:placement,t:"i"|"c"|"s"|"f"}] ≤30}` — ad counters (daily totals only); 240/min per IP, extra dropped silently |
| GET | `/api/user/auth/me` | `{user}`; guests without session cookies get `200 {user:null}` (401 only for an expired session) |
| POST | `/api/certificates` | **U** `{resultId}` — issue a signed certificate (rules in doc 32); 201 new, 200 existing/reused |
| GET | `/api/certificates` | **U** my certificates |
| GET | `/api/certificates/[code]` | Public verification JSON incl. `status` (valid/legacy/revoked/tampered) and signature |
| GET | `/api/certificates/[code]/pdf` | Public A4 PDF (30 per 10 min per IP); 410 revoked, 409 tampered |
| GET | `/api/certificates/public-key` | Ed25519 public key (PEM, raw, fingerprint) + payload format |
| GET | `/api/cron/cleanup` | **C** — `Authorization: Bearer <CRON_SECRET>` |

## Billing — `/api/subscription/*` (404 unless paid plans are enabled)
Provider chosen by `PAYMENT_PROVIDER` (`razorpay` default, `stripe` alternative).

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/plans` | — | Display catalog + `provider` |
| GET | `/status` | U | `{plan,status,currentPeriodEnd,cancelAtPeriodEnd,provider,isPro}` |
| POST | `/checkout` | U | `{currency:"inr"|"usd"}` → `{url}` (Razorpay subscription `short_url` or Stripe Checkout) |
| POST | `/cancel` | U | Razorpay: cancel at end of cycle |
| POST | `/portal` | U | Stripe only: Billing Portal URL |
| POST | `/razorpay-webhook` | Razorpay signature | Source of truth for Razorpay subscriptions |
| POST | `/webhook` | Stripe signature | Source of truth for Stripe subscriptions (only when provider is Stripe) |

## Admin — `/api/admin/*`
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/bootstrap` | bootstrap key | First Super Admin only |
| POST | `/auth/login` | — | `{email,password,totp?}` |
| POST | `/auth/refresh`, `/auth/logout` | cookie | |
| GET | `/auth/me` | A | |
| POST | `/auth/mfa/setup` → `/auth/mfa/enable` `{code}` · `/auth/mfa/disable` `{password,code}` | A | |
| GET / POST | `/invitations` | A (Super) | Create returns a one-time link |
| DELETE | `/invitations/[id]` | A (Super) | Revoke |
| POST | `/invitations/accept` | token | `{token,name,password}` |
| GET | `/overview` | A | Stats, top exams, recent security events |
| GET / POST | `/exam-calendar` | A (Super/Admin for POST) | |
| PATCH / DELETE | `/exam-calendar/[id]` | A (Super/Admin) | |
| GET | `/users?search&page` | A | |
| PATCH | `/users/[id]` | A (Super/Admin) | `{blocked, reason?}` — blocking revokes sessions |
| GET | `/enquiries` · PATCH `/enquiries/[id]` `{status}` | A | |


## Advertising admin — `/api/admin/campaigns/*` (v2.10.0, all **A**)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/admin/campaigns` | List: `status`, `kind`, `placement`, `q`, sort `name/status/priority/weight/createdAt/updatedAt`; rows carry all-time counts; `counts` per status. Creates the starter ads once |
| POST | `/api/admin/campaigns` | Create (full `adCampaignSchema`) or `{duplicateOf}` → paused copy |
| GET / PUT / PATCH / DELETE | `/api/admin/campaigns/[id]` | One ad + counts · save whole ad · quick `{status?, priority?, weight?}` · delete (past counts stay) |
| GET | `/api/admin/campaigns/placements` | Every placement + effective config + ads that can show there + 30-day counts |
| PUT / DELETE | `/api/admin/campaigns/placements/[id]` | Save `placementConfigSchema` · reset to defaults |
| GET / PUT | `/api/admin/campaigns/settings` | Site-wide ad settings (+ `buildEnabled`, `uploads`) |
| GET | `/api/admin/campaigns/stats` | `?days=7|30|90|365&ad=` totals, per day, per ad, per placement |
| POST | `/api/admin/campaigns/upload` | multipart `file`: JPG/PNG/WebP/GIF ≤ 5 MB or MP4/WebM ≤ 40 MB → Cloudinary (503 when not configured); 30/hour |

Every admin action here is in the audit log (`admin.ad_*`).
