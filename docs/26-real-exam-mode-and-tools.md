# 26 · Real Exam Mode, exam-day tools and practice extras

## Strict TCS screen (`ExamView` with `strict`)
Plain black-on-white passage (~6 lines), input box below, **no highlighting, no auto-scroll** (wheel / ▲▼ / ↓ PageDown scroll the passage), blocked Ctrl+A/C/V/X/Z, right-click, paste, drop; tab-switch warning; TCS-style header with countdown; footer with words/keys and **Submit locked until 00:00**. Optional 5-minute trial round (not counted) before the main test, like TCS/CPCT/MPSC.

## Keyboard check — `/keyboard-check`, `src/lib/shared/keyboardCheck.ts`
Detects chatter (second keydown < 35 ms without keyup → keys typing twice), stuck keys (≥25 auto-repeats), dead keys (never pressed), Caps Lock, wrong OS input language, double spaces in a sample line. Runs inside Real Exam Mode before the test.

## Category-wise verdict
`allowanceByCategory` on exams (`src/lib/shared/categories.ts`). SSC CHSL LDC/JSA 7%/10%, DEO 5%/7%, Steno 7%/10%. Results show your category's verdict (and UR), the report shows every category. Other exams keep one limit until their notices are verified.

## Scoring transparency report — `ScoringReport.tsx`
Formula with your numbers, speed/mistake checks, per-category verdicts, every mistake with its rule (missing / extra / wrong word, punctuation, capital, spelling) and a "Why?" explanation; **Download report (PDF)** via the browser's Save-as-PDF (`PrintPortal`).

## Paper mode
Passage hidden on screen; **Print passage** (A4, line numbers) and **Open on phone** (QR → `/read`, the phone rebuilds the passage from its seed — nothing uploaded). Default for Delhi Police HCM.

## Readiness — `ReadinessCard`, `src/lib/shared/readiness.ts`
"You passed 8 of your last 10 full-time attempts" → Ready (≥80%, ≥5 attempts) / Almost (≥50%) / Not yet, with trend and main gap. Uses Real Exam Mode attempts when there are ≥3.

## Mistake replay — `ReplayPlayer`
Engine records a keystroke timeline; replay at 1×/2×/4×, scrubber, jump to next mistake / long pause.

## Certificates — `/verify/[code]`
Signed-in users who PASS at full time in Real Exam Mode can claim a **practice** certificate (one per exam per 30 days, from a server-checked saved result within 24 h). Public verify page with QR; admin can revoke. Clearly labelled "not an official qualification".

## Other tools
* **10-key test** `/10-key-test` — KPH, net KPH, error rate, numpad vs number-row detection.
* **Text expander** `/text-expander` — starter sets (doctors, advocates, clerks), practice, export CSV/TXT.
* **Study plan** `/study-plan` — day-by-day plan to an exam date, tick-off, print.
* **Mobile/OTG** — detects on-screen vs physical keyboard, shows an OTG tip, marks phone-typed results.
* **GK mode** — "Typing + GK revision" passages + a 3-question quiz.
* **Installable app / offline** — `public/sw.js` (static cache-first, pages network-first, `/offline` fallback, API never cached); results finished offline are queued and synced (`syncPendingResults`).
