# 12 · Ads, natural links & paid plans (Razorpay / Stripe)

Both commercial systems are **fully built and switched off by default**, so the free Vercel deployment stays non-commercial. Turn them on in the VPS `.env`:
```env
NEXT_PUBLIC_ENABLE_ADS=true
NEXT_PUBLIC_ENABLE_PAID_PLANS=true
```
and rebuild (`docker compose up -d --build`).

## Natural Reforix links (always on)
Plain editorial links, not ads:
* Footer: "Job hunting after your exam? See Reforix, our hiring platform with verified work history." (`SiteFooter.tsx`)
* Exam results: a note about fake "joining fee" offers linking to **Reforix Check** (`/check`) — genuinely useful to candidates who are about to receive selection calls (`ResultsPanel.tsx`).
* About page: Elvoroz also builds Reforix (`about-us`).

Keep them few and relevant. Repeated sitewide links between sites with the same owner carry little SEO weight and can look manipulative. Never add hidden or keyword-stuffed links.

## Ads — admin-managed (v2.10.0)
Everything about ads is controlled in **Admin → Advertising** (`#promotions`). Nothing is hard-coded any more; the three
former Reforix creatives are created **once** as normal ads (`src/data/ads.ts`, `STARTER_ADS`) the first time the system
is used, so the site looks the same until an admin changes it. Deleting them is permanent (`AdSettings.seeded`).

**Two switches:** `NEXT_PUBLIC_ENABLE_ADS=true` (build time — **rebuild** after changing it; a restart is not enough) and
Advertising → Settings → **Show ads** (runtime, within 30 s). The admin page warns when the build switch is off.
Pro / Ad-free members never see ads (checked once, in `AdsProvider`).

### No ads while typing (v2.10.1)
As soon as a visitor starts typing — a test, exam, drill, daily challenge, game or tool (`html[data-th-typing]`, set by
`holdTypingChrome` from the first key until the test ends), or any key in a text box (8 s after the last key) — every ad
on the page disappears: inline ones turn invisible but keep their space (no page jump) and are not counted, sticky and
floating ones are removed, and no full-screen ad opens. They come back when the typing is finished (`useTypingNow` in
`AdsProvider.tsx`).

### The ad editor (v2.10.1 "studio", redesigned v2.11.0 — `pages/promotions-studio.tsx`, `pages/promotions-preview.tsx`)
A large window over the admin (full screen below 1100 px): six steps on the left (Content · Link & clicks · Design &
size · Timing & skip · Where it shows · When & limits), each with a one-line summary and a warning mark when something
is missing; the form in the middle in titled sections; the preview on the right. Status and Save are always in the top
bar (Ctrl/⌘+S; Esc or a click outside asks before discarding changes).
v2.11.0 controls: every text box is the same height with a clear border and focus ring; sliders have their exact value
in a small box (with the unit) on the label row instead of a cramped box beside the slider; colours are one field
(swatch + hex, "None" where allowed); on/off switches are full rows; radio cards show a tick.

**Realistic preview (v2.11.0):** the ad is shown inside a mock page of this site at the **real width** (desktop
1280 px, side rails on 1600 px, tablet 820 px, phone 390 px), scaled down to fit — px sizes look exactly as visitors
see them. "All places" shows one mock for each kind of place the ad uses — in the page (e.g. under the typing test),
side rails, top banner, sticky bottom bar, floating corner card, full-screen (playable countdown) — each can be opened
large; light / dark page. Plus a "How it will behave" summary.
The preview uses neutral class names (`tya-cv-*`, copied from `ads.css` into `admin.css` by
`scripts/sync-preview-css.mjs`, run before dev/build and checked by a test): ad blockers and browser shields hide
`th-ad…` elements, which left only the "Sponsored" label visible in v2.10.0. If anything still hides it — or an image
under `/ads/` is blocked — the editor says so.

### An ad (`AdCampaign`)
| Part | Options |
|---|---|
| Basics | name (admin only), status active / paused / draft, internal note |
| Link & clicks | link address (https:// or a site path), **what is clickable: the whole ad (default) or only the button**, new tab, UTM tags (the exact final link is shown), always `rel="sponsored"`. With video player controls on, only the button links |
| Creative | **image**, **video** (MP4/WebM; autoplay, muted, loop, controls, *must watch to the end*) or **text only**; upload to Cloudinary (image ≤ 5 MB, video ≤ 40 MB, real file type checked) or paste an `https://` / `/path` address; alt text, poster; brand, headline, text, button text, link (new tab, UTM tags), label ("Sponsored" by default) |
| Design | layout (media beside text / above text / **text over media** / text only), **text position** (9-point grid), alignment, font, headline colour / size / weight, text colour / size, **text background colour + opacity + padding**, card background (plain or gradient), border, corner radius, button colours and shape, media shape (16:9, 1:1 …), fit, focus |
| **Image / video size** (v2.11.0) | **Automatic** (fills its part of the ad, as before) · **Width × height in px** (0 = automatic for that side; a lock keeps the file's real shape; common sizes 300×250, 336×280, 728×90, 970×250, 160×600, 300×600, 320×100, 468×60, "Real size") · **% of the real size** (1–400 %, same % for both sides or separate). Alignment left / centre / right. The editor measures the file's real size when it loads and saves it with the ad (`media.width` / `media.height`); the site also measures it if missing. Always shrinks to fit a smaller screen (keeps its shape). The sticky-bar and compact thumbnails keep their small size. `design.mediaSize`, `mediaDisplaySize()` in `select.ts`, `-sized` rules in `ads.css` |
| Timing (full-screen placements) | use the placement's timing, or the ad's own: **3 / 5 / 10 / 15 / 20 / 30 / 45 / 60 s or any 1–120 s**, **skippable or not**, skip unlocks after N s, countdown ring on/off |
| Where | placements (tick any, or **every placement** incl. future ones), only-on / never-on page patterns, devices (desktop / tablet / mobile), audience (everyone / guests / signed-in free members) |
| When & how often | start / end date-time, weekdays, hours (overnight windows work), **priority** (higher first) and **weight** (share among equals), max per visitor per day, minutes between showings, stop after N impressions / clicks |

Preview: mock pages for each kind of place (see above) — rendered by the same component visitors get
(`src/components/ads/AdCreative.tsx`).

### Placements (`src/data/adPlacements.ts`)
| Id | Where | Type | Default |
|---|---|---|---|
| `site.top-banner` | every page, under the header | banner (closable) | off |
| `site.before-footer` | every page, above the footer | inline | off |
| `site.bottom-sticky` | every page, fixed bottom bar | sticky (closable, delay) | off |
| `site.floating` | every page, bottom-left card | floating (closable, delay) | off |
| `site.rail-left` / `site.rail-right` (v2.11.0) | empty space left / right of the page on wide screens (gap ≥ 120 px, about 1540 px+); fade near the footer; never on tablets / phones | rail (closable, 2 s delay) | on — **home page only** (`/`); add pages in the placement |
| `site.page-entry` | every page, when it opens | full-screen | off |
| `home.results` | home, under the test result | inline | on |
| `home.after-test` | home, right after the typing test | inline | on* |
| `home.mid` | home, between tools and "what makes this different" | inline | on* |
| `home.bottom` | home, above the FAQ | inline | on* |
| `exams.top` | /exams, under the heading | inline | on* |
| `exam.page` | every exam page, at the end | inline | on* |
| `game.page` | every game page, under the game | inline | on* |
| `daily.bottom` | /daily, bottom | inline | on* |
| `tools.page` | every tool page, at the end | inline | on* |
| `practice.page` | /steno, bottom | inline | on* |
| `guides.article` | every guide + /methodology, at the end | inline | on* |
| `profession.page` | every /for/… page, at the end | inline | on* |
| `exams.catalog` | /exams, between groups | inline | on |
| `exam.start` | before an exam test | full-screen 15 s unskippable, once per 30 min | on |
| `exam.results` | under the exam score | inline | on |
| `games.hub` | /games, under the list | inline | on |
| `game.start` | before a game | full-screen 5 s unskippable, once per 15 min | on |
| `drills.top` | /drills, above the drills | inline | off |
| `drill.start` | switching drills | full-screen 10 s, skip after 5 s, once per 20 min | on |
| `daily.start` | before the daily challenge | full-screen 5 s unskippable, once per 60 min | on |
| `tools.hub` | /tools, under the tools | inline | off |
| `guides.list` | /guides, under the list | inline | off |

\* on, but empty until an ad chooses it (or an ad uses "Every placement").

**Removed in v2.11.0:** `home.top` (between the intro and the typing test) — it pushed the test down the page. The home
page now shows ads in the side rails (wide screens), right below the typing test, under the result, and between later
sections. Ads that targeted only `home.top` show nowhere until another place is ticked.

**Full-screen placements show length, skippable / can't skip, skip after and "show again after" right on their row**
(saved at once). Per placement (Advertising → Placements, click one): on/off; **rotation** — one ad by priority+weight, random, in turn
(sequence), **several together (stack)** or **carousel** (N ads, S seconds each); full-screen length / skippable / skip
after; frequency cap (minutes); closable; appear-after delay; only-on / never-on pages (site-wide placements are
narrowed this way); **pin specific ads**; max width and alignment; reset to defaults.

Page patterns: `/exams` = that page, `/exams/*` = one level below, `/exams/**` = the page and everything below.

**Add a placement:** add an entry to `AD_PLACEMENTS`, then render `<AdSlot id="x.y" />` or
`const { gate, modal } = useInterstitial("x.y")` + `gate(() => start())` + `{modal}`. It then appears in the admin, the
ad editor and the navbar by itself. `tests/ads.test.ts` fails if an id is used but not registered, or registered but never rendered.

### Settings (`AdSettings`)
Show ads (master), label, show to signed-in free members, max full-screen ads per visitor per hour (default 4), seconds
between two full-screen ads (default 60), pages that never show ads, count impressions/clicks, `utm_source`.
v2.11.0: **most ads on one page** (`maxPerPage`, default 4, 0 = no limit; full-screen ads don't count) and **same ad only
once per page** (`oncePerPage`, default on).

### Calmer pages (v2.11.0)
Slots on a page ask for ads together (`AdsProvider.request`, answered ~0.1 s later) and are filled in **rank order** —
side rails first, then "below the typing test" / "under the result", then other inline places, banners, sticky,
floating (`rank` in `AdPlacement`, `placementRank()`). With "once per page", an ad already on the page isn't picked again;
when ads run out or the page limit is reached, lower-ranked slots stay empty (no blank box). Closing a slot frees its
share.

### How it runs
* `GET /api/campaigns/live` — active ads + enabled placements + display settings; cached 30 s per process and dropped
  when an admin saves. Never fails a page (no DB → `{enabled:false}`). Named `/campaigns`, not `/ads`, and the admin
  page file is `promotions.tsx`: ad blockers block addresses containing "ads"/"advertising", which would break the admin
  for an owner who uses one.
* The browser picks ads (`src/lib/shared/ads/select.ts`: pages, device, audience, schedule, per-visitor caps, rotation).
  Per-visitor memory in localStorage `th.ads.v2` (last seen per ad, placement caps, full-screen times); closed banners in
  sessionStorage for the visit.
* Counters: `POST /api/campaigns/event` (batched, `sendBeacon`), impression = at least half the ad on screen; clicks,
  skips, watched-to-end. Stored as **daily totals only** per ad × placement (`AdStat`, kept 400 days) — no visitor id, IP
  or cookie. Rate-limited per IP (240/min, extra events dropped silently).
* Reports: Advertising → Overview — impressions, clicks, CTR, skips, completes; per day, per ad, per placement; 7/30/90/365 days.
* CSP: while `NEXT_PUBLIC_ENABLE_ADS=true`, `img-src` and `media-src` allow any `https:` host (pasted image/video
  addresses). Scripts stay locked down. Links use `rel="sponsored noopener"`.

## Paid plans — Razorpay (default) + Stripe (alternative)
Switch providers with one variable (server env, no code change):
```env
PAYMENT_PROVIDER=razorpay   # default, primary
PAYMENT_PROVIDER=stripe     # alternative
```
Both are dormant until `NEXT_PUBLIC_ENABLE_PAID_PLANS=true`; while it's off every billing endpoint (including both webhooks) answers 404.

* Prices are **managed by admins** (Admin → Pricing, v2.7.0); nothing is hard-coded. See "Pricing" below.
* Page `/user/subscription` (404 when disabled): prices in the visitor's own currency, Monthly / Yearly choice, upgrade,
  status banners (it re-checks every 5 s while a payment is pending), and **Cancel subscription** (Razorpay) or
  **Manage billing** (Stripe portal), chosen by the user's stored provider.
* `isPro(user)` for server-side gating (while paid plans are off it returns `true` for everyone);
  `subscriptionIsPro()` in `src/lib/shared/pricing.ts` is the same test for the browser (`user.subscription.pro`).
* User fields: `subscription.provider`, `razorpaySubscriptionId`, `stripeCustomerId`, `stripeSubscriptionId`, `status`,
  `plan`, `currentPeriodEnd`, `cancelAtPeriodEnd`, and since v2.7.0 `interval` (monthly/yearly), `currency`, `syncedAt`.

### What Pro gives (v2.7.0)
* **No ads**: `AdSlot` and `useInterstitial` render nothing for Pro members (`user.subscription.pro`).
* The Pro list on the plan card is edited by admins. **List only what the code really delivers** — before v2.7.0 the card
  promised analytics, training plans and alerts that were never limited to Pro (everyone has them). Selling promises
  that aren't kept leads to refund disputes and trouble with the payment provider. To add a real Pro-only feature,
  check `isPro(user)` in its API route, then add the line in Admin → Pricing.

### Pricing (admin-managed, v2.7.0)
* Admins enter **INR prices only** (Pro monthly, Pro yearly) and the rate (default **95 INR = 1 USD**). USD =
  INR ÷ rate, **rounded to whole dollars**, at least $1 (`usdFromInr`). Defaults until the first save: **₹149/month
  ($2)** and **₹1,199/year ($13, ≈33 % cheaper than 12 × monthly)**. Yearly may not cost more than 12 × monthly.
* **Currency by country, decided on the server:** Cloudflare's `CF-IPCountry` header — `IN` → INR, every other
  country → USD (`currencyForCountry`). The browser cannot choose (checkout ignores any currency it sends). Requires
  Cloudflare → Network → **IP Geolocation** on (default on). Without the header (local development) → INR.
* **Razorpay plans are created by the server** when an admin saves (`POST /v1/plans`; `savePricing` in
  `src/lib/server/pricing.ts`). Razorpay plans can never be edited, so a changed price creates **new** plans; existing
  subscribers keep the price they signed up at. The INR plan must succeed or nothing is saved; if the USD plan is refused
  (e.g. international payments not enabled on the Razorpay account) the reason is shown in Admin → Pricing and
  visitors outside India see "Payments in US dollars aren't available yet".
* Stored in the `BillingConfig` document (key `main`): prices, rate, plan ids, Pro list, and a history of every change.
  `RAZORPAY_PLAN_PRO_INR/USD` in `.env` are only a fallback for the monthly plan until the first save.
* Saving needs a **fresh authenticator code**; it is written to the audit log and **emailed to every admin**.

### Codes, add-ons and free access (v2.8.0)
**Abilities** (`src/lib/shared/perks.ts`) — the only things paid access can unlock, each enforced on the server:
`ad_free` (no ad slots / interstitials — `user.perks.adFree`), `ai_boost` (3 × personal AI limits —
`src/lib/server/ai/guard.ts`), `premium_mocks` (passages an admin marked premium — `/api/passages`, answered privately
for those members). Pro (subscription or given) includes `ad_free`. Nothing that is free today became paid.

**Add-ons** (`Addon` model; Admin → Subscriptions → Add-ons): one-time purchases of abilities for N days (0 = lifetime).
Starting set (created on first use, editable): **Exam Mock Pack** ₹249 / 365 days (premium mocks — what exam-typing
sites in India sell most), **AI Coach Boost** ₹99 / 30 days, **Ad-free Pass** ₹199 / 90 days. Bought through a Razorpay
**payment link** (`POST /api/addons/checkout`, hosted page, no CSP change) in the visitor's currency (USD = ₹ ÷ rate);
finished by the webhook (`payment_link.paid`) or the direct check (`syncOpenAddonPayments`) → payment captured + a
`Grant` (unique per payment, so never twice). Extending: a new period starts when the current one ends.

**Free access** (`Grant` model, ledger): Pro or an add-on for a member, from an admin, a gift code or a purchase.
Admins give it to one member, selected members or a pasted list of emails; revoke any time.

**Codes** (`Coupon` + `Redemption` models; Admin → Codes). Each member can use a code once.
* **Discount** (% or ₹ off): the server creates a discounted Razorpay plan for that code at today's price (cached on the
  code; a new one if the base price or rate changes) and the member pays the lower price **on every payment**. Never
  below ₹10 / $1. Counted when Razorpay reports the subscription active.
* **Free trial** (N days): subscription with a later `start_at`; the member approves the payment method now and is first
  charged after the trial. Pro during the trial (status `trialing`). Counted at activation.
* **Gift** (Pro or an add-on for N days / lifetime): access at once, no payment; claimed atomically so a single-use code
  can't be used twice.
* Batches: up to 1 000 single-use codes with a prefix and a batch id; CSV export. Codes avoid look-alike letters.
* Member side: `POST /api/codes/redeem` (gift → access; discount/trial → checked and described) and `code` in
  `POST /api/subscription/checkout`. (The input box on `/user/subscription` waits for the owner's go-ahead — member pages
  are not changed without it.)

**Payments ledger** (`Payment` model; Admin → Payments): subscription charges (from the subscription's invoices — direct
check — or the `subscription.charged` webhook) and add-on purchases. The Razorpay account is shared with other projects:
only payments of subscriptions/links this site created are recorded. **Refunds** (full or partial, reason required) go
through `POST /v1/payments/:id/refund`; a refund does not cancel the subscription (Members → Subscription → Cancel).

### Store set-up (v2.9.0)
One action prepares everything the paid side needs; it only **adds** what is missing and is safe to repeat
(`src/lib/server/store.ts`):

| Step | What it creates | Never |
|---|---|---|
| Premium passages | 12 original exam passages (`src/data/premium-mocks.ts`: official, legal, general, news, data, medical), approved and `premium` | duplicates (same hash as Admin → Passages) |
| Add-ons | the default add-ons that don't exist yet. **Exam Mock Pack** is on sale only while there are ≥ 10 approved premium passages (otherwise it is paused, so nobody pays for nothing) | overwrites an admin's edits |
| Razorpay plans | monthly / yearly × INR / USD at the **current** prices where a plan id is missing (USD may be refused → reason shown) | changes a price |
| Starter codes | `LAUNCH20` (20 % off every payment, 90 days), `TRY7` (7 days free, monthly, 180 days), `YEARLY15` (15 % off yearly, 180 days) — all **paused**; switch on in Codes | gift codes |

Run it from **Admin → Subscriptions → Plans & prices → Store set-up → Run set-up** (fresh 2FA code, every admin gets
an email) or on the server:
```bash
app typingyatra exec app node scripts/ops/store.mjs status   # read-only checklist
app typingyatra exec app node scripts/ops/store.mjs setup    # create what is missing
```
The script calls `http://127.0.0.1:3000/api/cron/store` inside the container with `CRON_SECRET` from the container's
environment (never printed); that endpoint answers 404 to anything that came through Cloudflare. Both ways are
audited (`store.setup`).

**Member page** (`/user/subscription`, v2.9.0): **Have a code?** box — gift codes switch on at once; discount and trial
codes are shown as applied and sent with the Pro checkout (the server checks them again). **Add-ons** cards in the
visitor's currency with **Buy** (Razorpay payment link) or **Active until … / Add more days**; back from paying
(`?addon=paid`) the page re-checks a few times. A Pro given as a gift shows "Pro (gift) until …".

### Razorpay flow (`src/lib/server/razorpay.ts`, plain fetch — no SDK)
1. `POST /api/subscription/checkout` (`{ interval }`) picks the plan for the visitor's currency, creates a Razorpay
   **Subscription** (`total_count` 120 monthly or 10 yearly cycles, `notes.userId/email/interval`) and returns its
   hosted `short_url`; the browser redirects there to pay (UPI AutoPay / cards / e-mandate). No Razorpay script runs on
   our pages, so the CSP needs no change.
2. State reaches us two ways, both through `applyRazorpaySubscription()`:
   * **Webhook** `POST /api/subscription/razorpay-webhook` — signature `X-Razorpay-Signature` = HMAC-SHA256 of the
     **raw** body with `RAZORPAY_WEBHOOK_SECRET`, timing-safe compare.
   * **Direct check** (`syncRazorpayForUser`, v2.7.0) — `GET /api/subscription/status` (at most every 20 s per user) and
     `GET /api/user/auth/me` (only while a payment is pending, or after the paid period ended: renewal) ask Razorpay
     for the subscription. So Pro switches on right after payment **without the webhook** (staging, or before Razorpay
     has verified the live site), and renewals are seen even if a webhook is missed. Only subscriptions whose
     `notes.userId` is that user are applied.
3. Status mapping: `active` → active (Pro) · `authenticated`/`created` → incomplete · `pending`/`halted` → past_due (Pro kept for a 3-day grace period) · `cancelled`/`completed`/`expired`/`paused` → canceled (free).
4. `POST /api/subscription/cancel` cancels at the end of the current cycle (`cancel_at_cycle_end`); the user keeps Pro until `currentPeriodEnd`.

**Razorpay setup**
1. Settings → API Keys → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. For USD: enable international payments (cards) for
   subscriptions on the account.
2. Admin → Pricing → check the prices → **Save prices** (creates the plans; no need to create plans in the dashboard).
3. Once Razorpay has verified the live site: Settings → Webhooks → URL `https://<domain>/api/subscription/razorpay-webhook`, set a secret → `RAZORPAY_WEBHOOK_SECRET`; enable events `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed` **and `payment_link.paid`** (add-ons, v2.8.0).
4. Set `PAYMENT_PROVIDER=razorpay`, `NEXT_PUBLIC_ENABLE_PAID_PLANS=true`, rebuild.

### Stripe flow (alternative)
* Checkout Session → `POST /api/subscription/webhook` (events `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_failed`), Billing Portal for managing/cancelling.
* CSP automatically allows `js.stripe.com`, `api.stripe.com`, `checkout.stripe.com` only when paid plans are on **and** `PAYMENT_PROVIDER=stripe`.
* Setup: product "Pro" with monthly INR + USD prices → `STRIPE_PRICE_PRO_INR/USD` (Stripe: monthly only, prices from `.env`, not from Admin → Pricing); webhook `https://<domain>/api/subscription/webhook` → `STRIPE_WEBHOOK_SECRET`; `STRIPE_SECRET_KEY`.

**Switching provider later:** existing subscribers stay with the provider stored on their account (their webhook route only works while that provider is active, so finish or migrate old subscriptions before switching).

