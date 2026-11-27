# 09 · Exam practice

## Finding a test — three ways
1. **Global search** (header, or `Ctrl/⌘ + K`, or `/`): fuzzy search across all exams (name, short name, body, posts, state, aliases like "ldc", "tankan pariksha", "dest"), exam categories, games and pages. Arrow keys + Enter. Opens as a full-screen dialog on phones. Code: `src/components/layout/CommandPalette.tsx`, index + scorer in `src/data/nav.ts`.
2. **Catalog** (`/exams`): own search box + category sidebar (chip row on phones) + language filter; results grouped by category; URL stays shareable (`/exams?q=court&category=court`). Code: `src/components/exams/ExamCatalog.tsx`.
3. **Home page** chips for popular exams and the "Choose your exam" grid.

## Exam page (`/exams/[slug]`, statically generated)
Breadcrumbs → title + source badge + qualifying/merit badge → rule cards (speed/duration per language, language mode, mistakes allowed, backspace, key depressions) → **runner** → scoring explanation, posts, Hindi keyboard advice, tips, disclaimer → leaderboard + related tests. JSON-LD: `Quiz` + `BreadcrumbList`.

## Runner (`ExamRunner.tsx`)
* Setup: language (with each language's speed), duration chips (exam duration marked), custom target WPM (Custom exam), backspace allowed/disabled (defaults to the exam rule), screen (Exam hall / Focus ribbon / finger guide).
* "1-minute warm-up" for a quick start.
* Passage style follows the exam (`legal` for courts, `official` for SSC/EPFO, `data` for DEO).
* Ends when time is up **or** the passage is finished; "Submit now" ends early.
* Results use the exam's scoring model; saved as `kind: "exam"` with `passed` only at the official duration; the best attempt per language updates the leaderboard (signed-in users, ≥ 60 s attempts).
* When ads are on, a 15-second interstitial runs before the test starts (once per 30 min).

## Leaderboards
`LeaderboardEntry` keeps one best row per user + exam + language, ranked by net WPM then WPM. Display names are first + last name only (no emails).

## Exam calendar
Admins add dates (notification, applications, admit card, exam, result) with an official link; the catalog shows the next six under "Upcoming exam dates" (hidden when empty).
