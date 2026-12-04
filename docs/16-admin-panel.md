# 16 · Admin panel

URL: `/admin/login` → `/admin/dashboard` (not linked from the public site, `noindex`, no site header/footer).

## One admin level (v2.7.0)
Every admin has **full rights** — the site is run by the owner and perhaps a few trusted people, so there is no
super-admin tier. (Older accounts may still store the role "Super Admin"; it no longer makes a difference, and the
panel shows everyone as "Admin".) The panel is protected instead by:

| Protection | How |
|---|---|
| Invite-only accounts | First admin via the one-time bootstrap key (doc 03); every other admin by invitation (one-time link, 48 h, stored hashed) |
| **2FA required** | Until an admin turns 2FA on, the server refuses every admin action except setting up 2FA (`requireAdmin()`; only `mfa/setup` and `mfa/enable` pass `allowWithoutMfa`). The panel shows only the Security tab |
| **Fresh code for sensitive actions** | Prices, add-ons, codes, free access and revoking it, refunds, cancelling subscriptions, bulk block, inviting / deactivating admins ask for the current authenticator code (`requireFreshCode`, `src/lib/server/adminSecurity.ts`; 10 tries per 15 min). After a correct code: 5-minute confirmed window in that session. Turning 2FA off: password + code every time |
| **Each code works once** | The last accepted 30-second step is stored (`mfa.methods.totp.lastStep`, updated atomically); a code seen over someone's shoulder can't be reused — at sign-in or for a sensitive action |
| No silent 2FA change | Setting up 2FA is refused while it is on; moving to a new phone = turn it off (password + code) and set it up again |
| Email alerts to **all** admins | Admin invited, new admin account created, admin deactivated/reactivated, 2FA turned on or **off**, prices changed, add-on created / price changed, codes created, free access given, refunds, subscriptions cancelled |
| Lockouts | 5 wrong passwords **or** wrong codes → 30 min lock; per-IP and per-email rate limits on sign-in |
| Sessions | Separate admin cookies/secret, 12 h maximum; deactivating an admin signs them out everywhere at once |
| Last admin can't disappear | An admin can't deactivate their own account, so at least one active admin always remains |
| Audit log | Every sign-in, failed code and admin action in `security_audit_logs` (180 days), visible in the Audit log tab |

## Getting in
* First admin: one-time bootstrap (doc 03), then sign in and **set up 2FA** (required).
* Others: any admin sends an invitation (Admins tab; asks for your current code). Email + one-time link valid 48 h; the link is also shown once in the UI if email isn't configured. The invitee sets name + password (12+ chars) at `/admin/accept-invite`, signs in and sets up 2FA before anything else works.
* 2FA: Security tab → "Set up 2FA" → **scan the QR code** with an authenticator app (Google/Microsoft Authenticator, Authy, 1Password) → enter the 6-digit code. "Can't scan?" shows the key in groups of four with a Copy button; it uses only A–Z and 2–7 (no 0, 1, 8, 9 — typing a zero for the letter O is what makes apps say "illegal character"). The QR is made on the server (`qrcode` package), never by an outside QR service. Each "Set up 2FA" makes a new key; only the one confirmed with a code becomes active.
* Lost phone: another admin can't reset your 2FA (on purpose). If you are the only admin, the recovery is on the server: remove the admin's 2FA in the database (doc 03 "Reset a lost 2FA") — that needs server access, which an attacker on the website doesn't have.

## Layout (v2.8.0 redesign)
Grouped sidebar — **Overview** · **People** (Members, Free access, Admins) · **Money** (Subscriptions, Payments, Codes;
only when paid plans are on) · **Content** (Exam calendar, Passages, Certificates, AI status, Institutes) · **Inbox &
security** (Enquiries with a "new" counter, Audit log, Security). The page is in the address (`#users`, `#payments` …),
so refresh and the back button keep your place. On phones the sidebar opens from a Menu button. Styles live only in
`src/styles/admin.css` (`.th-admin` / `.tya-*`), so the public site is never affected. **Admin class names use the
`tya-` prefix, never `ad-`**: ad blockers hide elements whose classes start with `ad-` (in v2.8.0/2.8.1 dialogs and whole
pages were invisible for an owner with an ad blocker; `tests/admin-ui.test.ts` blocks the prefix). Code: shell
`src/components/admin/AdminDashboard.tsx`, pages `src/components/admin/pages/*`, shared kit `src/components/admin/ui.tsx`.

**Every list works the same way** (`useList` + `DataTable` + `Pager`, server side `src/lib/server/listing.ts`):
search box, filters for that list, "Reset (n)" when filters are on, click a column title to sort (▲/▼), page size
10/25/50/100, first / previous / numbered pages with gaps / next / last, **Go to** page, "Showing x–y of total". Lists with
bulk actions have row checkboxes and a selection bar. Clicking a row opens a side panel with details and actions.

## Pages
| Page | What you can do |
|---|---|
| Overview | Members, new this week, active today, tests today/week, open enquiries; with paid plans: revenue 30 days (₹ and $ after refunds), Pro subscribers (and how many are cancelling), free access active, codes used, refunds; revenue per day and tests per day charts; most-practised exams; recent security events |
| **Members** | Filters: status (blocked / unverified), plan (Pro any / Pro subscription / Pro given free / free), min best WPM, joined and last-sign-in date ranges; sort by name, level, best WPM, tests, last sign-in, joined. Bulk: give free access, block, unblock. Side panel: profile and stats, badges for what they have, block/unblock, email, **give free access**, subscription (sync with Razorpay, cancel at period end, cancel now), free access history (revoke), payments, codes used |
| **Free access** | Ledger of every Pro / add-on given by an admin, a gift code or a purchase. Filters: what, add-on, how, state (active / starts later / expired / revoked), created range. **Give free access** to a list of emails (or from Members to selected rows): Pro or an add-on, 7/30/90/180/365 days, lifetime or custom, with a note. A second gift of the same thing starts when the first ends. Revoke |
| Admins | All admins (2FA, status, last sign-in), deactivate / reactivate, invite, revoke invitations |
| **Subscriptions** | (v2.9.2 layout) number cards on top (Active Pro, Revenue / month estimate, Free trials, Cancelling, Payment issues — click to filter Subscribers). Tabs: **Plans & prices** (price tiles with Razorpay plan chips, benefits editor, sticky save bar; side: **Store health** and **Run set-up** — doc 12 "Store set-up"; Pro monthly/yearly in ₹, rate, Pro benefits, Razorpay plan ids, price history), **Add-ons** (create / edit: name, key, description, what it unlocks, price, length, on sale, order; active now and sold counts), **Subscribers** (filters: status incl. free trial and payment problem, plan, currency, cancelling, renewal range; side panel = the member) |
| **Payments** | Every payment through this site (subscriptions, add-ons). Totals for the filtered rows per currency. Filters: for, status, currency, amount range, paid range; search email / payment id / code / add-on. Side panel: details, refunds so far, **refund** (full or partial, with a reason) |
| **Codes** | Discount, free-trial and gift codes. Filters: type, state (usable / starts later / used up / expired / off), batch, created range; CSV export (all or one batch). **Create codes**: one code (custom or generated, how many people may use it) or a **batch** of up to 1 000 single-use codes with a prefix; validity dates; note. Side panel: details, who used it, turn off/on (code or whole batch), batch CSV |
| Exam calendar | Filters: exam, type, visible, date range; add event; show/hide; delete |
| Passages | Status chips (waiting / approved / rejected / all); filters: kind, language, style, source, premium; generate with AI; add current-affairs passage; side panel: full text, approve, reject, **make premium / free**, delete |
| Certificates | Filters: state, test type, min net WPM, issued range; search code / name / exam; revoke / restore; verify link |
| AI status | Providers, budget, cache, limits, reset paused providers |
| Institutes | Batches with search and active filter (when institutes are on) |
| Enquiries | Status chips with counts; search; received range; side panel with the message, reply by email (marks replied), status buttons; opening a new one marks it read |
| Audit log | Area (admin & content / billing / all), actor, date range, search action or IP |
| Security | Set up 2FA (QR code) / turn it off (password + code); how the panel is protected |

**Confirmed window:** money and access actions (prices, add-ons, codes, free access, revoke, refunds, cancellations,
bulk block, admins) ask for your authenticator code; after a correct code you are not asked again for **5 minutes in
that browser session** (`Session.stepUpUntil`). Turning 2FA off always needs password + code.

## Dropped from the legacy admin
The old Express admin had server-introspection routes (system stats, process lists, `npm audit` via `child_process`, log file watching). They were never mounted in the old `app.js`, are a security risk on a public server, and don't work on serverless — they were intentionally not ported. Use your VPS/host's own monitoring instead.
