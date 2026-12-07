# 07 · Data models (MongoDB)

Model files: `src/models/*.ts`. Collections marked *legacy-compatible* use the same names/fields as the old Express backend so existing data loads without migration.

| Model | Collection | Purpose |
|---|---|---|
| `User` | `typingyatra_users` (from `${DB_COLLECTION_PREFIX}_User`; the live prefix is `TypingYatra`) | Accounts, stats, preferences, subscription |
| `Admin` | `typingyatra_admins` | Admin accounts, 2FA (secret encrypted, last used code step) |
| `Addon` | `typingyatra_addons` | v2.8.0: admin-defined add-ons (key, name, abilities, ₹ price, days, on sale) |
| `Grant` | `typingyatra_grants` | v2.8.0: ledger of Pro / add-ons given or bought (abilities copied, start/end, source, admin, code, payment unique, revoked) |
| `Coupon` | `typingyatra_coupons` | v2.8.0: discount / trial / gift codes, limits, validity, batch, discounted Razorpay plans |
| `Redemption` | `typingyatra_redemptions` | v2.8.0: one member using one code (unique per code + member), pending → done |
| `Payment` | `typingyatra_payments` | v2.8.0: payments through this site (subscription charges, add-ons) and refunds, amounts in paise / cents |
| `BillingConfig` | `typingyatra_billingconfigs` | v2.7.0: one document `main` — admin-managed prices (INR, derived USD, rate), Razorpay plan ids, Pro benefits list, price history |
| `AdminInvite` | `admin_invites` | Hashed single-use invitation tokens |
| `Session` | `auth_sessions` | Refresh-token sessions (hash only), TTL-expired |
| `TestResult` | `test_results` | One row per finished test/game (replaces the unbounded `testHistory` array) |
| `LeaderboardEntry` | `leaderboardentries` (*legacy-compatible*) | Best score per user + exam + language |
| `ExamCalendarEvent` | `examcalendarevents` (*legacy-compatible*) | Admin-managed exam dates |
| `Enquiry` | `contact_enquiries` | Contact form messages |
| `AuditLog` | `security_audit_logs` | Security events, 180-day TTL |
| `RateLimit` | `rate_limit_windows` | Rate-limit counters, TTL |

## User (key fields)
`name, email (lowercase), password (bcrypt, select:false), phone, avatar{data(url),publicId}, emailVerified, emailOtpHash/emailOtpExpires, passwordResetHash/passwordResetExpires, otpAttempts, xp, level, points, badges[], achievements[{id,unlockedAt}], streak{current,longest,lastDate}, bestWPM, bestAccuracy, totalTests, totalWords, totalTime(s), totalCharacters, totalErrors, weeklyGoal{target,done,weekStart}, problemKeys(Map key→count), preferences{theme,sound,handGuide,keyboardLayout,defaultLanguage,fontSize}, gameSettings, gameStats, drillProgress, dailyChallenge{lastDate,streak,totalCompleted}, socialLogins.google.id, subscription{provider,plan,status,razorpaySubscriptionId,stripeCustomerId,stripeSubscriptionId,currentPeriodEnd,cancelAtPeriodEnd,interval,currency,syncedAt}, loginAttempts, lockUntil, lastLogin, isActive, isBlocked, isDeleted, deletedAt, timestamps`.

Legacy fields (old `tokens` array, plaintext `otp`, B2B fields) remain in old documents but are ignored.

## TestResult
`user, kind(practice|exam|drill|daily|game), examId, mode, language, durationSec, wpm, rawWpm, netWpm, accuracy, consistency, correctChars, errorChars, totalChars, passed, mistakes{full,half}, problemKeys, createdAt` — indexes `{user,createdAt}` and `{user,kind,createdAt}`.

## Advertising (v2.10.0)
| Model | Holds |
|---|---|
| `AdCampaign` | one ad: creative, design, timing, targeting, schedule, weight / priority, caps (validated by `adCampaignSchema`, nested parts stored as plain objects), `seedKey` for the starter ads. v2.11.0: `media.width` / `media.height` (real file size) and `design.mediaSize` (auto / fixed px / % of real size) — older ads get the defaults when read |
| `AdPlacement` | `placementId` + saved `config` (no document = defaults from `src/data/adPlacements.ts`) |
| `AdSettings` | key `main`: site-wide settings + `seeded` (v2.11.0: `maxPerPage`, `oncePerPage`) |
| `AdStat` | daily counters per day × ad × placement (impressions, clicks, skips, completes); TTL 400 days; no visitor data |

## Visitor analytics (v2.10.0, doc 36)
| Model | Holds |
|---|---|
| `Visitor` | one browser (random id): first / last seen, visits, pages, time, member link, place, device, first source — TTL 400 days after last visit |
| `VisitSession` | one visit (30-min idle rule): start / end, pages, entry / exit, new?, source, UTM, place, device — TTL 400 days |
| `PageView` | page, title, time, time spent — TTL 400 days |
| `BotHit` | day × bot × page counts — TTL 180 days |
| `VisitCheck` (v2.11.0) | Counting check: day × outcome (counted, bot, admin, ignored, off, limited, invalid, foreign, error, noapp) counts — TTL 180 days |
| `VisitSettings` | key `main`: enabled, excludeAdmins, ignorePaths |

No IP addresses or cookies are stored.

## Indexes worth knowing
* Users: `{email,isDeleted}`, `{isDeleted,deletedAt}`, sparse `subscription.stripeCustomerId` and `subscription.razorpaySubscriptionId`.
* Leaderboard: unique `{user,examId,language}`, sort index `{examId,language,wpm}`.
* TTL: `auth_sessions.expiresAt`, `rate_limit_windows.expiresAt`, `security_audit_logs.createdAt` (180 days).

In production `autoIndex` is off — create indexes once from a dev run against the production DB, or in Atlas UI.
