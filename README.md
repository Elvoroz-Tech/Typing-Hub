# Typing Yatra

> **https://typingyatra.online** — an Elvoroz product. The public name is configurable (`NEXT_PUBLIC_APP_NAME`, default "Typing Yatra").

Free typing practice for **Indian government exam aspirants**, built around the real rules of each typing test: speed, duration, language, backspace policy and how mistakes are counted. Practice in **English and हिंदी**, see exactly which words cost you marks, follow an animated finger guide, and keep practice fun with drills, a daily challenge and 20 typing games.

## Features
- **50 exam presets:** SSC (CHSL, CGL DEST, DEO, Steno), RRB NTPC, Supreme Court & High Courts, Delhi Police & CAPF HCM, EPFO, ESIC, AIIMS, KVS/NVS, CSIR, DDA, CBSE, DRDO, UPSSSC, UP Police, RSSB, MP CPCT, DSSSB, BPSC, BSSC, HSSC, PSSSB, HP, Uttarakhand, plus custom rules.
- **Exam-accurate scoring:** full/half mistakes, net WPM, key depressions per hour, pass/fail and a word-by-word review.
- **Know exactly what to fix:** every result explains each wrong word (spelling, capitals, punctuation, joined/split, missing, extra) with a fix, weak keys and what you hit instead, slow fingers and letter pairs — in 18+ interactive, animated charts. One switch ("Modern visuals") returns the classic view.
- **Signed certificates:** any test of 1 min+ at 90 %+ accuracy (signed in) earns a digitally signed (Ed25519) PDF certificate with a unique number, QR code and anti-forgery artwork; anyone can check it at `/verify`.
- **Typing test:** 15 seconds to 10 minutes or passage mode, 13 text types, Focus or Exam-hall view, live stats, results chart.
- **Finger guide:** colour-coded finger zones and animated hands that reach for the next key; Hindi Inscript supported.
- **Drills and daily challenge:** row and finger drills, Hindi Inscript drills, a drill built from your weak keys, and one shared passage a day with streaks.
- **20 typing games:** 3D scenes with animated characters, six story adventures with chapters and choices, bosses and power-ups. Exam Mode paces any game to your exam's required speed.
- **Word & Excel practice:** for computer skill tests.
- **Progress tracking:** levels, achievements, an interactive progress dashboard (trend, candles, calendar, heatmaps, exam readiness…) and leaderboards. An account is optional.
- **Google Analytics:** paste `NEXT_PUBLIC_GOOGLE_TAG_ID` and every page view is tracked (doc 33).
- **Works everywhere:** responsive from 320 px phones through tablets to large screens, with light and dark themes. The text you type stays on screen while you type (phones included), and a **full-screen landscape mode** is made for phones/tablets with a USB keyboard on an OTG cable.
- **Smart search:** understands spelling mistakes, missing letters, short forms (hc, deo, ldc) and Hindi.
- **Hindi everywhere:** switch the interface to हिंदी and, if you like, every typing test, game and drill to Hindi (Remington GAIL) in one step.
- **Accessibility settings on every page:** text size up to 160%, Lexend or dyslexia-friendly font, line and letter spacing, high contrast, reduced motion, colour-blind safe typing colours, bigger buttons and a reading guide.

## Tech
Next.js 16 (App Router) · React 19 · TypeScript · MongoDB (Mongoose) · zod · Lucide · Recharts. One app serves both the site and the API.

## Getting started
```bash
npm ci
npm run env:setup   # creates .env from .env.example (or adds any missing keys) — then fill in MONGODB_URI
npm run dev         # http://localhost:3000  (set NEXT_PUBLIC_SITE_URL=http://localhost:3000 for local dev)
```

### Useful scripts
| Command | What it does |
|---|---|
| `npm run env:setup` | Create `.env` from `.env.example`, or append only the missing keys (with their comments) to an existing `.env`. Works for every `.env.example` in the repo. Never overwrites your values; generates empty JWT/cron/bootstrap secrets. |
| `npm run env:check` | List missing keys (exit code 1 if any) — changes nothing |
| `npm run env:secret` | Print a fresh random secret |
| `npm run docker:up` | Start the **whole stack** (site + API in one app, nightly backups, clean-up scheduler) on `127.0.0.1:3200` — runs env:setup first |
| `npm run docker:up:proxy` | Same, plus Caddy HTTPS for `SITE_DOMAIN` |
| `npm run docker:down` | Stop and remove everything started above |
| `npm run docker:restart` / `docker:logs` / `docker:ps` | Restart / follow logs / status |
| `npm run stack:vps:up` | **Shared VPS only:** same stack with no host ports, behind the shared front proxy (`docker-compose.vps.yml`) |
| `npm run check` | Typecheck + lint + unit tests |
| `npm run clean` | Delete the `.next` build cache |

Updates are delivered as a "changed files only" zip — see `docs/34-updating-with-changed-files-zip.md` for the one command that applies it.

## Deployment
- **Vercel:** import the repo, add the environment variables from `.env.example`, deploy. See `docs/14-deploy-vercel.md`.
- **Your own server:** `npm run docker:up` (stop with `npm run docker:down`). This runs the app, nightly database backups and the daily maintenance job. See `docs/15-deploy-vps-docker-and-backups.md`.

## Configuration
Everything is set through environment variables (`.env.example`). Renaming the site takes one variable plus a redeploy. Optional features (Google sign-in, ads, a paid plan through Razorpay by default or Stripe) are switched on with flags. Full reference: `docs/04-configuration-and-feature-flags.md`.

## Documentation
The full developer documentation is in [`docs/`](docs/README.md): architecture, security model, API reference, data models, typing engine and scoring, exam catalog and sources, finger guide, games, SEO and deployment. Changes are listed in [`changelogs.md`](changelogs.md).

## Contributing
Read `CLAUDE.md` / `AGENTS.md` for project conventions. Every significant change must update the relevant doc and add a changelog entry (`docs/AI_DOCS_UPDATE_RULES.md`).

## Disclaimer
Exam presets are practice aids based on published notices and commonly reported rules. Recruiting bodies change rules between notifications, so always confirm speed, duration and mistake limits in your official notice.

## License
© Elvoroz. All rights reserved unless a license file says otherwise.
