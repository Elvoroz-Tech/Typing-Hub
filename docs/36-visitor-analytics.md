# 36 · Visitor analytics (our own, v2.10.0)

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

Range: today / 7 / 30 / 90 / 365 days or any dates; days are India days (`Asia/Kolkata`).

## How it counts
* `src/components/analytics/VisitTracker.tsx` (every public page, never `/admin`): random **visitor id** in localStorage
  (`th.v.id`) and a **visit id** (`th.v.s`) that renews after 30 minutes without activity (shared by tabs). On each page
  it sends `view` (page, title, referrer and UTM of the visit's first page, screen, language, time zone,
  `navigator.webdriver`); on leaving, `leave` with the visible time on that page (sendBeacon).
* `POST /api/presence` (120/min per IP, never errors to the page) → `src/lib/server/visitors.ts`: bot check
  (`detectBot`, `src/lib/shared/visitors.ts`) → `BotHit`; admin browsers skipped; otherwise upsert `Visitor`, upsert
  `VisitSession`, insert `PageView`. Member link from the access cookie (no DB lookup). Country from `CF-IPCountry`, city
  from `CF-IPCity` (Cloudflare → Rules → Managed Transforms → "Add visitor location headers").
* Unique = different browsers. Clearing site data / private windows = new visitor; phone + laptop = two visitors.
* Bots that don't run JavaScript never reach the counter (only Cloudflare sees them); ones that do are caught by user agent.
* **Privacy:** no cookies, no IP address stored, nothing sent to third parties. Kept 400 days (bot counts 180) via TTL.
  The public privacy page should say the site counts visits itself (owner's wording).
* Address `/api/presence` and admin `/api/admin/audience/*`, file `pages/audience.tsx`: no "track"/"analytics" words, so
  privacy blocklists don't drop real visitors or break the admin.

## Data (`src/models`)
`Visitor` (one per browser: first/last seen, visits, pages, time, member, place, device, first source/landing),
`VisitSession` (one per visit: start/end, pages, entry/exit, new?, source, UTM, place, device), `PageView` (page, time,
time spent), `BotHit` (day × bot × page), `VisitSettings` (key `main`).

## API (all admin, **A**)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/admin/audience/report` | `?days=1..365` or `?from&to` — KPIs + previous period, per day, pages, entries/exits, sources, referrers, campaigns, places, devices, hours, weekdays, frequency, bots |
| GET | `/api/admin/audience/visitors` | List (filters above; sort lastSeen / firstSeen / visits / pageviews / totalTimeMs) + counts |
| GET | `/api/admin/audience/visitors/[vid]` | Profile + last 50 visits with pages |
| GET | `/api/admin/audience/live` | Active in the last 5 minutes |
| GET / PUT | `/api/admin/audience/settings` | `visitSettingsSchema` (audited) |
