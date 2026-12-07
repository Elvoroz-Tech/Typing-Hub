# 36 · Visitor analytics (our own, v2.10.0 — counter rebuilt in v2.11.0)

**Admin → Visitors** (`#visitors`) shows who uses the site, counted by the site itself — separate from Cloudflare Web
Analytics and Google (both untouched). Real people only: bots are recognised and shown apart.

## What admins see
| Tab | Shows |
|---|---|
| Overview | Unique visitors, **new** (first visit ever) and **returning** visitors, visits and repeat visits, page views, pages per visit, average visit length, bounce rate, signed-in members vs guests, new sign-ups, members in total — each with the change vs the previous period. Charts: unique visitors per day (new / returning stacked), page views per day, **how often people come** (1, 2, 3–5, 6–10, 11+ visits), busiest hours (India time) and days, top pages, sources |
| All visitors | Every browser that visited: member name/email when signed in, new/returning, visits, pages, time on site, city/country, device/browser/OS, where it first came from, first / last seen and last page. Chips: All · New (1 visit) · Returning (2+) · Members. Filters: signed in, device, source, country, min visits, first/last-seen dates; search by member name/email, page, city, browser. Click → **journey**: profile + every visit with each page, time and time spent; "Open member" opens the member panel |
| Pages | Views, unique visitors, average time per page; entry and exit pages |
| Sources | Direct, Search, Social, **AI assistants** (ChatGPT, Perplexity, Gemini, Claude, Copilot …), Other sites, Campaign (utm_source); referring websites; UTM campaigns |
| Places & devices | Countries, cities, devices, browsers, operating systems, languages, screen sizes |
| Live now | Visitors active in the last 5 minutes and the page they are on (refreshes every 15 s) |
| Bots (excluded) | Bot page loads kept out of the numbers, by bot (Google, Bing, OpenAI, Anthropic, Perplexity, SEO tools, link previews, monitors, scripts, headless browsers …) |
| Settings | Count visitors on/off, don't count admins (default on), pages never counted |
| Overview → **Counting check** (v2.11.0) | Every page load that reached the counter in the period and what happened to it: counted (real visitors) · bots · admin browsers · ignored pages · counting off · too many from one network · rejected (bad data / other website) · server errors; plus page views that ended before the app started. And how to compare with Cloudflare |

Range: today / 7 / 30 / 90 / 365 days or any dates; days are India days (`Asia/Kolkata`).

## How it counts
* **v2.11.0 — inline counter** `src/lib/client/visitScript.ts`: a tiny plain-ES5 script in the `<head>` of every page
  (root layout). It counts the page **while the HTML loads** — before the app's JavaScript has downloaded — so visitors
  on slow phones who leave early, and browsers that can't run the app at all, are counted too. (Before v2.11.0 the counter
  was a React component that ran only after the whole app had started, plus 0.3 s; those visitors were never counted.) It keeps a random **visitor id** in localStorage (`th.v.id`) and a
  **visit id** (`th.v.s`) that renews after 30 minutes without activity (shared by tabs), sends `view` (page, title,
  referrer and UTM of the visit's first page, screen, language, time zone, `navigator.webdriver`) and, on leaving a
  page, `leave` with the visible time on it and whether the app had started (`a`, sendBeacon). Works without
  localStorage (ids for that page only), without `fetch` (XHR) and after back/forward cache restores. Never on `/admin`.
* `src/components/analytics/VisitTracker.tsx` now only reports client-side page changes (`window.__thv.view(path)`),
  marks that the app started, and loads the script itself if a cached old page lacks it.
* Two tabs creating the same new visitor at the same moment no longer lose the view (duplicate key → retried once).
* `POST /api/presence` (120/min per IP, never errors to the page; origin and data checked inside so rejected beacons
  are counted in the Counting check, `VisitCheck`) → `src/lib/server/visitors.ts`: bot check
  (`detectBot`, `src/lib/shared/visitors.ts`) → `BotHit`; admin browsers skipped; otherwise upsert `Visitor`, upsert
  `VisitSession`, insert `PageView`. Member link from the access cookie (no DB lookup). Country from `CF-IPCountry`, city
  from `CF-IPCity` (Cloudflare → Rules → Managed Transforms → "Add visitor location headers").
* Unique = different browsers. Clearing site data / private windows = new visitor; phone + laptop = two visitors.
* Bots that don't run JavaScript never reach the counter (Cloudflare's JavaScript beacon doesn't see them either); ones that do are caught by user agent.
* **Privacy:** no cookies, no IP address stored, nothing sent to third parties. Kept 400 days (bot counts 180) via TTL.
  The public privacy page should say the site counts visits itself (owner's wording).
* Address `/api/presence` and admin `/api/admin/audience/*`, file `pages/audience.tsx`: no "track"/"analytics" words, so
  privacy blocklists don't drop real visitors or break the admin.

## Why Cloudflare Web Analytics shows more (v2.11.0)
The two are counted differently; the Counting check card shows the numbers for each reason:
* Cloudflare's main numbers are **page views and visits**, not unique people. Compare Cloudflare **Page views** with
  "page loads reached the counter", and **Visits** with Visits here — never with Unique visitors.
* Cloudflare counts **your own admin browsing** and bots that run JavaScript; here they are kept out.
* Before v2.11.0 our counter only started after the whole app had loaded (see above), so quick leavers on slow phones
  were missed; it now starts with the page.
* Cloudflare uses UTC days, this page India days.
* Ad blockers / Brave block Cloudflare's script more often than this counter (so Cloudflare can also be lower).

## Data (`src/models`)
`Visitor` (one per browser: first/last seen, visits, pages, time, member, place, device, first source/landing),
`VisitSession` (one per visit: start/end, pages, entry/exit, new?, source, UTM, place, device), `PageView` (page, time,
time spent), `BotHit` (day × bot × page), `VisitSettings` (key `main`), `VisitCheck` (v2.11.0: day × outcome counts,
180 days).

## API (all admin, **A**)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/admin/audience/report` | `?days=1..365` or `?from&to` — KPIs + previous period, per day, pages, entries/exits, sources, referrers, campaigns, places, devices, hours, weekdays, frequency, bots, `checks` (Counting check, v2.11.0) |
| GET | `/api/admin/audience/visitors` | List (filters above; sort lastSeen / firstSeen / visits / pageviews / totalTimeMs) + counts |
| GET | `/api/admin/audience/visitors/[vid]` | Profile + last 50 visits with pages |
| GET | `/api/admin/audience/live` | Active in the last 5 minutes |
| GET / PUT | `/api/admin/audience/settings` | `visitSettingsSchema` (audited) |
