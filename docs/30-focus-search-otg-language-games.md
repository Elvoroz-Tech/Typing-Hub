# 30 · Typing focus, full-screen OTG mode, site search, typing language, game pacing (v2.4.0)

## 1. Typing focus — the text is always on screen

**Files:** `src/lib/client/typingFocus.ts`, `src/hooks/useTypingFocus.ts`, `src/styles/focus.css`

Every place where typing happens uses one helper, so desktop, tablet and phone behave the same:

| Moment | What happens |
|---|---|
| A typing box appears because the user pressed **Start** / picked a drill / a level | Page scrolls so the box (and the live stats above it) sit just under the header |
| **First keystroke** (idle → running) | Same, forced — the text and live stats move to the top |
| Input focused on a **phone** | Follows the on-screen keyboard (`visualViewport` resize, rotation) so the box stays above it |
| Test / game **running on a small screen (≤ 860 px)** | `html[data-th-typing]` → header slides away; tab bar, accessibility button and prompts hide |

* The *visible band* = the visual viewport minus the sticky header and the bottom tab bar.
* The *zone* = nearest `[data-typing-zone]` (or `.th-test`, `.th-game`). We show as much of it as fits; the typing box itself is always fully visible. Live stats (`.th-live`, `.th-tcs-bar`, `.th-game-hud`) are kept above it when there is room.
* Arriving from a link never jumps the page: the mount-scroll only runs if the user clicked/pressed a key **on this page** in the last 4 s (`justInteractedHere`).
* Inputs are focused with `preventScroll` (`focusNoScroll`) — the browser's own jump (to the hidden input at the bottom of a game) was the cause of games opening half off-screen.
* `--th-vvh` (CSS variable) = height not covered by the phone keyboard. Exam-hall passage/input and game play fields size themselves with it while typing.

**Where it is wired:** `TypingStage`, `ExamView` (home test, exams, daily, drills, steno, professions, race, detective), keyboard check, text expander, 10-key test, Hindi keyboard pad, Word practice editor; games via `useGameFocus` (`WordGame` — all 10 canvas games —, `DuelGame`, `RaceGame`, `DetectiveGame`).

## 2. Full-screen OTG mode (phones / tablets with a USB keyboard)

**File:** `src/components/typing/OtgMode.tsx` (rendered inside `TypingStage` and `ExamView`).

* "Full screen" button on the top border of every typing box; the OTG tip (`OtgTip`, shown on touch devices until a physical keyboard is detected) has an "Open full-screen typing" button (`th:otg-open` event).
* The typing box itself becomes the Fullscreen API element (`requestFullscreen`), then `screen.orientation.lock("landscape")`. Where element fullscreen is not available (iPhone Safari) it becomes a fixed full-window layer — same look. A "Turn sideways" hint shows if the device stays in portrait.
* On screen: only the text, a slim bar with time / WPM / accuracy, and the mode's keys: **Alt + ↑/↓** text size (remembered, `th.otg.fs.v1`), **Esc** exit, −/+ and Exit buttons. As many whole lines as the screen holds are shown.
* The mode closes itself when the test finishes (so the result is visible) or when the browser leaves full screen.
* `noFullscreen` prop hides the button where it should not appear.

## 3. Site search

**Files:** `src/lib/shared/search.ts` (engine, pure), `src/data/nav.ts` (`SEARCH_INDEX`, `searchSite`), `src/components/layout/CommandPalette.tsx`, styles in `shell.css`. Tests: `tests/search.test.ts`.

Header: an icon-only search bar (no placeholder, no shortcut hint). **Ctrl/⌘ + K** and **/** still open it.

Engine — every query word is scored on its own against title (×1.6), Hindi title and keywords:

| Handles | Example | How |
|---|---|---|
| typos / swapped letters | `chls`, `hgih cort`, `typng` | Damerau edit distance (1 for 4–5 letters, 2 for 6+) |
| missing letters | `kybrd`, `stno`, `hndi` | in-order subsequence with same first letter |
| glued words | `highcourt`, `sscchsl` | matched against words without spaces |
| short forms | `hc`, `deo`, `ldc`, `jsa`, `kbd`, `ntpc` | alias table + title initials |
| Hindi ⇄ English | `हिंदी`, `टाइपिंग`, `परीक्षा` | alias table + Hindi titles in the index |
| extra / unknown words | `i want to practice hindi typing` | stop words dropped; if nothing matches all words, closest matches are shown with a note |

Output: hits, `corrected` ("Showing results for …", never "corrects" a real word), `partial`, and suggestions ("Did you mean …") when nothing is found. The exam catalogue search box uses the same engine.

Modal: 860 × 640 px on desktop, full-screen sheet on phones. Groups with their own look — exam rows (body badge), game tiles in each game's colours, tool rows with their icons, category chips; recent items; keyboard hints. Nothing found → friendly panel with suggestions, popular searches, "Browse all exams" and "Ask us to add it".

## 4. Typing language follows the interface language (optional)

**Files:** `src/lib/client/typingLang.ts`, `src/hooks/useTypingLangPref.ts`, `SiteHeader.tsx` (`offerTypingLanguage`), `alerts.ts` (`choiceBox`).

Switching the interface to **हिंदी** (header button or the first-visit prompt) opens a dialog: *"टाइपिंग की भाषा भी हिंदी करें?"* — Yes / No.

* **Yes** → `applyTypingLanguage("hindi")`: preference `th.typing.lang.v1 = hindi`; home test settings → Hindi; exam/home/steno practice options → **Remington GAIL** with the on-page keyboard on (works without installing anything); open pages switch immediately (`th:typing-lang` event).
* **No** → typing stays English.
* Switching back to English asks only if typing is currently Hindi.
* Pages that read the preference: home test, exams (setup screen only, if the exam has Hindi), daily challenge, steno, drills (first Hindi drill unless a link chose one), profession pages, games launcher.

## 5. Games: no repetition, no waiting, speed setting

**Files:** `src/components/games/core/deck.ts`, `WordGame.tsx`, `DuelGame.tsx`, `defs/serve.ts`, `GameLauncher.tsx`, `lib/shared/textgen.ts` (`gameWords`). Tests: `tests/games.test.ts`.

* **WordDeck** — shuffle-bag dealing + recent memory: every word appears once before any repeat; length and "unique first letter on screen" filters still apply. Used for all words, boss chains, themed lists (`api.themed`) and the duel cards.
* Vocabularies: English games ≈ 1,100–1,350 words (was 87–273), Hindi ≈ 480–580 (was ~200). Dishes 30 → 98, sweets 18 → 56, muncher categories 12 → 30 words each, duel move lists 5–7 → 14–24 plus general words.
* **Never waiting:** an empty field gets its next word in 0.15 s; from wave 2 a field with fewer than 2 targets fills twice as fast.
* **Speed** setting on the launcher: Relaxed / Normal / Fast / Turbo (spawn interval × 1.3 / 1 / 0.72 / 0.52, movement × 0.85 / 1 / 1.18 / 1.38), on top of difficulty; remembered with difficulty in `th.game.prefs.v1`. Not shown in exam mode (pace = exam WPM) or for Type Racer (tracks are the speeds).

## Desktop: settings fold away while typing (v2.9.5)
In the home-page test's **Focus** view the settings bar (`.th-test-controls`) gets `is-folded` while the engine is
running: it collapses (max-height / padding / gap) and is `inert`, so the stats, the text and the hand guide move up.
Above 860 px wide, if the hand guide's bottom is still below the window, the page scrolls once (after the fold, never
past the stats row). The bar returns when the test ends or restarts. Exam-hall view keeps the old dimmed bar.

