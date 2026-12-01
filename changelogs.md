# Changelog

Newest first. Every major change adds an entry here (see `docs/AI_DOCS_UPDATE_RULES.md`).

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
