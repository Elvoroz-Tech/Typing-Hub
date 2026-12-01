# 13 · SEO

## Page strategy
Each exam has its own static page at a search-shaped URL (`/exams/ssc-chsl-typing-test`, `/exams/rrb-ntpc-typing-skill-test`, …) with a unique title ("SSC CHSL Typing Test — Free Online Practice (35 WPM English / 30 WPM Hindi · 10 min)"), description built from the real rule, an H1, a rules summary, a scoring explanation, tips and related exams (internal links). Games and guides have their own static pages too.

## Technical
| Item | Where |
|---|---|
| Titles/descriptions/canonicals | `metadata` / `generateMetadata` per page; template `%s | <SiteName>` in `src/app/layout.tsx` |
| Sitemap | `src/app/sitemap.ts` (all exams, tools, professions, games, guides; hreflang en-IN/hi-IN) |
| robots.txt | `src/app/robots.ts` (disallows `/api/`, `/admin`, `/user/`, `/read`, `/offline`, `/verify/`) |
| llms.txt, security.txt, humans.txt, opensearch.xml | route handlers in `src/app/` — see doc 28; static copies in `seo-static/` (`npm run seo:export`) |
| Open Graph image | `src/app/opengraph-image.tsx` (generated, includes the site name) |
| App icon | `src/app/icon.tsx` (generated from the name's first letter) |
| Manifest | `src/app/manifest.ts` |
| Structured data (new) | `FAQPage` on `/for/*`, `SoftwareApplication`-style tool pages |
| Structured data | `Organization` + `WebSite` with `SearchAction` (root), `FAQPage` (home), `Quiz` + `BreadcrumbList` (exam pages) — via `components/seo/JsonLd.tsx` (escaped) |
| Language | `lang="en-IN"`; Hindi content inline |
| Old URLs | `/contac-us` → `/contact-us` (301), `/languages` → `/guides/hindi-typing` (308) |
| Private pages | `robots: noindex` on auth, profile, analytics, subscription, admin |

Renaming the site updates every title, OG image, icon and JSON-LD automatically.

## Content ideas that will rank
Exam-specific guides ("RRB NTPC typing test rules explained"), Hindi typing tutorials, "typing speed required for government jobs" (a table page generated from `EXAMS`), monthly exam-calendar pages.

## Analytics
* **Cloudflare Web Analytics** — set `NEXT_PUBLIC_CF_BEACON_TOKEN` (Cloudflare → Web Analytics → site → Manage site → JS snippet → token). With the domain on DNS-only (grey cloud) Cloudflare cannot inject the beacon itself, so the site loads it (`src/components/analytics/CloudflareAnalytics.tsx`). Any new third-party analytics host must also be added to the CSP in `next.config.ts`, otherwise the browser blocks it silently.
* **Canonical host** — `NEXT_PUBLIC_SITE_URL` must be the host the site finally lands on (e.g. `https://www.example.com` if the bare domain redirects to www). Otherwise canonical tags, sitemap and robots point at URLs that redirect.
