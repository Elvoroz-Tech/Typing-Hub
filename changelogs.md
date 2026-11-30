# Changelog

Newest first. Every major change adds an entry here (see `docs/AI_DOCS_UPDATE_RULES.md`).

## 2026-11-30 — v2.6.0: SEO — redirect fix, real sitemap dates, trust signals, calculators, guides

- **Search Console "Page with redirect" fixed:** the site's own search index linked to `/languages` (a redirect page). It now points to `/guides/hindi-typing`; the `/languages` page file is gone and both old URLs (`/contac-us`, `/languages`) are plain 308s in `next.config.ts`. A new test fails the build if any internal link targets a redirecting URL. Docs 13 explains how to validate the fix in Search Console.
- **Sitemap:** `lastModified` are real dates (`src/data/contentDates.ts`; exam pages use `verifiedAt` or the catalogue review date) instead of "now"; the fake `hi-IN` hreflang (same URL as English) was removed from the sitemap and root layout.
- **Structured data:** deprecated `Quiz` replaced by `WebPage` + `WebApplication` + `BreadcrumbList` on exam pages; `WebApplication` on home; `alternateName` "टाइपिंग यात्रा"; helper builders in `components/seo/schema.ts`.
- **Exam pages:** "Quick answer" box (speed, backspace, mistake rule), "Preset last reviewed" date, optional official-notice link (`exam.verifiedAt`, `exam.sourceUrl` — new optional fields).
- **Canonicals:** the root layout no longer sets `canonical: "/"` (pages without their own would inherit it); home sets it. Test requires a canonical on every indexable page.
- **robots / crawlers:** `/verify/` is crawlable (pages stay `noindex` + new `X-Robots-Tag`), explicit allow for OAI-SearchBot, ChatGPT-User, PerplexityBot, Bingbot; `ROBOTS_BLOCK_AI_TRAINING=1` opts out of AI-training crawlers.
- **IndexNow:** `/indexnow.txt` key route + `npm run seo:indexnow`. **Core Web Vitals** (LCP/INP/CLS/FCP/TTFB) sent to GA4 as `web_vitals` via Next's `useReportWebVitals` (no new dependency).
- **New pages:** `/guides` hub, `/guides/typing-speed-required-for-government-jobs` (table generated from the catalogue), `/guides/full-and-half-mistakes-typing-test`, `/methodology`, free calculators `/tools/net-speed-calculator`, `/tools/kdph-wpm-converter`, `/tools/exam-speed-finder`; added to search, tools menu/footer and the sitemap.
- **New env vars** (run `npm run env:setup`): `INDEXNOW_KEY`, `ROBOTS_BLOCK_AI_TRAINING`. No new dependencies.
- Tests: `tests/seo.test.ts` (70 unit tests pass). Docs: updated 04, 13 (+ `docs/SEO/`), 28, 35 (implementation status), README. `seo-static/` regenerated.
- Not done yet (documented in doc 35): real `/hi/` Hindi pages + hreflang, exam × language pages, original data study.

## 2026-11-29 — v2.5.0: Detailed results with interactive charts, signed certificates, Google Analytics

- **Results always show, with details** (doc 31): results can no longer go blank — the dashboard and the coach/replay block each sit in an error boundary; the result scrolls into view when a test ends; the classic speed chart no longer spikes at the start.
- **"Where exactly did I go wrong?"** — new analysis engine (`src/lib/shared/analysis/deep.ts`): every word with what you typed vs expected and the mistake type (spelling, capital, punctuation, joined/split, missing, extra) plus how to fix it, keys you miss and what you hit instead, slow fingers and letter pairs, skills profile, raw → net breakdown. Practice tests now get the word-by-word review too (it used to be exam-only).
- **Interactive charts everywhere** — new dependency-free SVG kit (`src/components/viz/`): gauge, KPI cards with sparklines, line/area (zoom, crosshair), stream, candlesticks, bar, bullet, slope, dumbbell, waterfall, donut, radar, sunburst, treemap, marimekko, sankey, chord, network, violin/box, bubble, heatmap, calendar, bump, parallel coordinates, word cloud. Hover, click-to-filter, keyboard, full screen, PNG download, entrance animations. Used on every result (≈20 cards), the progress page (≈20 cards, extended API) and game-over screens. Choropleth/cartogram/hexbin skipped (no geographic data).
- **"Modern visuals & animations" switch** on results, the progress page and the accessibility panel — off = the previous classic layout. Respects Reduce motion.
- **Certificates for every test type** (doc 32): signed in, ≥ 1 min, ≥ 90 % accuracy (practice, exam, drill, daily). Ed25519 digital signature, unique guilloché artwork, microtext, watermark, seal, stamp, QR with signature prefix, security hash; vector PDF download (Hindi names shaped correctly); new verify page with genuine/legacy/revoked/tampered status and QR mismatch warning; public key endpoint; "My certificates" on the profile. New numbers start with `TY-` (old `TH-` still verify).
- **Google Analytics** (doc 33): set `NEXT_PUBLIC_GOOGLE_TAG_ID` and every page view (including client-side navigation) is tracked, plus test/game/search events; CSP opened only for a valid ID; privacy page updated automatically.
- **Header & footer:** the header is wider on large screens and the search bar is a real wide input there; footer columns are balanced (no extra space on the right).
- **Console clean-up:** fixed React "key spread into JSX" error in the search palette; guests no longer trigger a 401 from `/api/user/auth/me`.
- **New env vars** (run `npm run env:setup`): `NEXT_PUBLIC_GOOGLE_TAG_ID`, `CERT_SIGNING_SECRET` (set once, never change).
- **New dependencies** (run `npm install`): `pdfkit`, `svg-to-pdfkit`, `@fontsource/cormorant-garamond`, `@fontsource/lexend`, `@fontsource/noto-sans-devanagari`, dev `@types/pdfkit`.
- Tests: `tests/analysis.test.ts`, `tests/certificates.test.ts` (64 unit tests pass).
- Docs: new 31, 32, 33, 34 (how to apply/make update zips); updated README, 04, 06, 18, 26, docs index.

## 2026-11-28 — v2.4.1: AI abuse protection (cost safety) + database filter fix

- **AI can no longer be used as a free chatbot or burn money** (doc 21):
  - no free text reaches a model: strict schemas (single keys, short words, bounded numbers, exam ids from the catalogue), coach tips rebuilt on the server, plan details taken from the catalogue;
  - paid calls only for signed-in, email-verified accounts older than 24 h (`AI_MIN_ACCOUNT_AGE_HOURS`);
  - new guard (`src/lib/server/ai/guard.ts`): per-feature, per-user per minute / per day, per IP per day, site per minute, calls per day, **tokens per day and per month**, one call at a time per user, max parallel per server, max provider attempts — all fail **closed** if the DB is unreachable;
  - output guard rejects code, links, markup and "as an AI" replies; strikes lead to automatic 24 h bans of the user and their IP;
  - admin AI status shows blocked requests by reason, active bans and token use.
- **Client IP spoofing fixed site-wide**: limits for login, OTP, signup, contact and AI used the first `X-Forwarded-For` entry, which any script can fake. Now the proxy-written entry is used (`TRUSTED_PROXY_HOPS`, `TRUST_CLOUDFLARE`), IPv6 grouped per /64.
- **Database filter bug fixed**: with `sanitizeFilter` on, every `$gt / $lt / $in / $ne` filter matched nothing. Affected: active-sessions list, **"sign out other devices" (revoked nothing)**, admin invitation acceptance, certificate cooldown, nightly cleanup, exam calendar, leaderboard rank, admin dashboard counts. All wrapped with the new `op()` helper.
- New env vars in `.env.example` (run `npm run env:setup` to add them): `AI_MIN_ACCOUNT_AGE_HOURS`, `AI_USER_PER_MINUTE`, `AI_USER_DAILY`, `AI_IP_DAILY`, `AI_GLOBAL_PER_MINUTE`, `AI_DAILY_TOKEN_BUDGET`, `AI_MONTHLY_TOKEN_BUDGET`, `AI_MAX_CONCURRENT`, `AI_MAX_ATTEMPTS`, `AI_STRIKE_LIMIT`, `AI_BAN_HOURS`, `AI_DISABLED_FEATURES`, `TRUSTED_PROXY_HOPS`, `TRUST_CLOUDFLARE`.
- Tests: `tests/ai-abuse.test.ts`, `tests/ai-guard-scenarios.test.ts` (49 unit tests pass).
- Docs: updated 05, 21, 18.

## 2026-11-28 — v2.4.0: Typing Yatra — focus, full-screen OTG mode, smarter search, Hindi typing switch, faster games

- **New name and domain:** the site is **Typing Yatra** at **https://typingyatra.online** (defaults in `src/config/site.ts`, `.env.example`, Docker, SEO files regenerated with `npm run seo:export`). Emails come from `noreply@typingyatra.online`, support is `contact@typingyatra.online`. Elvoroz stays the publisher; Reforix stays the partner. `DB_COLLECTION_PREFIX` stays `TypingHub` so existing accounts keep working. Package renamed `typingyatra`; new backups are named `typingyatra-*.archive.gz` (old `typinghub-*` files are still pruned).
- **Typing focus everywhere** (doc 30): Start / first keystroke brings the text and live stats under the header; phones follow the on-screen keyboard; while typing on small screens the header, tab bar and floating buttons get out of the way. Same for every game (they used to open half off-screen because the hidden input pulled the page down).
- **Full-screen OTG mode** (doc 30): landscape full-screen typing for phones/tablets with a USB keyboard — only the text, live stats and Alt+↑/↓ size / Esc exit.
- **Search:** header bar is icon-only (no placeholder, no Ctrl K hint; shortcuts still work). New typo-tolerant engine (typos, missing letters, glued words, short forms like hc/deo/ldc, Hindi ⇄ English, "showing results for", "did you mean", partial matches) also used by the exam catalogue. Bigger, redesigned modal with grouped results (exam rows, game tiles, tool rows, category chips), recent items and a friendly nothing-found panel. 20 more pages/tools indexed.
- **Hindi typing switch:** choosing हिंदी interface asks whether typing should be Hindi too; Yes switches every typing page to Hindi with Remington GAIL (on-page keyboard).
- **Games:** no-repeat word decks, much larger vocabularies and themed lists, instant next word when the field is empty, new **Speed** setting (Relaxed / Normal / Fast / Turbo) remembered with difficulty.
- **Email:** Twilio Email API is now the only provider (`TWILIO_EMAIL_API_KEY`, `TWILIO_EMAIL_API_SECRET`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `CONTACT_EMAIL`, `EMAIL_PROVIDER=twilio`); every email ends with "Questions? Write to …". Local dev without keys prints emails to the console. Removed `@sendgrid/mail` and `nodemailer`.
- **npm scripts:** `env:setup` (create `.env` from `.env.example`, or append only the missing keys with their comments — values never overwritten, empty JWT/cron/bootstrap secrets generated — for every `.env.example` in the repo), `env:check`, `env:secret`, `docker:down`, `docker:up:proxy`, `docker:restart`, `docker:logs`, `docker:ps`, `check`, `clean`. `docker:up` and `dev` run env:setup first. Docker now passes every `NEXT_PUBLIC_*` value as a build arg.
- **Responsive:** fixed content being cut off on phones (home test, steno, Hindi keyboard, text expander, games list, keyboard check, study plan) — all fixed-minimum grids are now container-safe, new `src/styles/responsive.css` safety layer, tighter header for 861–1100 px tablets, game play field sized to the visible screen on touch devices. Verified: 33 pages × 8 widths (320–1280) with no horizontal overflow.
- **Tests:** `tests/search.test.ts`, `tests/games.test.ts` (36 unit tests pass).
- Docs: new 30; updated README, 01, 03, 04, 11, 13, 15, 17, 18, 20, 28; `.env.example`.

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
