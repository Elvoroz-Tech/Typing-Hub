# 07 · Data models (MongoDB)

Model files: `src/models/*.ts`. Collections marked *legacy-compatible* use the same names/fields as the old Express backend so existing data loads without migration.

| Model | Collection | Purpose |
|---|---|---|
| `User` | `typinghub_users` (*legacy-compatible*, from `${DB_COLLECTION_PREFIX}_User`) | Accounts, stats, preferences, subscription |
| `Admin` | `typinghub_admins` (*legacy-compatible*) | Admin accounts, role, 2FA |
| `AdminInvite` | `admin_invites` | Hashed single-use invitation tokens |
| `Session` | `auth_sessions` | Refresh-token sessions (hash only), TTL-expired |
| `TestResult` | `test_results` | One row per finished test/game (replaces the unbounded `testHistory` array) |
| `LeaderboardEntry` | `leaderboardentries` (*legacy-compatible*) | Best score per user + exam + language |
| `ExamCalendarEvent` | `examcalendarevents` (*legacy-compatible*) | Admin-managed exam dates |
| `Enquiry` | `contact_enquiries` | Contact form messages |
| `AuditLog` | `security_audit_logs` | Security events, 180-day TTL |
| `RateLimit` | `rate_limit_windows` | Rate-limit counters, TTL |

## User (key fields)
`name, email (lowercase), password (bcrypt, select:false), phone, avatar{data(url),publicId}, emailVerified, emailOtpHash/emailOtpExpires, passwordResetHash/passwordResetExpires, otpAttempts, xp, level, points, badges[], achievements[{id,unlockedAt}], streak{current,longest,lastDate}, bestWPM, bestAccuracy, totalTests, totalWords, totalTime(s), totalCharacters, totalErrors, weeklyGoal{target,done,weekStart}, problemKeys(Map key→count), preferences{theme,sound,handGuide,keyboardLayout,defaultLanguage,fontSize}, gameSettings, gameStats, drillProgress, dailyChallenge{lastDate,streak,totalCompleted}, socialLogins.google.id, subscription{provider,plan,status,razorpaySubscriptionId,stripeCustomerId,stripeSubscriptionId,currentPeriodEnd,cancelAtPeriodEnd}, loginAttempts, lockUntil, lastLogin, isActive, isBlocked, isDeleted, deletedAt, timestamps`.

Legacy fields (old `tokens` array, plaintext `otp`, B2B fields) remain in old documents but are ignored.

## TestResult
`user, kind(practice|exam|drill|daily|game), examId, mode, language, durationSec, wpm, rawWpm, netWpm, accuracy, consistency, correctChars, errorChars, totalChars, passed, mistakes{full,half}, problemKeys, createdAt` — indexes `{user,createdAt}` and `{user,kind,createdAt}`.

## Indexes worth knowing
* Users: `{email,isDeleted}`, `{isDeleted,deletedAt}`, sparse `subscription.stripeCustomerId` and `subscription.razorpaySubscriptionId`.
* Leaderboard: unique `{user,examId,language}`, sort index `{examId,language,wpm}`.
* TTL: `auth_sessions.expiresAt`, `rate_limit_windows.expiresAt`, `security_audit_logs.createdAt` (180 days).

In production `autoIndex` is off — create indexes once from a dev run against the production DB, or in Atlas UI.
