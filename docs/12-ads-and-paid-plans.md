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

## Ads (when enabled)
Creatives: `src/data/ads.ts` — copy taken from reforix.org's real offering (verified experience, Reforix Check, Layoff Kit). Images: `public/ads/reforix-home.webp` (the supplied homepage screenshot) and `public/ads/reforix-verified-card.webp` (crop of its "verified" card). Styled to Reforix's dark indigo/teal brand (`src/styles/ads.css`). All ad links use **`rel="sponsored noopener"`** and UTM tags (`utm_source=<site>`, `utm_medium=display`, `utm_campaign=<placement>`).

### Placements
| Type | Where | Rule |
|---|---|---|
| Interstitial, **15 s unskippable** | Before an exam test starts | Once per 30 min |
| Interstitial, **5 s unskippable** | Before a game starts | Once per 15 min |
| Interstitial, **5 s unskippable** | Before the daily challenge | Once per 60 min |
| Interstitial, 10 s, **skippable after 5 s** | Switching drills | Once per 20 min |
| Interstitial, 15 s, skippable after 5 s | `test-break` (defined, unused — for future use) | |
| Inline card | Under results (home + exam), in the exam catalog, on the games hub | Static |

Interstitials (`components/ads/Interstitial.tsx`) only count down while the tab is visible, show a progress ring, and are frequency-capped in `localStorage` (`th.ads.v1`). Rules live in `INTERSTITIALS` in `src/data/ads.ts`. Use `const { gate, modal } = useInterstitial("placement")` and wrap the action: `gate(() => start())`.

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
3. Once Razorpay has verified the live site: Settings → Webhooks → URL `https://<domain>/api/subscription/razorpay-webhook`, set a secret → `RAZORPAY_WEBHOOK_SECRET`; enable events `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`.
4. Set `PAYMENT_PROVIDER=razorpay`, `NEXT_PUBLIC_ENABLE_PAID_PLANS=true`, rebuild.

### Stripe flow (alternative)
* Checkout Session → `POST /api/subscription/webhook` (events `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_failed`), Billing Portal for managing/cancelling.
* CSP automatically allows `js.stripe.com`, `api.stripe.com`, `checkout.stripe.com` only when paid plans are on **and** `PAYMENT_PROVIDER=stripe`.
* Setup: product "Pro" with monthly INR + USD prices → `STRIPE_PRICE_PRO_INR/USD` (Stripe: monthly only, prices from `.env`, not from Admin → Pricing); webhook `https://<domain>/api/subscription/webhook` → `STRIPE_WEBHOOK_SECRET`; `STRIPE_SECRET_KEY`.

**Switching provider later:** existing subscribers stay with the provider stored on their account (their webhook route only works while that provider is active, so finish or migrate old subscriptions before switching).

