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

* Free vs Pro catalog: `PLANS` in `src/lib/server/billing.ts` (display prices ₹149 / $2.99 — keep them in sync with the provider's plan amounts).
* Page `/user/subscription` (404 when disabled): currency toggle, upgrade, status banners, and **Cancel subscription** (Razorpay) or **Manage billing** (Stripe portal), chosen by the user's stored provider.
* `isPro(user)` for server-side gating; while paid plans are off it returns `true` for everyone.
* User fields: `subscription.provider`, `razorpaySubscriptionId`, `stripeCustomerId`, `stripeSubscriptionId`, `status`, `plan`, `currentPeriodEnd`, `cancelAtPeriodEnd`.

### Razorpay flow (`src/lib/server/razorpay.ts`, plain fetch — no SDK)
1. `POST /api/subscription/checkout` creates a Razorpay **Subscription** for the configured Plan (`total_count` 120 monthly cycles, `notes.userId`) and returns its hosted `short_url`; the browser redirects there to pay (UPI AutoPay / cards / e-mandate). No Razorpay script runs on our pages, so the CSP needs no change.
2. Razorpay calls `POST /api/subscription/razorpay-webhook`. The signature (`X-Razorpay-Signature` = HMAC-SHA256 of the **raw** body with `RAZORPAY_WEBHOOK_SECRET`) is verified with a timing-safe compare. The webhook is the only source of truth.
3. Status mapping: `active` → active (Pro) · `authenticated`/`created` → incomplete · `pending`/`halted` → past_due (Pro kept for a 3-day grace period) · `cancelled`/`completed`/`expired`/`paused` → canceled (free).
4. `POST /api/subscription/cancel` cancels at the end of the current cycle (`cancel_at_cycle_end`); the user keeps Pro until `currentPeriodEnd`.

**Razorpay setup**
1. Dashboard → Subscriptions → Plans: create a monthly "Pro" plan in INR (and USD if international payments are enabled) → `RAZORPAY_PLAN_PRO_INR` / `RAZORPAY_PLAN_PRO_USD`.
2. Settings → API Keys → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (use test keys first).
3. Settings → Webhooks → URL `https://<domain>/api/subscription/razorpay-webhook`, set a secret → `RAZORPAY_WEBHOOK_SECRET`; enable events `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`.
4. Set `PAYMENT_PROVIDER=razorpay`, `NEXT_PUBLIC_ENABLE_PAID_PLANS=true`, rebuild. Test a subscription in test mode and watch the webhook deliveries in the dashboard.

### Stripe flow (alternative)
* Checkout Session → `POST /api/subscription/webhook` (events `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_failed`), Billing Portal for managing/cancelling.
* CSP automatically allows `js.stripe.com`, `api.stripe.com`, `checkout.stripe.com` only when paid plans are on **and** `PAYMENT_PROVIDER=stripe`.
* Setup: product "Pro" with monthly INR + USD prices → `STRIPE_PRICE_PRO_INR/USD`; webhook `https://<domain>/api/subscription/webhook` → `STRIPE_WEBHOOK_SECRET`; `STRIPE_SECRET_KEY`.

**Switching provider later:** existing subscribers stay with the provider stored on their account (their webhook route only works while that provider is active, so finish or migrate old subscriptions before switching).

### What Pro should unlock (to finish when you launch)
"Ad-free" is automatic once you hide `AdSlot`/interstitials for Pro users (check `user.subscription.plan === "pro"` in `AdSlot` and `useInterstitial`). Deeper analytics (365-day range, per-finger stats) can be gated in `/api/user/profile/results` with `isPro`.
