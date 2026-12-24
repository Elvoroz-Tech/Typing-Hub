# Changelog

Newest first. Every major change adds an entry here (see `docs/AI_DOCS_UPDATE_RULES.md`).

## 2026-12-24 — v2.12.0: 3D arcade, six story games, new sound and music

Owner: better visuals and sounds in all games, and more real games with stories (doc 37).

**All 14 existing games**
- Real 3D scenes with animated characters, light, shadows and weather. The 2D art remains as "Classic 2D" (automatic on
  weak phones / data saver). Settings button in every game: graphics, music, sound volume; full-screen button.
- Recorded sound effects (CC0) with room echo, background ambience, and live raga-style music that follows the action.
- The Typing Detective: three new cases (six in total).

**Six new 3D story games** (28 chapters, choices, checkpoints, stars, endings): Akshar Quest, The Haunted Haveli,
Mission Mangal, Dak Express, Rajya, Rasoi Royale.

**Games hub**: featured story, filters, "continue your story", covers from real screenshots; share images and
VideoGame / ItemList structured data for every game.

**Fixed**
- Scores of word games, duels and the detective were never saved (`useSaveResult` dropped results without typed text),
  so they were missing from history and achievements.
- Type Racer never started in Exam mode. Duel messages were unreadable in the light theme.
- Errors when leaving a race / duel / detective scene, and in the 2D rain.

**New dependency**: `three` (MIT) — run `npm install`. No new environment variables.

## 2026-12-07 — v2.11.0: admin search in the top bar, visitor counter fixed, ad sizes, side rails, new ad editor

Owner: the admin search sat in the sidebar; Visitors showed ~3–4 people a day while Cloudflare Web Analytics showed
60–70; admins must control the size of ad images / videos (exact px or % of the real size) with a more realistic
preview in several places; the home page showed an ad in the middle of the page; the add / edit ad window looked old and
its inputs ran into each other.

**Admin top-bar search (doc 16)**
- New `src/components/admin/AdminSearch.tsx` in the top bar: search everything (`/`, Ctrl/⌘+K), the category filter with
  counts inside the drop-down, grouped results ("See all n"), ↑/↓/Enter/Esc, full-width search on phones.
- `AdminNav.tsx` (sidebar) keeps only the lists, "new" dots and counters; `markNavSeen()` shared by both.

**Visitor counting (doc 36)**
- New inline counter `src/lib/client/visitScript.ts` (plain ES5, in the `<head>` of every page): counts the page while
  the HTML loads instead of after the whole app has started (+0.3 s) — visitors on slow phones who leave early and
  browsers that can't run the app were not counted before. `VisitTracker.tsx` now only reports client-side page changes.
- Leave beacon says whether the app had started (`a`); duplicate-key race between two tabs retried.
- **Counting check** (new model `VisitCheck`, Admin → Visitors → Overview): every page load received and what happened
  to it — counted, bots, admin browsers, ignored pages, counting off, too many from one network, rejected (bad data /
  other website), server errors, pages where the app never started — with how to compare with Cloudflare (its Page views
  / Visits vs our Unique visitors; your own admin visits; JS-running bots; UTC vs India days).
- `/api/presence` checks origin and data itself so rejected beacons are counted (still always answers 200).

**Ads (doc 12)**
- **Image / video size** per ad: automatic, **width × height in px** (lock to keep the real shape, common IAB sizes,
  "Real size"), or **% of the real size**; alignment. The real size is measured by the editor and saved
  (`media.width` / `media.height`); `design.mediaSize`; `mediaDisplaySize()`; `-sized` rules in `ads.css` (synced to the
  preview). Never wider than the screen; sticky / compact thumbnails unchanged.
- Home page: **removed `home.top`** (between the intro and the typing test). New **side rails** `site.rail-left` /
  `site.rail-right` (type `rail`): only in the empty space beside the page on wide screens (≥ 120 px gap), fade near the
  footer and while typing; on for the home page by default.
- Calmer pages: **most ads on one page** (default 4) and **same ad only once per page** (default on) in Advertising →
  Settings; slots are filled in rank order (rails, below the test / under the result first) — `AdsProvider.request`.
- **Ad editor redesigned**: a large window with titled sections, consistent 44 px inputs, slider values in a small box
  on the label row, one-piece colour fields, switch rows, radio cards; **realistic preview** — the ad inside a mock page
  at real width (desktop / tablet / phone, rails at 1600 px) for every kind of place it uses ("All places" or one large),
  light / dark. New `pages/promotions-preview.tsx`.

Tests: visitors (ES5 inline counter run in a VM: view, client page change, leave, admin pages, no storage / fetch;
counting-check outcomes), ads (media size maths, rails, home.top removed, per-page settings). Docs: 06, 07, 12, 16, 36.

## 2026-12-06 — v2.10.1: ad editor redesign, live preview fixed, click area, more placements, no ads while typing

Owner: the editor's preview showed only "Sponsored"; the editor looked bad; skip / unskippable options were hard to
find; wanted the whole ad clickable, more ad places, and no ads while someone is typing.
- **Preview fix:** ad blockers / browser shields hide elements with `th-ad…` classes, so only the label was left. The
  creative's class names are now configurable (`AdCreative classBase`); the admin preview uses `tya-cv-*` with styles
  copied from `ads.css` by `scripts/sync-preview-css.mjs` (prebuild / predev; test keeps them in sync). The editor warns
  if the preview is still hidden or an image fails (e.g. `/ads/` paths blocked).
- **New editor ("studio", `pages/promotions-studio.tsx`):** full screen, six steps with summaries, large synced
  preview incl. playable full-screen countdown, behaviour summary, quick themes, layout / position pickers, drag-and-drop
  upload, skip timeline, unsaved-changes guard, Ctrl/⌘+S.
- **Timing up front:** Timing & skip is its own step (length chips + custom, Skippable / Not skippable tiles, skip-after
  slider); the ads list has a "Full-screen timing" column; full-screen placement rows edit length / skippable / skip
  after / show-again directly.
- **Click area:** `link.clickArea` = `whole` (default — a click anywhere opens the link) or `button`.
- **13 new placements:** home (above test, below test, middle, before FAQ), exams top, every exam page, every game page,
  daily, every tool page, steno, every guide, profession pages (28 in total).
- **No ads while typing:** every ad hides from the first key until the test / game ends (`html[data-th-typing]`), or for
  8 s after a key in any text box; no full-screen ad opens meanwhile; hidden ads aren't counted.
Docs: 12, 16. Tests: ads (click area, typing, preview sync).

## 2026-12-06 — v2.10.0: admin-managed advertising, automatic admin navbar + System map, own visitor analytics

Owner: ads were enabled in `.env` but there were no ad options anywhere; ads must be fully admin-controlled; the admin
navbar must list everything automatically and by category; admins must know their visitors (unique / repeat) exactly,
without bots.

**Advertising (Admin → Advertising, doc 12)**
- Ads were hard-coded (`src/data/ads.ts`, `INTERSTITIALS`). Now stored in the database (`AdCampaign`, `AdPlacement`,
  `AdSettings`, `AdStat`) and edited in the admin with a live preview. The three Reforix ads are created once as normal,
  editable ads, so the site looks the same until changed.
- Ad: image / video / text; upload (Cloudinary) or URL; headline, text, button, link, label; layout, 9-point text
  position, text background + opacity, all colours, sizes, radius, media shape; timing 3/5/10/15/20/30/45/60 s or custom,
  skippable or not, skip after N s, must-watch video; placements, pages, devices, audience; dates, weekdays, hours,
  priority, weight, per-visitor caps, impression / click budgets. Duplicate, pause, delete.
- 16 placements (`src/data/adPlacements.ts`), 5 new site-wide ones (top banner, above footer, sticky bottom bar,
  floating card, page-open interstitial — all off by default) and 3 new inline ones (drills, tools, guides — off).
  Per placement: on/off, rotation (weighted / random / in turn / several together / carousel), timing, cap, closable,
  delay, pages, pinned ads, width.
- Settings: master switch (no rebuild), label, members, interstitials per hour and gap, hidden pages, counters.
- Reports: impressions (≥ 50 % on screen), clicks, CTR, skips, watched; per day / ad / placement.
- APIs `/api/campaigns/live`, `/api/campaigns/event`, `/api/admin/campaigns/*` (names avoid ad-blocker words).
- CSP: while ads are on, `img-src` / `media-src` allow `https:`.
- **Why no options showed before:** there was no ad admin at all; also `NEXT_PUBLIC_ENABLE_ADS` is read at **build** time,
  so a rebuild is needed after changing it (now said in `.env.example` and on the admin page).

**Automatic admin navbar + System map (doc 16)**
- `scripts/gen-system-map.mjs` (runs before dev/build; `npm run system-map`) writes `src/generated/system-map.ts` from
  admin page modules (`export const adminSections`), `src/app/**/page.tsx`, API routes and models. The shell has no page
  list any more; a new admin page file appears in the navbar and router by itself.
- New navbar: search everything (`/`, Ctrl+K), categories (Admin, Site pages, Features, Ad placements, API endpoints,
  Data) with counts, collapsible groups, section tabs, "new since last visit" dots.
- New **System map** page listing all of it with source files.

**Visitor analytics (Admin → Visitors, doc 36)**
- Own first-party counting (Cloudflare untouched): unique / new / returning visitors, visits, page views, time, bounce,
  members vs guests, sign-ups, frequency, hours, pages, sources incl. AI assistants, places, devices, every visitor's
  journey, live now; bots detected and counted apart; admins not counted. No cookies, no IPs. Models `Visitor`,
  `VisitSession`, `PageView`, `BotHit`, `VisitSettings`; APIs `/api/presence`, `/api/admin/audience/*`.

Tests: `tests/ads.test.ts`, `tests/system-map.test.ts`, `tests/visitors.test.ts`; `admin-v28.test.ts` now checks the
ad-free rule in `AdsProvider`. Docs: 04, 06, 07, 12, 16, 36 (new), README index.
**Deleted:** `src/components/ads/ReforixCreative.tsx`.

## 2026-12-04 — v2.9.5: settings fold away while typing (Focus view), hand guide fully visible

Owner: on a big desktop the two settings rows + the stats row pushed the typing box down, so only the top of the hand
guide was visible while typing.
- `TypingTest.tsx`: in **Focus** view, once typing starts the settings bar folds away (smooth, `inert` + `aria-hidden`
  so it can't be tabbed into); it comes back when the test ends, on Esc / New text, or in Exam-hall view (which keeps
  the old dimming). On screens wider than 860 px, if the hand guide is still cut off at the bottom, the page scrolls
  once so it fits, never past the stats row. Reduced-motion users get no animation.
- Measured in headless Chrome (hand guide visible while typing): 1920×1080 48 % → **100 %**, 1440×900 17 % → **100 %**,
  1366×768 0 % → 76 % (limited by the screen height; stats stay on screen). Settings return after Esc.

## 2026-12-04 — v2.9.4: go-live fixes (backup command, 2FA secret warning)

typingyatra.online moved from Vercel to the VPS on 4 Dec 2026 (log: docs/FIRST_VPS_DEPLOYMENT.md steps 11–12).
- `npm run stack:vps:backup-now` / `docker:backup-now` hung forever: the backup service's entrypoint is the nightly
  timer and ignored the command. Now run with `--entrypoint bash`; restore commands in `restore.sh` and doc 15 fixed too.
- `JWT_ADMIN_SECRET` also encrypts admins' 2FA keys — changing it made every code fail at go-live. Warning in
  `.env.example` and doc 15 (Stage 2), plus "check what the live database holds before switching".
- Test: backup/restore commands always pass `--entrypoint bash`.

## 2026-12-04 — v2.9.3: three stylesheets were never loaded (member pages lost their styles)

Owner: the homepage Full screen / Exit / + / − buttons and many other buttons on member pages have no styles.
- **Cause:** `src/styles/focus.css`, `viz.css` and `responsive.css` exist but were **never imported** by
  `src/app/layout.tsx` — not in the code received at the start of this deployment either (base copy, v2.6.2 and every
  later version checked). So these had no styles at all: full-screen (OTG) mode and its buttons, typing focus mode,
  every chart and the results / analytics dashboards, certificate view and My certificates, game summary, the modern
  switch, and the phone/tablet safety layer (doc 17 says it is "loaded last").
- **Fix:** all three imported (viz and focus after games.css, responsive.css last).
- **Guard:** `tests/styles-loaded.test.ts` fails if any file in `src/styles` is not imported, or responsive.css is not last.
- Checked in headless Chrome: full-screen button and the OTG bar (−, size, +, Exit) styled; no element wider than the
  screen on 9 main pages at 390 px and 1366 px (only the exam filter chips, which scroll sideways by design).

## 2026-12-04 — v2.9.2: admin Subscriptions page redesigned

Owner meant the ADMIN Subscriptions page ("make that page too good in looking"); the member Plans page redesign
(v2.9.1) stays, the owner chose to keep it.
- New file `src/components/admin/pages/subscriptions.tsx` (moved out of `money.tsx`), styles in `admin.css`
  ("Subscriptions page (v2.9.2)", prefix `tya-`).
- Top: five number cards — Active Pro (monthly / yearly split), Revenue / month (estimate at today's prices, members
  who will renew), Free trials, Cancelling, Payment issues; clicking a card opens Subscribers with that filter.
  Data: `GET /api/admin/subscribers?summary=1` (new, read-only).
- **Plans & prices:** price tiles (big ₹ input, $ abroad, "% cheaper", "changed" badge, Razorpay INR/USD plan chips with
  status dot and copy button), rate pill, benefits editor (edit / reorder / remove / add), sticky save bar ("You have
  unsaved changes", Undo changes, Save prices). Side column: **Store health** (ring n/7, checklist, Run set-up),
  **Member preview** of the Pro card, **Price history** timeline.
- **Add-ons:** cards with icon, price ₹/$, length, unlock badges, active / sold, **On sale switch** (asks for the code
  like before), Edit, and a "New add-on" card; totals on top.
- **Subscribers:** status chips with counts, avatar rows, plan pill (interval + currency), renews "in N days".
- Same server checks and 2FA confirmations as before; nothing removed.

## 2026-12-04 — v2.9.1: Plans page redesigned

Owner: "subscriptions plan is looking very bad, its css is not working at many places, please make this page modern."
- `/user/subscription` rebuilt with its own stylesheet `src/styles/plans.css` (prefix `tp-`, site tokens → light, dark
  and high-contrast work): centred header, Monthly / Yearly switch with "Save %", Free and Pro cards side by side (Pro
  highlighted, "Recommended" / "Your plan", per-month price for yearly), tick lists aligned, applied-code panel inside
  the Pro card, trust line, compact "Have a code?" bar, add-on cards with icon, length, one-time price and aligned
  buttons, four short questions, loading skeleton, clear coloured messages, mobile layout (Pro first).
- Same logic and server checks as v2.9.0; nothing else on the member side changed.

## 2026-12-04 — v2.9.0: store set-up script, member code box and add-ons

- **Store set-up** (`src/lib/server/store.ts`): creates only what is missing and is safe to repeat — 12 original
  premium exam passages (`src/data/premium-mocks.ts`), missing default add-ons, Razorpay plans at the current prices,
  starter codes LAUNCH20 / TRY7 / YEARLY15 (**paused**). Never deletes, never changes prices, never makes gift codes.
  - Admin → Subscriptions → Plans & prices → **Store set-up** card: checklist badges, what is still to do, **Run set-up**
    (fresh 2FA code, email to all admins, audited).
  - Server: `app typingyatra exec app node scripts/ops/store.mjs status|setup` (new `scripts/ops/`, copied into the
    image). Calls `/api/cron/store` on 127.0.0.1 with the container's `CRON_SECRET`; requests via Cloudflare get 404.
  - The Exam Mock Pack is on sale only while there are 10+ premium passages (also when add-ons are first created).
  - `savePricing` accepts a server actor (no admin id) for the script.
- **Member page `/user/subscription`** (approved by the owner): "Have a code?" box (gift → active at once; discount /
  trial → applied to the Pro checkout, can be removed, switches to the code's plan), **Add-ons** cards (price in the
  visitor's currency, Buy / Active until … / Add more days, re-check after paying), "Pro (gift) until …".
- Tests: `tests/store-v29.test.ts` (passages, codes, add-only set-up, Cloudflare refusal, script never prints the
  secret, member page uses server checks). 109/109.

## 2026-12-04 — v2.8.2: dialogs and pages hidden by ad blockers; new overview

Report from staging (v2.8.1): "Create codes", "Give free access", "Add event" and other buttons did nothing, no error,
nothing in the console or server log.
- **Real cause:** every admin CSS class started with `ad-` (`ad-modal`, `ad-drawer`, `ad-card`…). Ad blockers (uBlock,
  AdBlock, Brave shields, built-in filters) hide any element whose class starts with `ad-`, so dialogs opened but were
  invisible; on some setups whole pages and lists were hidden too (the "empty" pages in v2.8.0). Server and code were fine.
- **Fix:** all admin classes renamed to `tya-` (596 places in `src/styles/admin.css` and `src/components/admin/**`).
  New guard test `tests/admin-ui.test.ts` fails the build if an `ad-` class or selector comes back.
- **Overview redesigned:** greeting hero (date, today's activity, quick buttons to Members / Codes / Payments, refresh),
  colour-coded stat cards; charts always show 30 days (empty days as 0) with capped bar width instead of one huge bar.
- Checked in headless Chrome with a simulated ad blocker: all 14 pages render; Create codes, Add event, Give free access
  (both pages), Generate passages, New add-on dialogs and the member panel are visible.
- Member pages untouched.

## 2026-12-04 — v2.8.1: admin panel never goes blank; modern look

Report from staging: Subscriptions, Admins and other pages showed nothing, Members 0 entries, "Give free access" did
nothing visible.
- **Cause found in the panel:** several pages loaded data with `api(...).then(r => r.ok && set(...))`, so a failed request
  left the page empty (Admins) or on a tiny spinner forever (Subscriptions, AI, Overview, member panel), and the
  add-on list in "Give free access" failed silently. New `useLoad` hook + `ErrorNote`: every page now shows the server's
  message, HTTP status and endpoint with a **Try again** button; list errors appear above the table. (Why the requests
  fail on the server is diagnosed separately — the messages now say.)
- Checked in a real browser (headless Chrome against a production build, APIs answered with sample data): all 14 pages,
  the grant dialog and the member panel render; with every API returning HTTP 500 each page shows its error box.
- Fixed: the "Menu" button showed on desktop (`.ad-row` overrode `display: none`).
- Look: dark sidebar with section labels and an active marker, sticky top bar (section / page, Staging / Live badge,
  Open site), rounder cards and KPI tiles, search box with icon and a **Filters** button (filters open on demand, with a
  count; Reset), member initials avatars, clearer empty state on Members (staging has its own database).

## 2026-12-04 — v2.8.0: codes, add-ons, free access, payments & refunds, redesigned admin panel

**Money powers for admins** (every one asks for the authenticator code — then a 5-minute confirmed window in that
session — is audit-logged, and the large ones are emailed to all admins):
- **Codes** (`Coupon`, `Redemption`): discount codes (% or ₹ off every Pro payment — the server makes a discounted
  Razorpay plan per code), free-trial codes (N free days, then the normal price — Razorpay `start_at`), gift codes (Pro
  or an add-on for N days / life, no payment). One code or batches of up to 1 000 single-use codes with a prefix,
  validity dates, usage limits, turn off a code or a whole batch, CSV export, who used it. Codes avoid look-alike letters.
- **Add-ons** (`Addon`): admin-defined one-time purchases that unlock fixed, server-enforced abilities — `ad_free`,
  `ai_boost` (3 × personal AI limits in the AI guard), `premium_mocks` (passages marked premium; answered privately).
  Starting set from research on what exam-typing users pay for: Exam Mock Pack ₹249/year, AI Coach Boost ₹99/30 days,
  Ad-free Pass ₹199/90 days. Bought via Razorpay payment links (no CSP change), finished by webhook or direct check.
- **Free access** (`Grant`): give Pro or an add-on to one member, selected members or a pasted email list, for 7 days …
  lifetime, with a note; extensions start when the current period ends; revoke; full ledger with filters.
- **Payments** (`Payment`): ledger of subscription charges (invoices / `subscription.charged`) and add-on purchases —
  only this site's objects (shared Razorpay account) — with totals per currency and **refunds** (full / partial, reason).
- **Subscriptions**: cancel at period end or now, sync with Razorpay, subscriber list with filters.
- Granted Pro / add-ons reach the browser as `user.perks` (ads hidden for `adFree`); checkout refuses a second Pro.

**Admin panel redesign** (admin pages only — the public site is unchanged): grouped sidebar (Overview · People · Money ·
Content · Inbox & security), page kept in the address, mobile menu, modern cards, KPI tiles with revenue and charts,
side panels and dialogs. **Every list** now has search, list-specific filters, sortable columns, page size 10/25/50/100,
first/prev/numbered/next/last pages, jump to page and "x–y of total" (`src/lib/server/listing.ts`, `useList`,
`DataTable`, `Pager`): members, free access, subscribers, payments, codes, exam calendar, enquiries (status counts),
passages (premium switch), certificates, institutes, audit log. Members get a full side panel (plan, perks, free access,
payments, codes, actions) and bulk actions (give access, block, unblock). Nothing was removed: generate passages, current
affairs, approve/reject/delete, calendar add/hide/delete, certificate revoke/restore, enquiry status, AI status, admins,
invitations, 2FA and pricing are all still there.

Server: new `perks.ts`, `coupons.ts`, `payments.ts`, `listing.ts`; Razorpay client gains trials, invoices, refunds,
cancel now, payment links; webhook handles `payment_link.paid` and records `subscription.charged`. Found and fixed before
it ran: `$expr` in a Mongoose filter must have its *value* marked trusted (`{ $expr: op({...}) }`) — wrapping the outer
object throws "$expr is not allowed with sanitizeFilter".

Tests: `tests/admin-v28.test.ts` (codes, discount maths, states, **every new filter through Mongoose's real
sanitizeFilter**, list parameters, add-on rules, ability enforcement, fresh code + audit + notifications on every money
route, shared-account guard, atomic gift claim). 101 tests pass. Database flows (codes, grants, purchases, refunds) are
in the staging test list (`FIRST_VPS_DEPLOYMENT.md` step 9).

Pending the owner's go-ahead: the "Have a code?" box and the add-on list on the member page `/user/subscription` (member
pages are not changed without it). Until then codes can't be typed by members; admins can still give free access.

Docs: 16 (layout, every page, confirmed window), 12 (codes, add-ons, free access, payments, refunds, webhook event), 07,
05, `FIRST_VPS_DEPLOYMENT.md`.

## 2026-12-04 — v2.7.0: admin-managed pricing (INR/USD), real Pro benefit, hardened admin panel

**Pricing (Admin → Pricing).**
- Admins enter INR prices only (Pro monthly, Pro yearly) and a rate (default **95 INR = 1 USD**); USD = INR ÷ rate,
  rounded to whole dollars, at least $1. Defaults until the first save: **₹149/month ($2)**, **₹1,199/year ($13,
  ≈33 % cheaper than 12 × monthly)**. Yearly may not exceed 12 × monthly.
- Saving creates the **Razorpay plans automatically** (`POST /v1/plans`). Plans are immutable, so a changed price
  creates new plans and existing subscribers keep their price. INR must succeed or nothing is saved; a refused USD plan
  (international payments off) shows Razorpay's reason to admins. New `BillingConfig` model (prices, plan ids, Pro list,
  history). `RAZORPAY_PLAN_PRO_*` env values are only a fallback until the first save.
- **Currency by country, on the server:** Cloudflare `CF-IPCountry` — India → INR, everywhere else → USD. Checkout no
  longer accepts a currency from the browser (it could pick the cheaper one). New monthly / yearly choice.
- **Pro activates without the webhook:** `/api/subscription/status` (≤ every 20 s) and `/api/user/auth/me` (only while a
  payment is pending or a renewal is due) ask Razorpay directly; webhook and direct check share
  `applyRazorpaySubscription()`. A fetched subscription is applied only to the user in its `notes.userId`. The page
  re-checks every 5 s while a payment is pending. Needed on staging (live keys, no webhook yet) and as a safety net.

**Pro now gives something real.** Before, the plan card promised "ad-free", analytics, plans and alerts, but nothing
was limited to Pro and ads were shown to everyone. Now `AdSlot` and interstitials are hidden for Pro members
(`user.subscription.pro`), and the Pro list is admin-editable with an honest default ("No ads anywhere on the site",
"Everything in Free, forever", "Supports a free typing site for exam aspirants").

**Admin panel hardening (one admin level).**
- All admins have full rights (owner + a few trusted people); role limits removed from every admin route.
- **2FA required:** the server refuses every admin action until 2FA is on (only 2FA setup passes); the panel shows only
  Security until then. Setting up 2FA is refused while it is on (no silent authenticator swap).
- **Fresh code for sensitive actions:** prices, inviting an admin, deactivating / reactivating an admin; turning 2FA off
  needs password + code. 10 tries per 15 min.
- **Each code works once** (last accepted step stored atomically) — sign-in and step-up. Wrong codes count towards
  the 5-try lockout.
- **Email to every admin** on: invitation sent, new admin created, admin (de)activated, 2FA on/off, prices changed.
- New **Admins** list (2FA state, status, last sign-in, deactivate/reactivate — never yourself, so one active admin
  always remains; deactivation signs out everywhere) and **Audit log** tab (admin / billing / all, paged).
- Bootstrap creates a normal admin; invitations no longer choose a role.
- Doc 03: resetting a lost 2FA on the server (inside the backup container, the database link never typed).

Tests: `tests/admin-billing.test.ts` (pricing maths, currency rule, input rules, Pro check, one admin level, 2FA
required, step-up + notifications on sensitive routes, one-time codes) and `tests/razorpay-requests.test.ts` (plan and
subscription request bodies against a faked Razorpay API, refusal reason). Database behaviour (saving prices, the
Razorpay sync, the atomic code check) was **not** run against a real database in the build environment — it is
covered by the staging test list in `FIRST_VPS_DEPLOYMENT.md` step 9.

Docs: 12 (pricing, currency, Pro benefits, flow without webhook, setup), 16 (one admin level, protections, tabs), 05,
07 (`BillingConfig`, new fields, `typingyatra_*` collection names), 03 (lost 2FA), 04, `.env.example`.

## 2026-12-04 — v2.6.3: 2FA QR code, collection prefix, staging deployment notes

- **Admin 2FA setup now shows a QR code.** `POST /api/admin/auth/mfa/setup` also returns `qr` (PNG data URL of the
  `otpauth://` link, made on the server with the existing `qrcode` package — the secret never goes to an outside
  service; black on white so it scans in dark mode). The Security tab shows the QR first; "Can't scan?" shows the key
  in groups of four in a monospace font, explains that it has no 0, 1, 8 or 9 (typing a zero for the letter O made
  Google Authenticator say "Key value has illegal character" on staging), and has a Copy button.
- **`DB_COLLECTION_PREFIX` is `TypingYatra`**: the live value on Vercel and on the owner's PC. `.env.example`, the code
  default (`env.ts`) and docs 04/15/20 said `TypingHub`, so `env:setup` wrote the wrong value on the VPS (corrected by
  hand before the first start).
- New `tests/totp.test.ts`: secret alphabet, RFC 6238 vector (also with spaces / lower case), QR data URL.
- Docs: `SHARED_SERVER.md` and doc 15 — enabling or changing a Proofrix site file needs
  `npm run stack:prod:caddy-reload`, not `app proofrix update` (Compose does not recreate an unchanged Caddy container);
  doc 15 lessons: Cloudflare 520 with an empty site log = zone SSL not "Custom → Full (strict)" / Authenticated Origin
  Pulls off; doc 16 (2FA with QR); `FIRST_VPS_DEPLOYMENT.md` steps 3–8.

## 2026-12-04 — v2.6.2: VPS fixes found in the pre-deployment review

Review of v2.6.1 against the owner's Vercel settings before the first VPS start. Deployment and security only; no
feature changes.
- **Fix: Google Analytics was blocked by the Content-Security-Policy.** Doc 33 said the CSP allowed Google's hosts, but
  `next.config.ts` did not list them, so browsers refused gtag.js (very likely on the live Vercel site too). The CSP
  now adds `www.googletagmanager.com` (script) and `*.google-analytics.com`, `*.analytics.google.com`,
  `*.googletagmanager.com` (connect, img) — only when `NEXT_PUBLIC_GOOGLE_TAG_ID` is a valid `G-/GT-/AW-/DC-` ID.
- **Fix: AI would have been hidden on the VPS.** The browser's AI switch was decided at build time from the API key,
  which a Docker build never sees (secrets are runtime-only). New `NEXT_PUBLIC_AI_AVAILABLE` (`1`/`0`) in `.env` decides
  on Docker; Vercel still detects it from the key. `AI_MODE` and `PAYMENT_PROVIDER` are now Docker build args too
  (`next.config.ts` reads them).
- **Fix: three `NEXT_PUBLIC_*` values never reached the Docker build** (`NEXT_PUBLIC_APP_DESCRIPTION`,
  `NEXT_PUBLIC_APP_TAGLINE`, `NEXT_PUBLIC_AI_AVAILABLE`): added to `Dockerfile` ARGs and `docker-compose.yml` build args.
- **`.env.example` rewritten to match the code:** added `CERT_SIGNING_SECRET`, `INDEXNOW_KEY`, `ROBOTS_BLOCK_AI_TRAINING`,
  `TWILIO_EMAIL_API_KEY/SECRET`, `EMAIL_FROM_NAME`, `CONTACT_EMAIL`, `NEXT_PUBLIC_GOOGLE_TAG_ID`, the description/tagline,
  every `AI_*` abuse-guard limit; removed SendGrid/SMTP (the code only supports `twilio` and `console`); default name
  "Typing Yatra"; markers `[auto]` / `[GO-LIVE]` / `[build]` say what to generate, what to copy from Vercel and what
  needs a rebuild.
- **Hardening:** `app` and `scheduler` containers drop every Linux capability (`cap_drop: ALL`). The scheduler no longer
  runs `apk add curl` at every start (BusyBox `wget`, logs "cleanup call OK"/"failed", warns when `CRON_SECRET` is
  empty). `backup-once.sh` and `restore.sh` pass the database link through a private config file instead of `--uri=`
  (visible in `ps` on the host) — same method as Proofrix. The first-admin and restore instructions use hidden
  `read -s` prompts so keys and passwords never land in the shell history.
- **New `tests/deploy-config.test.ts`** (6 tests): every `NEXT_PUBLIC_*` the code reads is a Dockerfile ARG, a compose
  build arg and in `.env.example`; every `env.ts` variable is documented; no secret is a build arg; capabilities
  dropped; no `--uri=` in backup scripts; CSP/AI switch behaviour. All six fail on v2.6.1.
- Docs: 15 (rewritten for the decisions: staging database `TypingYatra_staging`, Cloudflare zone steps, build-time
  values, SEO checklist, Proofrix lessons, go-live secrets incl. `CERT_SIGNING_SECRET`, rollback, safe restore), new
  `FIRST_VPS_DEPLOYMENT.md` (deployment log with decisions and the **open reminders after go-live**: remove Atlas
  `0.0.0.0/0`, move to a separate MongoDB account, private repo, retire Vercel), `SHARED_SERVER.md` (current copy from
  Proofrix), 03 (first admin), 04, 05, 21, `FILE_DELIVERY.md` (VPS update commands), docs index, CLAUDE.md/AGENTS.md.

## 2026-12-03 — v2.6.1: ready for the shared OVH VPS (no port clashes)

Typing Yatra moves from Vercel to the OVH VPS it shares with Proofrix, Caldoria and Market AI Pro, so ads and paid
plans can be switched on. Deployment only; no app code changed.
- **Fixed Compose project name** `typingyatra` (`docker-compose.yml`): containers, networks and volumes never collide with
  the other projects, whatever the folder is called.
- **No port clashes:** the Docker stack on a PC now uses host port **3200** (`WEB_PORT`, still 127.0.0.1 only) instead of
  3000, which Caldoria and Market AI Pro use. `npm run dev` is unchanged (3000).
- **New `docker-compose.vps.yml`** for the shared server: no host ports at all, the app joins the shared `edge` network as
  `typingyatra-web` (Proofrix's Caddy is the only front door), and this project's own Caddy can never start there.
- **New scripts:** `stack:vps:up` (creates `edge` if missing), `stack:vps:pull`, `stack:vps:down`, `stack:vps:ps`,
  `stack:vps:logs`, `stack:vps:config`, `stack:vps:backup-now`.
- Every service now has a memory limit (`TY_APP_MEM`, `TY_BACKUP_MEM`), a process limit, log rotation (20 MB × 5) and
  `no-new-privileges`; the app gets a writable tmpfs for `.next/cache` (read-only image).
- **Fix:** `NEXT_PUBLIC_CF_BEACON_TOKEN` was not passed to the Docker build (`docker-compose.yml` + `Dockerfile` build
  arg), so Cloudflare Web Analytics would have been missing on the VPS.
- `.env.example`: `WEB_PORT`, `TRUSTED_PROXY_HOPS`, `TRUST_CLOUDFLARE` (both were read by the code but undocumented),
  `TY_APP_MEM`, `TY_BACKUP_MEM`.
- Docs: 15 (rewritten: shared VPS, staging on `staging.typingyatra.online` → moving the live domain from Vercel, which
  secrets must be copied from Vercel), new `SHARED_SERVER.md` (same file in all four projects), 04, docs index, README,
  CLAUDE.md/AGENTS.md rule 5.

## 2026-12-01 — v2.3.2: Cloudflare Web Analytics restored

- Cloudflare Web Analytics showed 0 visits: the domain isn't proxied through Cloudflare (grey cloud), so Cloudflare can't inject its beacon, and the Next.js code had no snippet. Added `CloudflareAnalytics` (`src/components/analytics/`) loading the beacon with `NEXT_PUBLIC_CF_BEACON_TOKEN` (`spa: true` so client-side navigations count).
- CSP allows `static.cloudflareinsights.com` (script) and `cloudflareinsights.com` (connect) only when the token is set.
- `.env.example`, docs 04, 05 and 13 updated.
- New `docs/FILE_DELIVERY.md`: deliveries contain only changed files in the project's folder structure, with the apply script and git commands; referenced from `AI_DOCS_UPDATE_RULES.md`.

## 2026-11-27 — v2.3.1: Part of the Elvoroz family

- The site keeps its own name and logo and is now presented as an **Elvoroz** product: Elvoroz logos in `public/brand/` (original + optimized sizes), "A product of ELVOROZ" footer badge and byline with the mark, an Elvoroz Tech block on the About page, `Organization` JSON-LD with logo.
- **Door intro** — doors with the Elvoroz seal open to "Welcome to the Elvoroz family". Shows on page load at most once every `NEXT_PUBLIC_BRAND_INTRO_INTERVAL_HOURS` (default 2) per browser; on/off with `NEXT_PUBLIC_ENABLE_BRAND_INTRO` (default on). Skippable, bilingual, reduced-motion friendly, no flash (decided in a head script), never shown to bots/automation or on /read, /offline, /admin.
- The Hindi-interface prompt waits until the intro has finished.
- Docs: new 29; updated README index, 04; `.env.example`.

## 2026-11-27 — v2.3.0: Real Exam Mode, Hindi without install, steno, professionals, optional AI

- **Simple-mode UI** (doc 22): presets (Easy / Real Exam / Custom), one-switch bundles with "More options", "?" help on every option; **Hindi interface** (हिंदी / English switch, Hindi dictionary).
- **Real Exam Mode** (doc 26): TCS-style strict screen, exam-day keyboard check (`/keyboard-check`), 5-minute trial round, blocked shortcuts, submit locked to 00:00, **category-wise verdict** (UR/OBC/SC/ST/PwD), scoring transparency report with PDF download, mistake replay, readiness score, paper mode + phone hand-off (`/read`), practice certificates with QR verification (`/verify`).
- **Hindi without installing** (doc 23): Remington GAIL, Kruti Dev and Inscript emulators in every test; `/hindi-keyboard` chart, finger guide with Remington legends, Kruti Dev → Unicode converter.
- **Steno** (doc 24): free dictation at exact WPM (browser voice / reader mode) + transcription test with SSC scoring.
- **Content** (doc 25): template-grammar generator (billions of distinct sentences per style), larger word banks, GK passages, no-repeat tracker, Devanagari validation, `npm run content:check`.
- **Professionals & languages** (doc 27): `/for/doctors`, `/for/lawyers`, `/for/data-entry`; typing in Marathi, Punjabi, Gujarati, Bengali; 6 new exam presets.
- **Tools:** 10-key test, text expander, study plan, tools hub, GK mode, OTG/phone detection, installable app with offline practice and queued result sync.
- **Optional AI** (doc 21): Claude → OpenAI → fallback, keys read once per deploy, circuit breaker, per-user limits, daily budget, cache; full non-AI fallbacks for weak-key passages, coach, explainer, study plan, passage batches. Admin AI status, passage review, certificates, institute tabs.
- **Institute mode** behind `NEXT_PUBLIC_ENABLE_INSTITUTES` (off).
- **SEO** (doc 28): sitemap covers all new pages with hreflang; robots blocks private pages; new `/llms.txt`, `/.well-known/security.txt`, `/humans.txt`, `/opensearch.xml`; search-console verification env vars; static copies in `seo-static/` (`npm run seo:export`).
- **Tests:** unit tests (`npm test`) and Playwright e2e (`npm run test:e2e`).
- Ads and paid plans remain **disabled**.
- New dependencies: `qrcode`, `@fontsource-variable/noto-sans-{gurmukhi,gujarati,bengali}`; dev: `tsx`, `@playwright/test`.
- Docs: new 21–28; updated README index, 01, 04, 13, 18, 20; `.env.example`.

## 2026-11-26 — v2.2.0: Accessibility settings, larger desktop text, animated games

- **Spelling:** "practise" → "practice" everywhere (31 places). The British/Indian verb spelling was intentional, but "typing practice" is what people search for.
- **Larger text on laptops and desktops:** root size 16 px on phones → 17 px (≥1024 px) → 18 px (≥1360 px) → 19 px (≥1800 px) → 21 px (≥2400 px). Content width 76rem; header height in rem; xs/sm sizes nudged up. The typing passage scales too.
- **Accessibility button on every page** (`src/components/a11y/`, `src/lib/client/a11y.ts`, `src/styles/a11y.css`): text size 90–160%, Lexend / OpenDyslexic, line and letter spacing, theme, high contrast, animations (device / reduced / full), colour-blind safe typing, underline links, strong focus, bigger buttons, reading guide. Applied before first paint; saved per device. Also in Profile → Accessibility, the typing Display sheet, the games launcher, the footer, the search palette, `Alt + Shift + A`, and the new `/accessibility` page (in the sitemap).
- **Games: new art and animation kit** (`core/art.ts`): rigged characters with walk cycles, blinking, moods and props; parallax environments, weather, glow sprites, cached layers. All 10 canvas games redrawn; entities pop in, flinch when typed and animate out; richer particles; combo aura; adaptive quality on slow machines; calm mode for reduced motion.
- **Type Racer** is now a side-scrolling race scene (`RaceScene.tsx`) with themed tracks; **Wizard Duel / Spell Brawler** fight in an animated arena (`DuelScene.tsx`); **Typing Detective** has an animated office (`DetectiveScene.tsx`).
- **Live game posters** on the games hub and launcher (`GameArt.tsx`).
- **Fix:** the theme boot script was exported from a client component, so the inline `<script>` rendered a stub and threw "Function statements require a function name" on every page (theme could flash). Moved to `src/lib/client/theme.ts`.
- Fix: game menus no longer eat into exam-mode time (the clock resets when play starts).
- New dependencies: `@fontsource-variable/lexend`, `@fontsource/opendyslexic`.
- Docs updated: 08, 11, 13, 17, 18; README.

## 2026-11-26 — v2.1.0: Razorpay as the default payment provider

- Added Razorpay Subscriptions as the **default** payment provider (`PAYMENT_PROVIDER=razorpay`); Stripe kept as the alternative (`PAYMENT_PROVIDER=stripe`). Both stay disabled while `NEXT_PUBLIC_ENABLE_PAID_PLANS=false`.
- New: `src/lib/server/razorpay.ts` (fetch client, HMAC webhook verification, status mapping), `POST /api/subscription/razorpay-webhook`, `POST /api/subscription/cancel` (cancel at cycle end).
- Checkout is provider-aware (Razorpay hosted `short_url` or Stripe Checkout); `/plans` and `/status` return the provider; Stripe-only routes answer 404 when Razorpay is active.
- User model: `subscription.provider`, `razorpaySubscriptionId`, `cancelAtPeriodEnd`.
- CSP adds Stripe hosts only when Stripe is the provider.
- Plans page shows the provider and a Cancel button (Razorpay) or Manage billing (Stripe); privacy/terms wording made provider-neutral.
- Docs updated: 01, 04, 05, 06, 07, 12, 18; `.env.example`.

## 2026-11-26 — v2.0.0: Next.js rebuild

**Summary:** Rebuilt the whole product as one Next.js 16 + TypeScript app (frontend + API) deployable on Vercel, with a Docker stack for the VPS.

### Platform
- Migrated the React/Vite frontend and Express backend into a single Next.js App Router project; old code moved to `legacy/`.
- Site name is now one env variable (`NEXT_PUBLIC_APP_NAME`); database collection names are decoupled (`DB_COLLECTION_PREFIX`), so renames are safe.
- Feature flags for ads, paid plans and Google login (all off by default).
- Daily cleanup job via Vercel Cron / VPS scheduler.
- Docker Compose stack for the VPS (app, nightly backups of Atlas to disk with retention + size cap, scheduler, optional Caddy HTTPS), plus a restore script.

### Security
- Short-lived access JWTs + rotating hashed refresh tokens with reuse detection; per-request session revocation checks.
- OTPs hashed and purpose-bound with attempt limits (were stored in plain text).
- MongoDB-backed rate limiting that works on serverless; account lockout; no account enumeration.
- CSRF origin checks, zod validation everywhere, body size limits, query-injection sanitisation, upload magic-byte checks.
- Strict security headers + CSP; admin 2FA (encrypted TOTP secrets), invite-only admins, audit log.
- Server-side plausibility check on submitted results (leaderboards can't be trivially forged).
- Removed the legacy admin system-introspection routes.

### Typing & UI
- New typing engine (textarea-based; mobile keyboards and Hindi IME supported).
- **Fixed the typing box overflow**: browser-wrapped text with a scrolling window instead of fixed characters-per-line.
- Hindi rendered per word (conjuncts no longer break) with a typing echo.
- New design system (indigo/marigold/ribbon palette, Bricolage + Atkinson Hyperlegible fonts, light/dark).
- Mobile navigation: bottom tab bar + settings bottom sheet replace the sidebar.
- Global search (Ctrl/⌘ K) for exams, games and pages.
- New finger guide: SVG keyboard with finger zones, animated reaching hands, Shift on the opposite hand, look-ahead key, wrong-key flash, Hindi Inscript legends.
- Results: chart, KDPH, weak-key heatmap, confusion pairs, exam verdict with word-by-word review.

### Exams
- 16 → 44 exam presets after researching official notices; each marked official/reported/practice.
- Removed SSC MTS (no typing test); corrected CPCT, UPSSSC, AIIMS CRE, Rajasthan, SSC Steno.
- Exam catalog with search + filters; a static SEO page per exam with rules, scoring, tips, leaderboard.
- Exam scoring with look-ahead word alignment (no more cascading false mistakes).
- Original exam-style passages (official, legal, general, data entry) in English and Hindi.

### Games
- New canvas game engine (combos, power-ups, waves, bosses, story intros, synthesized sound).
- Rebuilt all 14 games with stories, characters and unique mechanics; added Exam Mode (exam vocabulary + target pace).

### Other
- Drills (16, incl. Hindi Inscript rows, strict mode, weak-key drill), daily challenge (seeded, streaks), Word & Excel practice, Hindi typing guide.
- Analytics page (trend chart, calendar, heatmap, achievements, history), profile (sessions, export, reset, delete).
- Reforix ads (15 s / 5 s unskippable + skippable + inline, `rel="sponsored"`) and Stripe Pro plan — both behind flags; natural editorial Reforix links.
- SEO: sitemap, robots, OG image, icon, manifest, JSON-LD (Organization, WebSite+SearchAction, FAQPage, Quiz, Breadcrumbs).
- Full documentation in `docs/` + standing docs-update rule for humans and AI assistants (`CLAUDE.md`, `AGENTS.md`, Copilot/Cursor rules).
