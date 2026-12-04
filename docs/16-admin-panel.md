# 16 · Admin panel

URL: `/admin/login` → `/admin/dashboard` (not linked from the public site, `noindex`, no site header/footer).

## Roles
| Role | Can |
|---|---|
| Super Admin | Everything, incl. inviting/revoking admins |
| Admin | Calendar CRUD, block/unblock users, enquiries |
| Support | View everything, update enquiry status |
| Read Only | View only |

## Getting in
* First Super Admin: one-time bootstrap (doc 03).
* Others: Super Admin sends an invitation (email + one-time link valid 48 h; the link is also shown once in the UI if email isn't configured). The invitee sets name + password (12+ chars) at `/admin/accept-invite`.
* 2FA: Security tab → "Set up 2FA" → **scan the QR code** with an authenticator app (Google/Microsoft Authenticator, Authy, 1Password) → enter the 6-digit code. "Can't scan?" shows the key in groups of four with a Copy button; it uses only A–Z and 2–7 (no 0, 1, 8, 9 — typing a zero for the letter O is what makes apps say "illegal character"). The QR is made on the server (`qrcode` package), never by an outside QR service. Each "Set up 2FA" makes a new key; only the one confirmed with a code becomes active. Once on, every login needs the code. A red banner nags until it's on.

## Tabs
| Tab | Contents |
|---|---|
| Overview | Users, new this week, active today, tests today/this week, open enquiries; most-practiced exams (30 days); recent security events (failed logins, lockouts, bad 2FA) |
| Exam calendar | Add events (exam, type, date, description, official https link); show/hide; delete |
| Users | Search by name/email; level, best WPM, tests; block (signs the user out everywhere) / unblock |
| Enquiries | Contact messages; mark read / replied / spam |
| Admins | Invite, list, revoke pending invitations (Super Admin only) |
| Security | Enable/disable 2FA |

Every admin sign-in and change is written to `security_audit_logs`.

## Dropped from the legacy admin
The old Express admin had server-introspection routes (system stats, process lists, `npm audit` via `child_process`, log file watching). They were never mounted in the old `app.js`, are a security risk on a public server, and don't work on serverless — they were intentionally not ported. Use your VPS/host's own monitoring instead.
