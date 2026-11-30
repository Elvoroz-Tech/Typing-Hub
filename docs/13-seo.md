# 13 · SEO

> What's implemented. For the full strategy, audit fixes and roadmap see **doc 35 (advanced SEO guide)**.

## Page strategy
Each exam has its own static page at a search-shaped URL (`/exams/ssc-chsl-typing-test`, `/exams/rrb-ntpc-typing-skill-test`, …) with a unique title ("SSC CHSL Typing Test — Free Online Practice (35 WPM English / 30 WPM Hindi · 10 min)"), description built from the real rule, an H1, a rules summary, a scoring explanation, tips and related exams (internal links). Games and guides have their own static pages too.

## Technical
| Item | Where |
|---|---|
| Titles/descriptions/canonicals | `metadata` / `generateMetadata` per page; template `%s | <SiteName>` in `src/app/layout.tsx` |
| Sitemap | `src/app/sitemap.ts` — real `lastModified` dates from `src/data/contentDates.ts` (exam pages: `exam.verifiedAt` or `CONTENT_UPDATED.examsReviewed`), **no hreflang** (no Hindi URLs exist yet) |
| robots.txt | `src/app/robots.ts` — disallows `/api/`, `/admin`, `/user/`, `/read`, `/offline`; `/verify/` is crawlable (its pages are `noindex` + `X-Robots-Tag`); explicit allow for OAI-SearchBot, PerplexityBot, Bingbot…; `ROBOTS_BLOCK_AI_TRAINING=1` blocks training bots |
| IndexNow | `src/app/indexnow.txt/route.ts` (key file) + `scripts/indexnow.mjs` (`npm run seo:indexnow`, reads `INDEXNOW_KEY` from `.env`) — the key file only works once the site is deployed with the same `INDEXNOW_KEY` |
| Core Web Vitals | `components/analytics/WebVitals.tsx` → GA4 event `web_vitals` (only when the Google tag is on) |
| llms.txt, security.txt, humans.txt, opensearch.xml | route handlers in `src/app/` — see doc 28; static copies in `seo-static/` (`npm run seo:export`) |
| Open Graph image | `src/app/opengraph-image.tsx` (generated, includes the site name) |
| App icon | `src/app/icon.tsx` (generated from the name's first letter) |
| Manifest | `src/app/manifest.ts` |
| Structured data (new) | `FAQPage` on `/for/*`, `SoftwareApplication`-style tool pages |
| Structured data | `Organization` + `WebSite` (+ `alternateName` टाइपिंग यात्रा, `SearchAction`) in the root layout; home: `WebApplication` + `FAQPage`; exam pages: `WebPage` (+ `dateModified`, optional `citation`) + `WebApplication` + `BreadcrumbList`; guides: `Article` + breadcrumb; tools: `WebApplication` + breadcrumb. Builders in `components/seo/schema.ts`, output via `components/seo/JsonLd.tsx` (escaped). `Quiz`/`HowTo` are deprecated — a test forbids them |
| Exam page trust blocks | "Quick answer" box (speed, backspace, mistake rule), "Preset last reviewed" date, optional official-notice link (`exam.sourceUrl`), link to `/methodology` |
| New pages | `/guides` (hub), `/guides/typing-speed-required-for-government-jobs` (generated from `EXAMS`), `/guides/full-and-half-mistakes-typing-test`, `/methodology`, `/tools/net-speed-calculator`, `/tools/kdph-wpm-converter`, `/tools/exam-speed-finder` |
| Language | `lang="en-IN"`; Hindi content inline |
| Old URLs | `/contac-us` → `/contact-us`, `/languages` → `/guides/hindi-typing` — both **308 in `next.config.ts` `redirects()`**. **Nothing inside the site may link to them** (`tests/seo.test.ts` enforces it); redirected URLs show up in Search Console as "Page with redirect" |
| Canonicals | Every indexable page sets its own `alternates.canonical`. The root layout sets none (a page that forgot would inherit `/`); the home page sets `/` + the OpenSearch link |
| Private pages | `robots: noindex` on auth, profile, analytics, subscription, admin |

Renaming the site updates every title, OG image, icon and JSON-LD automatically.

## Search Console: "Page with redirect"
Normal and expected for old URLs that still redirect (they're *meant* not to be indexed). It only needs fixing when the **target** is missing from the index or when your own pages/sitemap link to the redirecting URL. Check: Search Console → Indexing → Pages → "Page with redirect" → click the row to list the URLs → make sure none appear in `sitemap.ts` or in internal links; then press **Validate fix**. Also keep the www/http variants redirecting to the one canonical host (Caddy / Vercel domain settings).

## Content ideas that will rank
Exam-specific guides ("RRB NTPC typing test rules explained"), Hindi typing tutorials, "typing speed required for government jobs" (a table page generated from `EXAMS`), monthly exam-calendar pages.
