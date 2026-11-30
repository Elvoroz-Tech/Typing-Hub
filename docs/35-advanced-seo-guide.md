# 35 · Advanced SEO guide — Typing Yatra

> Written November 2026 for **typingyatra.online**. Doc 13 lists *what is implemented*; this guide is the **playbook**: what to fix, what to build, how to measure, in priority order. Every recommendation names the file to change where one exists.


> ### Implementation status (v2.6.0, 30 Nov 2026)
> | # | Item | Status |
> |---|---|---|
> | 1 | Replace `Quiz` markup (2.1) | ✅ done — `WebPage` + `WebApplication` + breadcrumb |
> | 2 | Real sitemap `lastmod` (2.2) | ✅ done — `src/data/contentDates.ts` |
> | 3 | hreflang (2.3) | ✅ fake `hi-IN` alternates removed · ⏳ real `/hi/` pages = **next phase** (needs reviewed native Hindi copy; machine-spun pages would breach the scaled-content policy) |
> | 4 | `/verify/` crawlable + noindex (2.4) | ✅ done (+ `X-Robots-Tag`) |
> | 5 | Canonicals / UTMs (2.5) | ✅ root-layout canonical removed; test requires a canonical on every indexable page |
> | 6 | GSC + Bing + IndexNow | ✅ IndexNow route + script · 👤 you: add the domain property, submit sitemap, set `INDEXNOW_KEY` |
> | 7 | "Last reviewed" + source on exam pages (5.4) | ✅ date + optional `sourceUrl` rendered · 👤 add `sourceUrl`/`verifiedAt` per exam as you re-check notices |
> | 9 | Calculators (10.3) | ✅ net speed, KDPH ⇄ WPM, "which exams can I pass" |
> | 11 | CWV to GA4 | ✅ `WebVitals.tsx` |
> | 12 | Guides hub + rule guides (4.1, 15) | ✅ hub + 2 guides + methodology (more guides: DEST, CPCT, court, exam-day) |
> | 8, 10 | Exam × language pages; data study | ⏳ later (need `/hi/` and real aggregated data) |
> | — | AI crawler policy (9.3) | ✅ `robots.ts` (+ `ROBOTS_BLOCK_AI_TRAINING`) |
> | — | "Page with redirect" in Search Console | ✅ fixed — see doc 13 |

**Contents**
0. Priorities at a glance
1. How search works for us in 2026 (classic + AI Overviews / AI Mode + other AI engines)
2. Audit of the current setup — 6 issues to fix first
3. Keyword & intent architecture
4. Site architecture, URLs & internal linking
5. On-page templates (titles, descriptions, headings, page blocks)
6. Hindi & multilingual SEO (the biggest untapped opportunity)
7. Technical SEO (rendering, Core Web Vitals, crawling, indexing, canonicals)
8. Structured data in 2026 — what still works
9. AI search: Google AI features, ChatGPT/Copilot/Perplexity
10. Content strategy & calendar
11. Links & digital PR (ethical)
12. Video, Images & Discover
13. Measurement & reporting
14. QA, monitoring & release checklist
15. 90-day roadmap
16. What we never do (spam policies)
Appendix: code snippets · sources

---

## 0 · Priorities at a glance

| # | Action | Impact | Effort | Section |
|---|---|---|---|---|
| 1 | Replace deprecated `Quiz` markup on exam pages | Medium | XS | 2.1, 8 |
| 2 | Real `lastModified` dates in the sitemap (not "now") | Medium | S | 2.2 |
| 3 | Fix hreflang (same URL for en/hi is meaningless) → build `/hi/` pages | **Very high** | L | 2.3, 6 |
| 4 | Let Google crawl `/verify/*` so it can see `noindex` | Low (hygiene) | XS | 2.4 |
| 5 | Strip tracking params in canonicals; never link internally with UTMs | Medium | XS | 2.5 |
| 6 | Search Console (domain property) + Bing Webmaster Tools + IndexNow | High | S | 13, 9.3 |
| 7 | "Last verified" date + official-notice source on every exam page | High (trust) | S | 5.4 |
| 8 | Exam × language landing pages (where rules genuinely differ) | **Very high** | M | 3.3 |
| 9 | Free calculators as link magnets (net speed, KDPH, required WPM) | High | M | 10.3 |
| 10 | Quarterly data study from anonymised results ("most mistyped words") | High (links + AI citations) | M | 10.4 |
| 11 | Core Web Vitals field data to GA4; keep INP < 200 ms while typing | Medium | S | 7.2 |
| 12 | Exam-season content calendar tied to SSC/HC/state notifications | High | ongoing | 10.2 |

---

## 1 · How search works for us in 2026

**Classic results still decide most traffic.** Our users search with intent-heavy, specific queries: *"ssc chsl typing test practice"*, *"hindi typing test remington gail"*, *"35 wpm typing test 10 minute"*. These are perfect for dedicated pages.

**AI Overviews and AI Mode.** Google's official position (Search Central guide, May 2026): generative-AI search is **still SEO** — no separate "AEO/GEO" framework, no special schema, no `llms.txt`, no content chunking needed. What it asks for:
- pages that are **indexed and eligible to show with a snippet** (so never `nosnippet` on pages we want cited);
- **unique, non-commodity content** — first-hand experience, original data, a point of view;
- clear headings, crawlable content, good page experience, relevant images/video;
- the site **included in generative AI features** via the Search Console setting, and measured in the **Generative AI performance report**.

**What this means for Typing Yatra:** our moat is *information nobody else has*:
1. exact, sourced exam rules (with "last verified" dates),
2. anonymised, aggregated practice data (which words/keys/punctuation cost marks),
3. first-hand explanations of how scoring works (we implemented 50 scorers).
Generic "10 tips to type faster" content is commodity — AI answers it without citing anyone. Specific, verifiable facts get cited.

**Other AI engines.** ChatGPT Search and Microsoft Copilot lean on the **Bing** index; Perplexity runs its own crawler. So Bing Webmaster Tools + IndexNow and a sensible AI-crawler policy in `robots.ts` matter (section 9.3).

---

## 2 · Audit — fix these first

### 2.1 Exam pages use deprecated `Quiz` (practice problem) markup
`src/app/(site)/exams/[slug]/page.tsx` (≈ line 149) emits `"@type": "Quiz"`. Google deprecated **practice problem** structured data in January 2026 and removed its documentation; it no longer produces any search feature.
**Fix:** replace it with a truthful description of the page (see Appendix A1): `WebPage` + `about` the exam, `BreadcrumbList`, and a `WebApplication` (the free practice tool) with `isAccessibleForFree`. Keep it small and accurate — markup that describes the page is still useful to understand it, even without a rich result.

### 2.2 Sitemap claims every page changed "now"
`src/app/sitemap.ts` sets `lastModified: now` for every URL on every build. Google uses `lastmod` only when it is consistently accurate — a sitemap where *everything* changes daily teaches it to ignore the field. Also, Google ignores `priority` and `changefreq` entirely.
**Fix:** derive real dates: exam pages → the exam preset's `updatedAt`/`verifiedAt` (add the field to `src/data/exams.ts`), guides → a `updated` constant in each page, static pages → a fixed date bumped when content changes. Drop `priority`/`changeFrequency` or leave them (harmless) but don't rely on them.

### 2.3 hreflang points `en-IN` and `hi-IN` to the same URL
`src/app/layout.tsx` (line 66) and `src/app/sitemap.ts` declare `hi-IN` alternates that are **the same English URL**. Hindi is switched client-side (localStorage), so Googlebot only ever sees English. The annotation is a no-op at best and confusing at worst.
**Fix now:** remove the `hi-IN` alternates until real Hindi URLs exist. **Fix properly:** build `/hi/...` pages (section 6) and then add reciprocal hreflang + `x-default`.

### 2.4 `/verify/` is disallowed in robots.txt but the pages say `noindex`
`src/app/robots.ts` blocks `/verify/`. A blocked URL can't be crawled, so Google never sees its `noindex`; if someone links to a certificate, the bare URL can still be indexed ("No information is available for this page"), showing a person's certificate number in results.
**Fix:** remove `/verify/` from `disallow`, keep `robots: { index: false }` on `src/app/(site)/verify/[code]/page.tsx` (already set). Keep `/verify` (the form page) indexable — "verify typing certificate" is a real query for HR teams.

### 2.5 Tracking parameters
The marketing playbook uses `?utm_*` links. Next.js canonicals are path-only (good — `alternates.canonical` on each page). Make sure:
- every indexable page sets `alternates.canonical` (home, exams, games, guides, tools — audit with the script in 14.2);
- **internal links never carry UTMs** (they reset GA attribution and create duplicate URLs);
- Search Console → no "Duplicate, Google chose different canonical" spikes after campaigns.

### 2.6 FAQ markup won't produce rich results
`FAQPage` (home, `/for/*`) is fine to keep as a description, but FAQ rich results are now limited to authoritative government and health sites. Don't expect expandable FAQs in our snippets. Put FAQs on the page **as visible content** (they help users and AI answers either way).

---

## 3 · Keyword & intent architecture

### 3.1 Query families (what our users type)
| Family | Example queries | Intent | Page type |
|---|---|---|---|
| Exam + typing | ssc chsl typing test, cgl dest typing, delhi high court jja typing test, mp cpct typing | Practise *this exam* | Exam page `/exams/<slug>` |
| Exam rules | ssc typing test rules, half mistake ssc, dest 2000 key depression, cpct typing marks | Understand rules | Exam page section + guide |
| Speed targets | 35 wpm typing test, 30 wpm hindi typing test, 8000 kdph | Test against a number | Speed pages `/exams/35-wpm-typing-test` |
| Hindi layouts | remington gail typing test, inscript hindi typing, kruti dev typing test, mangal font typing | Hindi practice | Hindi tools + `/hi/` pages |
| Learn | how to type fast, touch typing for beginners, finger position keyboard | Learn | Guides, drills |
| Fun | typing games, typing games for kids | Play | `/games`, each game |
| Proof | typing certificate free, typing speed certificate | Get proof | `/verify` + certificate explainer |
| Tools | keyboard tester, 10 key test, typing speed calculator | Use a tool | `/keyboard-check`, `/10-key-test`, calculators |
| Professions | medical transcription typing test, legal typing test, data entry typing test | Job-specific | `/for/<profession>` |

### 3.2 Keyword research workflow
1. **Seed** from the exam catalogue (`src/data/exams.ts` → name, short name, Hindi name, aliases already used by search).
2. **Expand** with Google autocomplete (English + Hindi + Hinglish: *"ssc typing test kaise kare"*), "People also ask", YouTube autocomplete, our own **site-search logs** (the `search` GA event), and Search Console queries once data arrives.
3. **Classify** each query: family, intent, language, exam, best page. One primary page per intent — never two pages competing for the same query (cannibalisation).
4. **Prioritise** by: business value (exam pages ≫ generic) × winnability (are results forums/YouTube/thin sites? good) × seasonality (notification months).
5. Keep the map in a sheet: `query | volume band | intent | target URL | current position | action`.

### 3.3 Programmatic pages — done right
We already generate one page per exam. Good programmatic SEO = **each page has unique, useful facts**; bad = template + swapped names (Google's *scaled content abuse* policy).
Create a new URL only when the content **genuinely differs**:
- **Exam × language** (`/exams/ssc-chsl-typing-test/hindi`) — only where rules differ (Hindi speed, layout, font). Unique blocks: Hindi speed, allowed layout, Hindi passage sample, Hindi-specific mistakes.
- **Speed pages** (`35 wpm`, `30 wpm hindi`, `8000 kdph`) — list which exams need that speed (table generated from `EXAMS`), a test preset at that speed, how long to reach it from a given level.
- **State hubs** (`/exams/state/uttar-pradesh`) — all UP exams with typing tests, Hindi requirements, links.
- **Do not** create city pages ("typing test in Lucknow"), year-stamped duplicates, or pages for exams we can't source.

---

## 4 · Site architecture, URLs & internal linking

### 4.1 Hub-and-spoke
```
/                          (brand + core intents)
├── /exams                 HUB: all exams, filters, "typing speed required for government jobs" table
│   ├── /exams/<exam>      SPOKE: one per exam (rules, practice, FAQ, related)
│   ├── /exams/state/<s>   HUB: per state (new)
│   └── /exams/<speed>     SPOKE: speed targets
├── /guides                HUB (new): rules, Hindi, technique, exam-day
│   └── /guides/<topic>
├── /games  → /games/<game>
├── /tools  → keyboard-check, 10-key, text-expander, calculators (new)
├── /for/<profession>
└── /hi/...                Hindi mirror of the above (section 6)
```
Rules: every indexable page ≤ **3 clicks** from home; every spoke links **up** (breadcrumb), **sideways** (3–6 related spokes) and to **one action** (start test).

### 4.2 Internal link rules
- Descriptive anchors ("Delhi High Court JJA typing test"), not "click here".
- Related exams: same body (SSC ↔ SSC), same state, same speed, same language — already partly in exam pages; make it data-driven.
- Guides link to the exact exam pages they mention, and exam pages link back to the guide that explains their rule ("How half mistakes are counted").
- Footer: hubs only (keep it short; sitewide footers dilute nothing but add little).
- Run an **orphan check** monthly: every sitemap URL must have ≥ 2 internal links (script idea in 14.2).

### 4.3 URL conventions
lower-case, hyphens, English transliteration (`/exams/up-police-asi-clerk-typing-test`), no dates, no IDs, no trailing slash (current behaviour — keep it consistent), permanent (301) redirects when anything moves — add them to `next.config.ts` `redirects()`.

---

## 5 · On-page templates

### 5.1 Titles (≤ ~60 chars visible; front-load the query)
| Page | Formula | Example |
|---|---|---|
| Exam | `<Exam> Typing Test — Free Practice (<speed> · <duration>)` | SSC CHSL Typing Test — Free Practice (35 WPM · 10 min) |
| Speed | `<N> WPM Typing Test — Which Exams Need It + Free Test` | 35 WPM Typing Test — Which Exams Need It + Free Test |
| Hindi | `<Exam> Hindi Typing Test — Remington GAIL Practice` | UPSSSC Hindi Typing Test — Remington GAIL Practice |
| Guide | `<Question answered> (<year if rules-based>)` | How SSC Counts Full and Half Mistakes in the Typing Test |
| Game | `<Game> — Free Typing Game (Exam Speed Mode)` | |
The `%s | Typing Yatra` template in `src/app/layout.tsx` appends the brand — keep page titles short enough that it still fits.

### 5.2 Meta descriptions
Not a ranking factor, but they win clicks and Google often uses them. Formula: **rule fact + what you get + free**. *"Practise the SSC CHSL typing test with the real rules: 35 WPM English / 30 WPM Hindi in 10 minutes, full and half mistakes, examiner-style result. Free, no sign-up."*

### 5.3 Headings
One `H1` = the page's main query in natural words. `H2`s answer the sub-questions people actually ask (speed, duration, backspace, mistakes, Hindi, how to practise, FAQ). Avoid keyword-stuffed headings.

### 5.4 Exam page content blocks (in this order)
1. **Answer box** (first 2–3 lines): speed, duration, language(s), backspace, mistake rule, qualifying nature. This is what snippets and AI answers quote.
2. **Start test** (above the fold on desktop; first screen on mobile after the answer box).
3. **Rules table** with a **source** (notice name, year, link) and **"Last verified: <date>"** — the single biggest trust signal we can add. Store `source`, `sourceUrl`, `verifiedAt` per exam in `src/data/exams.ts` and render them.
4. **How you're marked** — worked example: gross → mistakes → net (our unique explanation).
5. **Common mistakes in this exam** — from aggregated data once available (unique content).
6. **Practice plan** — 2–4 weeks, linking drills/daily/games.
7. **FAQ** (visible), **related exams**, **breadcrumb**.
Word count is not a goal; *answering the query completely* is.

### 5.5 E-E-A-T signals that fit us
- An **About / methodology page**: how presets are researched, how scoring is implemented, how often rules are verified, who maintains them, how to report an error.
- **Named reviewers** for guides (a team member who passed a typing test or teaches it) with a short bio — only real people.
- **Corrections log**: "Updated 12 Dec 2026: Delhi HC JJA error limit changed per notice X" — on the page and in the changelog.
- Clear "not official, confirm your notice" disclaimer (already present — keep it).

---

## 6 · Hindi & multilingual SEO

Hindi typing queries are a large share of our market, and today **Google cannot see any Hindi page**: the Hindi UI is a client-side switch on English URLs.

### 6.1 Target structure
- **Subdirectory** `/hi/...` (not a subdomain, not a parameter): `/hi`, `/hi/exams`, `/hi/exams/<slug>`, `/hi/guides/hindi-typing`, `/hi/games`…
- Same slugs as English (transliterated) — easier hreflang mapping and sharing; Devanagari H1/title/description on the page.
- Server-rendered Hindi text (the i18n strings already exist — render them with a `lang` route segment instead of localStorage).
- `<html lang="hi-IN">` on Hindi pages.

### 6.2 hreflang (reciprocal, absolute, with x-default)
Every English page lists itself, its Hindi version and `x-default`; every Hindi page does the same. In Next.js metadata:
```ts
alternates: {
  canonical: `/exams/${slug}`,
  languages: { "en-IN": `/exams/${slug}`, "hi-IN": `/hi/exams/${slug}`, "x-default": `/exams/${slug}` },
}
```
The Hindi page's canonical is **itself** (`/hi/exams/<slug>`), never the English URL. Mirror the same pairs in `sitemap.ts`. Only add a Hindi alternate when the Hindi page really exists.

### 6.3 Hindi keyword realities
- Users mix scripts: *"hindi typing test"*, *"हिंदी टाइपिंग टेस्ट"*, *"hindi typing kaise sikhe"*. Hindi pages should naturally include the Devanagari and the common English/Hinglish terms (Remington GAIL, Inscript, Mangal, Kruti Dev, CPCT).
- Write Hindi copy natively (not machine-translated as-is): explain rules the way aspirants talk.
- Hindi-specific content that ranks: "Remington GAIL vs Inscript", "Kruti Dev se Unicode", "हिंदी टाइपिंग में आधी गलती", state exam pages (UP, Bihar, MP, Rajasthan, Haryana).
- Regional languages next (Marathi, Punjabi, Gujarati, Bengali tests exist) — same pattern `/mr/`, `/pa/`… only when there's real localized content.

### 6.4 Language switch UX + SEO
Keep the UI switch, but make it **navigate** to the alternate URL (`/exams/x` ⇄ `/hi/exams/x`) and remember the choice. Never auto-redirect by IP/Accept-Language (Googlebot crawls from the US with English headers and would never see Hindi pages); a dismissible suggestion banner is fine (we already have one).

---

## 7 · Technical SEO

### 7.1 Rendering
- Exam pages, guides, hubs: **static (SSG)** with all text in the HTML — already true. The typing widget is interactive; the *content around it* must not depend on JS.
- Check with Search Console URL Inspection → "View crawled page" → HTML contains the answer box, rules table, FAQ.
- Client-only dashboards (results, analytics) are behind actions/sign-in — correctly not indexed.

### 7.2 Core Web Vitals (field data, 75th percentile, mobile)
| Metric | Good | Our risk | How we keep it good |
|---|---|---|---|
| LCP | ≤ 2.5 s | hero text/fonts on exam pages | static HTML, `next/font` with `display: swap`, no hero images, preconnect only what's used |
| INP | ≤ 200 ms | **typing input** (every keypress re-renders), big menus | keep per-keystroke work tiny (no layout thrash, memoised stage), defer charts (`dynamic()` — done), avoid long tasks on input |
| CLS | ≤ 0.1 | ads, charts, cookie-less GA, intro animation | fixed heights for chart skeletons (done), reserve ad slots, no late-inserted banners above content |
Measure **field** data: add `web-vitals` reporting to GA4 (Appendix A4) and watch Search Console → Core Web Vitals. Lab tools (Lighthouse) are for debugging only.

### 7.3 Crawling & indexing
- `robots.ts`: keep `/api/`, `/admin`, `/user/`, `/read`, `/offline` disallowed; **allow** `/verify/` (2.4).
- Sitemap: split into a **sitemap index** when it grows (`/sitemap/exams.xml`, `/sitemap/guides.xml`, `/sitemap/hi.xml`) so Search Console shows indexing per section. Only canonical, indexable, 200-status URLs. Real `lastmod` (2.2).
- Status codes: unknown exam slug → **404** via `notFound()` (not a soft 200); removed exam → **410** or 301 to the closest successor.
- Redirect chains: none longer than one hop. Old domain → new domain 301s stay **forever** (doc 28).
- Faceted URLs (`/exams?state=up&lang=hi`): either canonical to `/exams` or give the best filters their own static URLs (state hubs). Don't let parameter combinations get indexed.
- Log files (Docker/Caddy, or Vercel logs): monthly check of Googlebot hits by section, 404s, 5xx, crawl spikes. Verify Googlebot by reverse DNS before trusting the user-agent.

### 7.4 Canonicals & duplicates
Self-referencing canonical on every indexable page; parameters stripped; Hindi pages canonical to themselves; printable/replay/share views `noindex`. Content duplicated across exam pages (e.g., the same "how to practise" text) should be short and paired with unique blocks — duplicates aren't penalised, but they make pages look templated.

### 7.5 Security & hygiene
HTTPS only + HSTS (set), no mixed content, `security.txt` (exists), fast 5xx recovery (health check + alert), no `noindex` accidentally shipped (add a test, 14.2).

---

## 8 · Structured data in 2026

Google keeps supporting structured data broadly while retiring lesser-used features (June 2025: Course Info, Claim Review, Estimated Salary, Learning Video, Special Announcement, Vehicle Listing, Book Actions announced; November 2025: practice problems and more). Use markup that is **true, visible on the page and still useful**:

| Type | Use on | Why |
|---|---|---|
| `Organization` (+ `logo`, `sameAs` social profiles, `parentOrganization` ELVOROZ) | home | brand knowledge, logo |
| `WebSite` (`name`, `alternateName` "टाइपिंग यात्रा") | home | site name in results |
| `BreadcrumbList` | every spoke | breadcrumb trail in results |
| `WebApplication` / `SoftwareApplication` (`applicationCategory: EducationalApplication`, `offers.price: 0`, `isAccessibleForFree`) | home, tools, exam pages | describes the free tool; **only add `aggregateRating` from real, on-site reviews** |
| `Article` (`author`, `datePublished`, `dateModified`) | guides, data studies | dates + authorship |
| `VideoObject` | pages with our own videos | video results |
| `Dataset` | data studies | only for Google **Dataset Search**, not web results |
| `FAQPage` | keep as description | no rich result for us (2.6) |
| ~~`Quiz` / practice problem~~ | — | **deprecated** — remove (2.1) |
| ~~`HowTo`~~ | — | deprecated |
Validate with the Rich Results Test + Schema Markup Validator; add a unit test that every JSON-LD block parses and contains no undefined values (14.2).

---

## 9 · AI search

### 9.1 Google AI Overviews / AI Mode
Follow section 1. Concretely for us:
- Answer box on every exam page (5.4) — specific numbers + source + date.
- Original data pages (10.4) — the type of content AI answers cite.
- Don't create pages just to chase AI "fan-out" sub-queries — that's scaled content abuse.
- Search Console: keep the site **included** in generative AI features; watch the Generative AI performance report alongside normal Search performance.

### 9.2 `llms.txt`
Google Search ignores it; other tools may read it. Keep `/llms.txt` (doc 28) accurate and short — it costs nothing — but don't spend effort optimising it.

### 9.3 Bing, ChatGPT, Copilot, Perplexity
- **Bing Webmaster Tools**: verify (`NEXT_PUBLIC_BING_SITE_VERIFICATION` exists), submit the sitemap, import from Search Console.
- **IndexNow**: ping on publish/update so Bing (and engines that share IndexNow) recrawl within minutes. Add a key file route and a small `scripts/indexnow.mjs` that posts changed URLs after deploy (Appendix A3).
- **AI crawler policy** in `robots.ts` — decide deliberately:
  - *Search/answer bots* (cite and link to us): `OAI-SearchBot`, `PerplexityBot`, `Bingbot` → **allow**.
  - *Training-only bots*: `GPTBot`, `CCBot`, `Google-Extended` (Gemini training/grounding outside Search) → business choice; allowing helps brand awareness in assistants, blocking protects content. Blocking `Google-Extended` does **not** affect Google Search ranking.
- Brand consistency everywhere (same name, description, logo, ELVOROZ relationship) — assistants assemble answers from many sources.

---

## 10 · Content strategy

### 10.1 Pillars
1. **Exam rules, explained & sourced** (highest intent).
2. **Hindi typing** (largest underserved audience).
3. **Technique & practice plans** (top-of-funnel; only with a unique angle — our data, our scorer).
4. **Proof & careers** (certificates, typing in job applications, professions).

### 10.2 Calendar driven by exam seasons
Typing tests follow notifications and result dates (SSC CHSL/CGL skill tests, High Court recruitments, state boards). For each major exam:
- **T-60 days** (notification): update the preset, "What's new in <exam> <year>" section, verify date.
- **T-30**: 30-day plan post, daily challenge themed to that exam, social push (marketing playbook).
- **T-7**: last-week checklist; exam-day guide (centre setup, keyboard, nerves).
- **After**: "What candidates reported" (from comments/forums, attributed), update FAQ.
Keep one evergreen URL per exam and **update it** — don't publish yearly duplicates.

### 10.3 Link-magnet tools (cheap to build, earn links and AI citations)
- **Net speed calculator** (gross words, full/half mistakes, minutes → net WPM per exam rule).
- **KDPH ⇄ WPM converter** (DEST 8,000 KDPH etc.).
- **"Which exams can I pass at my speed?"** — input WPM/language → list of exams.
- **Required speed table** for all government jobs (generated from `EXAMS`, sortable, with sources).
Each tool: its own URL, short explainer, `WebApplication` markup, embed/share snippet.

### 10.4 Original research (quarterly)
From anonymised, aggregated results (no personal data; minimum group sizes): most mistyped words in exam passages, punctuation vs spelling share, speed drop after minute 6, Hindi conjuncts that slow people down, average improvement after 14 daily challenges. Publish as `/guides/research/<topic>` with charts (our viz kit), methodology, downloadable CSV; pitch to education journalists (11.2).

### 10.5 Writing standards
Answer first, then explain. Short paragraphs, real examples, tables for rules. Every claim about an exam links to its source. Update `dateModified` only when content meaningfully changes.

---

## 11 · Links & digital PR (ethical)

### 11.1 Earnable links
- **Coaching institutes & typing institutes**: free institute mode / class leaderboards → "practice online" link on their sites.
- **Education & job-alert blogs**: when they publish typing-test notices, offer our free practice page for that exact exam as a resource.
- **YouTube creators** (exam prep, Hindi typing): free tools + data for their videos; link in description.
- **Accessibility directories & communities**: our accessibility settings are genuinely rare in this niche.
- **Developer showcases** (build story): one-time links from dev communities and articles.

### 11.2 Digital PR
Quarterly data story (10.4) → pitch Hindi and English education desks (exam-season angle), with charts and a quotable finding. Offer a spokesperson.

### 11.3 Never
Buying links, PBNs, link exchanges at scale, paid guest posts without `rel="sponsored"`, comment/forum link spam, expired-domain redirects, fake reviews. One manual action costs more than a year of links.

---

## 12 · Video, Images & Discover
- **YouTube**: 60-second "rule explained" shorts per exam, full walkthroughs; title = the query, description links to the exam page; chapters; Hindi versions. Embed the video on the matching page with `VideoObject`.
- **Images**: descriptive file names and `alt` (e.g., keyboard layout diagrams for Remington GAIL/Inscript — high image-search demand), modern formats, explicit width/height.
- **Discover**: large (≥ 1200 px wide) image in OG/meta (`max-image-preview:large` — Next default allows it), timely exam-season content, no clickbait.

---

## 13 · Measurement & reporting

### 13.1 Setup (one time)
1. Search Console **Domain property** (`typingyatra.online`, DNS TXT) — covers http/https/www/subdomains.
2. Submit `/sitemap.xml`; later the sectioned sitemaps.
3. Link Search Console ↔ GA4 (doc 33 — `NEXT_PUBLIC_GOOGLE_TAG_ID`).
4. Bing Webmaster Tools + IndexNow.
5. Optional: Search Console **bulk data export to BigQuery** for unlimited query history; Looker Studio dashboard.

### 13.2 Weekly dashboard
| Metric | Source | Cut by |
|---|---|---|
| Clicks, impressions, CTR, position | GSC Performance | page group (exams, hi, guides, games, tools), country, device |
| Branded vs non-branded | GSC regex `typing ?yatra|टाइपिंग यात्रा` | — |
| Generative AI performance | GSC AI report | page group |
| Indexed vs submitted | GSC Pages / sitemap report | section sitemap |
| Organic → test started → finished → sign-up → certificate | GA4 (`test_complete`, sign-up, certificate events) | landing page |
| Core Web Vitals (field) | GSC CWV + GA4 web-vitals events | template |
Useful GSC regex for question queries: `^(how|what|which|kya|kaise|kitna|why)\b`.

### 13.3 Diagnosing drops
1. Sitewide or one section? (page-group filter) 2. Indexing (Pages report) vs ranking vs CTR vs seasonality (compare year-over-year exam months)? 3. Did we deploy something (changelog)? 4. Google update dates? 5. Competitor/AI Overview now answering the query (check the SERP)? Fix root causes; don't rewrite pages blindly.

---

## 14 · QA, monitoring & release checklist

### 14.1 Before every release
- [ ] New pages: unique title/description/H1, canonical, breadcrumb, in sitemap, ≥ 2 internal links.
- [ ] No unintended `noindex`/`robots` changes (diff `robots.ts`, metadata).
- [ ] JSON-LD valid; no deprecated types.
- [ ] Moved URLs → 301 in `next.config.ts`.
- [ ] Exam rule changes: `verifiedAt` + source updated, changelog entry.
- [ ] Lighthouse on 3 templates (exam, guide, home) — no regressions; INP check while typing.

### 14.2 Automate (add to `tests/` / CI)
- **Metadata test**: build → crawl `sitemap.xml` → for each URL assert 200, `<title>` unique, canonical == URL, no `noindex`, exactly one `<h1>`.
- **JSON-LD test**: parse every `application/ld+json`, assert valid JSON, `@type` in an allow-list (no `Quiz`, `HowTo`).
- **Link test**: no internal link with `utm_`, no internal 404s, orphan report (URLs in sitemap with < 2 inbound internal links).
- **hreflang test**: every `hi-IN` alternate returns 200 and links back.
- Monitor: uptime + `/api/health`, 5xx alert, weekly GSC email alerts.

---

## 15 · 90-day roadmap

| Weeks | Do |
|---|---|
| 1–2 | Fixes 2.1–2.5; GSC domain property; Bing + IndexNow; exam `source`/`verifiedAt` fields rendered; answer boxes on all exam pages; AI crawler policy decided |
| 3–4 | `/guides` hub + 6 rule guides (full/half mistakes, DEST, CPCT, court typing, Hindi layouts, exam-day); net-speed + KDPH calculators; required-speed table page |
| 5–8 | `/hi/` launch: home, exams hub, top 15 exam pages, Hindi typing guide, games hub — with hreflang; state hubs (UP, Bihar, MP, Rajasthan, Delhi) |
| 9–10 | First data study + PR push; YouTube shorts for top 10 exams embedded on pages |
| 11–12 | Review GSC: expand winners, merge/improve losers, exam × language pages where rules differ; institute outreach for links |

---

## 16 · What we never do
Google's spam policies apply to us like everyone: no **scaled content abuse** (mass, low-value programmatic pages or AI-spun pages), no **cloaking** (showing Googlebot different content — e.g., forcing English for bots while users get Hindi), no **sneaky redirects**, no **hidden text**, no **link schemes**, no **fake reviews/ratings markup**, no **site reputation abuse** (hosting third-party content to exploit our domain), no **expired-domain abuse**, no **doorway pages** (city pages). AI-assisted writing is fine when it's reviewed, accurate and useful — never publish unreviewed generated pages.

---

## Appendix

### A1 · Exam page JSON-LD (replace the `Quiz` block)
```ts
const ld = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${e.name} typing test — free practice`,
    url: absoluteUrl(`/exams/${e.slug}`),
    inLanguage: "en-IN",
    dateModified: e.verifiedAt,                       // add to src/data/exams.ts
    about: { "@type": "Thing", name: `${e.name} typing skill test` },
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
    citation: e.sourceUrl ? [{ "@type": "CreativeWork", name: e.source, url: e.sourceUrl }] : undefined,
  },
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${e.shortName} typing test practice`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any (web browser)",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    url: absoluteUrl(`/exams/${e.slug}`),
  },
  breadcrumbs([{ name: "Exams", path: "/exams" }, { name: e.shortName, path: `/exams/${e.slug}` }]),
];
```
Render with the existing escaped `JsonLd` component; omit `undefined` keys.

### A2 · Sitemap with real dates
```ts
// src/app/sitemap.ts
const exams = EXAMS.map((e) => ({
  url: absoluteUrl(`/exams/${e.slug}`),
  lastModified: new Date(e.verifiedAt ?? CONTENT_UPDATED.exams),
}));
// CONTENT_UPDATED: one object of ISO dates per section, bumped by hand when content changes.
```

### A3 · IndexNow after deploy
```js
// scripts/indexnow.mjs — node scripts/indexnow.mjs https://typingyatra.online/exams/ssc-chsl-typing-test ...
const key = process.env.INDEXNOW_KEY;            // also served at /<key>.txt by a route handler
const urls = process.argv.slice(2);
await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ host: "typingyatra.online", key, keyLocation: `https://typingyatra.online/${key}.txt`, urlList: urls }),
});
```

### A4 · Core Web Vitals to GA4
```ts
// in a client component mounted once (e.g. next to <GoogleTag/>)
import { onCLS, onINP, onLCP } from "web-vitals";
import { track } from "@/lib/client/analytics";
const send = (m: { name: string; value: number; id: string; rating: string }) =>
  track("web_vitals", { metric: m.name, value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value), rating: m.rating, id: m.id, page: location.pathname });
onCLS(send); onINP(send); onLCP(send);
```

### A5 · robots.ts with an explicit AI policy (example — adjust the training-bot choice)
```ts
rules: [
  { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/user/", "/read", "/offline"] },
  { userAgent: ["OAI-SearchBot", "PerplexityBot"], allow: "/" },          // answer engines that cite & link
  // { userAgent: ["GPTBot", "CCBot", "Google-Extended"], disallow: "/" }, // only if we decide to opt out of training
],
```

### Sources (checked November 2026)
- Google Search Central — *Optimizing your website for generative AI features on Google Search*: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google Search Central — *AI features and your website*: https://developers.google.com/search/docs/appearance/ai-features
- Google — *New opportunities, control and insights for website owners* (June 2026): https://blog.google/products-and-platforms/products/search/new-opportunities-control-and-insights-for-website-owners/
- Google Search Central blog — *Simplifying search results* (June 2025): https://developers.google.com/search/blog/2025/06/simplifying-search-results
- Google Search Central blog — *Update on our efforts to simplify the search results page* (Nov 2025): https://developers.google.com/search/blog/2025/11/update-on-our-efforts
- Practice problem documentation removed (Jan 2026): https://www.seroundtable.com/google-drops-practice-problems-structured-data-help-docs-40705.html
- FAQ / HowTo rich result limits: https://www.searchenginejournal.com/serp-faq-removal-new-data-challenge-schemas-ai-search-value/
