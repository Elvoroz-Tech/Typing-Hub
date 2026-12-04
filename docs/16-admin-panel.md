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
| **Fresh code for sensitive actions** | Changing prices, inviting an admin, deactivating / reactivating an admin, turning 2FA off (password + code) ask for the current authenticator code (`requireFreshCode`, `src/lib/server/adminSecurity.ts`; 10 tries per 15 min) |
| **Each code works once** | The last accepted 30-second step is stored (`mfa.methods.totp.lastStep`, updated atomically); a code seen over someone's shoulder can't be reused — at sign-in or for a sensitive action |
| No silent 2FA change | Setting up 2FA is refused while it is on; moving to a new phone = turn it off (password + code) and set it up again |
| Email alerts to **all** admins | Admin invited, new admin account created, admin deactivated/reactivated, 2FA turned on or **off**, prices changed |
| Lockouts | 5 wrong passwords **or** wrong codes → 30 min lock; per-IP and per-email rate limits on sign-in |
| Sessions | Separate admin cookies/secret, 12 h maximum; deactivating an admin signs them out everywhere at once |
| Last admin can't disappear | An admin can't deactivate their own account, so at least one active admin always remains |
| Audit log | Every sign-in, failed code and admin action in `security_audit_logs` (180 days), visible in the Audit log tab |

## Getting in
* First admin: one-time bootstrap (doc 03), then sign in and **set up 2FA** (required).
* Others: any admin sends an invitation (Admins tab; asks for your current code). Email + one-time link valid 48 h; the link is also shown once in the UI if email isn't configured. The invitee sets name + password (12+ chars) at `/admin/accept-invite`, signs in and sets up 2FA before anything else works.
* 2FA: Security tab → "Set up 2FA" → **scan the QR code** with an authenticator app (Google/Microsoft Authenticator, Authy, 1Password) → enter the 6-digit code. "Can't scan?" shows the key in groups of four with a Copy button; it uses only A–Z and 2–7 (no 0, 1, 8, 9 — typing a zero for the letter O is what makes apps say "illegal character"). The QR is made on the server (`qrcode` package), never by an outside QR service. Each "Set up 2FA" makes a new key; only the one confirmed with a code becomes active.
* Lost phone: another admin can't reset your 2FA (on purpose). If you are the only admin, the recovery is on the server: remove the admin's 2FA in the database (doc 03 "Reset a lost 2FA") — that needs server access, which an attacker on the website doesn't have.

## Tabs
| Tab | Contents |
|---|---|
| Overview | Users, new this week, active today, tests today/this week, open enquiries; most-practiced exams (30 days); recent security events (failed logins, lockouts, bad 2FA) |
| Exam calendar | Add events (exam, type, date, description, official https link); show/hide; delete |
| Users | Search by name/email; level, best WPM, tests; block (signs the user out everywhere) / unblock |
| Enquiries | Contact messages; mark read / replied / spam |
| Passages, AI status, Certificates, Institutes | as before (docs 21, 32, 31) |
| **Pricing** (paid plans on) | Pro monthly and yearly in ₹, rate (₹ per $1), the USD prices worked out, the Pro benefits list; Razorpay plan ids in use, why a USD plan is missing, price history. Saving asks for your code (doc 12 "Pricing") |
| **Admins** | All admins with 2FA state, status and last sign-in; deactivate / reactivate (code); invite (code); pending invitations (revoke) |
| **Audit log** | Admin actions & sign-ins / billing / everything, newest first, 100 per page |
| Security | Set up 2FA (QR code) / turn it off (password + code) |

## Dropped from the legacy admin
The old Express admin had server-introspection routes (system stats, process lists, `npm audit` via `child_process`, log file watching). They were never mounted in the old `app.js`, are a security risk on a public server, and don't work on serverless — they were intentionally not ported. Use your VPS/host's own monitoring instead.
