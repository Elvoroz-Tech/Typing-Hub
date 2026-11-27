# TypingHub

> The public name is configurable (`NEXT_PUBLIC_APP_NAME`); "TypingHub" is the default.

Free typing practice for **Indian government exam aspirants**, built around the real rules of each typing test: speed, duration, language, backspace policy and how mistakes are counted. Practice in **English and हिंदी**, see exactly which words cost you marks, follow an animated finger guide, and keep practice fun with drills, a daily challenge and 14 typing games.

## Features
- **44 exam presets:** SSC (CHSL, CGL DEST, DEO, Steno), RRB NTPC, Supreme Court & High Courts, Delhi Police & CAPF HCM, EPFO, ESIC, AIIMS, KVS/NVS, CSIR, DDA, CBSE, DRDO, UPSSSC, UP Police, RSSB, MP CPCT, DSSSB, BPSC, BSSC, HSSC, PSSSB, HP, Uttarakhand, plus custom rules.
- **Exam-accurate scoring:** full/half mistakes, net WPM, key depressions per hour, pass/fail and a word-by-word review.
- **Typing test:** 15 seconds to 10 minutes or passage mode, 13 text types, Focus or Exam-hall view, live stats, results chart.
- **Finger guide:** colour-coded finger zones and animated hands that reach for the next key; Hindi Inscript supported.
- **Drills and daily challenge:** row and finger drills, Hindi Inscript drills, a drill built from your weak keys, and one shared passage a day with streaks.
- **14 typing games:** animated characters and scenes, stories, bosses and power-ups. Exam Mode paces any game to your exam's required speed.
- **Word & Excel practice:** for computer skill tests.
- **Progress tracking:** levels, achievements, analytics and leaderboards. An account is optional.
- **Works everywhere:** responsive from small phones to large screens, with light and dark themes. Text grows on laptops and desktops.
- **Accessibility settings on every page:** text size up to 160%, Lexend or dyslexia-friendly font, line and letter spacing, high contrast, reduced motion, colour-blind safe typing colours, bigger buttons and a reading guide.

## Tech
Next.js 16 (App Router) · React 19 · TypeScript · MongoDB (Mongoose) · zod · Lucide · Recharts. One app serves both the site and the API.

## Getting started
```bash
npm ci
cp .env.example .env.local   # add MONGODB_URI and JWT secrets
npm run dev
```
Open http://localhost:3000.

## Deployment
- **Vercel:** import the repo, add the environment variables from `.env.example`, deploy. See `docs/14-deploy-vercel.md`.
- **Your own server:** `docker compose up -d --build`. This runs the app, nightly database backups and the daily maintenance job. See `docs/15-deploy-vps-docker-and-backups.md`.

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
