# 01 · Overview

## What it is
A free typing-practice platform for **Indian government exam aspirants**. It reproduces the real rules of each exam's typing/skill test (speed, duration, language, backspace rule and mistake model), scores attempts the way the recruiting body does, and makes daily practice enjoyable with drills, a daily challenge and 20 typing games.

The site is **Typing Yatra** at **https://typingyatra.online**. The public name stays **dynamic** (`NEXT_PUBLIC_APP_NAME`, default "Typing Yatra"). It is published by **Elvoroz**.

## Feature list

| Area | Features |
|---|---|
| Typing test (`/`) | 15 s – 10 min or passage mode · English / हिंदी · 13 text types (common words, sentences, official notice, legal, data entry, numbers, symbols, mixed, software, medical, customer, essay, code) · capitals & punctuation toggles · Focus ribbon or Exam-hall view · live WPM/accuracy/errors · animated finger guide · key sounds · adjustable text size · results with chart, KDPH, weak keys, confusion pairs, drill link |
| Exams (`/exams`) | 50 presets in 8 categories · catalog search + category + language filters · global Ctrl/⌘+K search · exam pages with rules, scoring explanation, tips, leaderboard, related tests · runner with language/duration/backspace/view options, warm-up · exam-formula verdict (full/half mistakes, net WPM, error %), word-by-word review |
| Drills (`/drills`) | 16 drills (rows, hands, fingers, numbers, symbols, punctuation, bigrams, capitals, 3 Hindi Inscript rows) · strict mode · per-drill bests · "your weak keys" drill from results |
| Daily (`/daily`) | Same seeded passage for everyone each day (India time) · English or Hindi · streak and yesterday comparison |
| Games (`/games`) | 20 games: shared word-game engine, race/duel/mystery engines, 3D story engine (doc 37) · story intros, waves, bosses, power-ups, combos · Exam mode (exam vocabulary + target pace) |
| Office (`/word-excel-practice`) | Word-style memo formatting task with checklist · Excel-style data entry with `=SUM()` |
| Accounts | Email + OTP signup, login, Google sign-in (optional), forgot/reset, profile, avatar, preferences, sessions list, export data, reset stats, delete account |
| Progress (`/user/analytics`) | KPIs, level/XP, trend chart, practice calendar, weak-key heatmap, 16 achievements, paginated history |
| Admin (`/admin`) | 2FA login, invitations & roles, overview stats, exam calendar CRUD, users (block/unblock), contact enquiries |
| Monetisation (off by default) | Reforix ads (15 s / 5 s unskippable, skippable, inline), Pro plan via Razorpay (default) or Stripe |
| Real Exam Mode | One switch: TCS-style screen, keyboard check, 5-min trial, blocked shortcuts, submit at 00:00, category verdict (UR/OBC/SC/ST/PwD) · scoring report PDF · mistake replay · readiness score · practice certificates (doc 26) |
| Hindi without install | Remington GAIL / Kruti Dev / Inscript emulators in every test, `/hindi-keyboard` chart + Kruti → Unicode converter (doc 23) |
| Steno (`/steno`) | Dictation at exact WPM (browser voice or reader mode) + timed transcription with SSC scoring (doc 24) |
| Tools | Keyboard check, 10-key test, text expander, study plan, paper mode + phone hand-off, GK mode, installable app/offline (doc 26) |
| Professionals | `/for/doctors`, `/for/lawyers`, `/for/data-entry` (doc 27) |
| Languages | Typing in English, Hindi, Marathi, Punjabi, Gujarati, Bengali; interface in English / हिंदी (docs 22, 27) |
| AI (optional) | Weak-key passages, coach, mistake explainer, study plan, admin passage batches — all with full non-AI fallbacks (doc 21) |
| Ops | Health endpoint, daily cleanup job, Docker + nightly backups for the VPS |

## Tech stack
* **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript (strict)**
* **MongoDB** via **Mongoose 9** (Atlas in production)
* **zod** validation (shared by browser and server), **jose** JWTs, **bcryptjs**
* **Lucide** icons, **SweetAlert2** dialogs, **Recharts** charts
* Plain CSS design system (`src/styles/*.css`) — no CSS framework
* Self-hosted fonts via **@fontsource** (Bricolage Grotesque, Atkinson Hyperlegible Next/Mono, Noto Sans Devanagari, Gurmukhi, Gujarati, Bengali)
* Optional: Twilio Email API, Cloudinary, Google OAuth, Razorpay (default payments), Stripe (alternative)

## Folder map
```
src/
  app/                 routes (pages + API)
    (site)/            public pages with site footer
    admin/             admin panel (own layout)
    api/               all backend endpoints
    sitemap.ts robots.ts manifest.ts icon.tsx opengraph-image.tsx
  components/
    typing/            TypingStage, ExamView, HandGuide, LiveStats, ResultsPanel, TypingTest
    exams/ drills/ games/ ads/ auth/ user/ admin/ office/ layout/ providers/ seo/ ui/
  config/site.ts       site name, URLs, feature flags  ← rename/flags live here
  data/                exams, games, drills, keyboard, nav/search, ads, content banks
  hooks/               useTypingEngine, useSaveResult, useClickSound
  lib/
    server/            env, db, http, auth, rateLimit, otp, totp, email, audit, results, billing
    shared/            validators (zod), scoring, textgen, progress (XP/achievements)
    client/            api fetch wrapper, storage, alerts
  models/              Mongoose models
  proxy.ts             edge gate for private pages (Next 16 "proxy", formerly middleware)
  styles/              tokens, base, shell, typing, hands, pages, games, ads, admin
docs/                  this documentation
scripts/backup/        VPS backup / restore / cleanup scripts
legacy/                the old Vite + Express code, kept for reference (not deployed)
```
