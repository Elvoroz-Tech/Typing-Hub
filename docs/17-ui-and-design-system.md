# 17 · UI & design system

## Direction
Built for exam-hall seriousness without feeling like a government portal. The palette comes from exam stationery: **carbon-copy indigo** (primary), **marigold highlighter** (caret, target key, highlights), **ribbon red** (errors), **leaf green** (pass), on **slate paper** (light) or **ink navy** (dark). The one decorative flourish is the typing "ribbon" — the passage panel with perforated edges and a marigold block caret. Everything else is kept quiet.

## Tokens (`src/styles/tokens.css`)
Colours `--th-*`, fonts, type scale, and radii by hierarchy (`--th-r-control` 10px < `--th-r-panel` 16px < `--th-r-stage` 22px). Dark mode = `:root.dark` (set before first paint by an inline script, no flash; follows the system theme by default). The boot scripts live in plain modules (`src/lib/client/theme.ts`, `src/lib/client/a11y.ts`) — **never export an inline-script string from a `"use client"` file**: the server layout would receive a client reference and render a stub instead of the code.

## Text size scales with the screen
Everything is sized in `rem`, and the root size grows on bigger screens (`--th-root-scale` in `tokens.css`):

| Viewport width | Root size |
|---|---|
| < 1024 px (phones, tablets) | 16 px |
| ≥ 1024 px (laptops) | 17 px |
| ≥ 1360 px (desktops) | 18 px |
| ≥ 1800 px (large monitors) | 19 px |
| ≥ 2400 px (4K / TV) | 21 px |

`html { font-size: calc(100% × --th-root-scale × --th-a11y-scale) }` — the user's accessibility text size multiplies on top. The typing passage (`--stage-fs`, `--exam-fs`) uses the same two multipliers, and canvas games read the accessibility scale for word labels. Content width is `76rem`, so layouts widen with the text.

## Type
| Role | Font |
|---|---|
| Display / headings | Bricolage Grotesque (variable) |
| UI / body | Atkinson Hyperlegible Next — designed for low-vision readability |
| Typing passage, numbers | Atkinson Hyperlegible Mono |
| Hindi | Noto Sans Devanagari (variable) |
All self-hosted with @fontsource (no Google Fonts requests; works under the strict CSP).

## Layout & navigation
* **Desktop:** sticky header with primary nav (Test, Exams, Drills, Daily, Games), a search button (`Ctrl K`), theme toggle and account menu.
* **Phones (≤ 860 px):** compact header (logo, search, theme, account) + **bottom tab bar** (Test, Exams, Daily, Games, Me/Sign in). This replaces the old left sidebar, which made no sense on phones.
* **Typing settings:** a single control bar on desktop (time, language, text, view + "Display" for hands/colours/sound/size); on phones a one-line summary with a **Settings bottom sheet**.
* Content width `76rem` (≈ 1216 px at 16 px, 1368 px at 18 px); grid children use `min-width: 0` so nothing can push the page wider than the screen.

## Responsive rules (checked)
**v2.4:** no horizontal overflow on 33 pages at 320, 360, 390, 600, 768, 820, 1024 and 1280 px. `src/styles/responsive.css` (loaded last — every file in `src/styles` must be imported in `src/app/layout.tsx`; `tests/styles-loaded.test.ts` checks it, v2.9.3) is the safety layer: grid minimums are written `minmax(min(Npx, 100%), 1fr)`, single-column grids use `minmax(0, 1fr)`, flex children get `min-width: 0`, long words wrap. Remember `body` has `overflow-x: hidden`, so an overflow is *cut off*, not scrollable — use the same patterns in new CSS. Typing focus / OTG / search styles: `focus.css`, `shell.css` (doc 30).

No horizontal scrolling at 390, 820, 1366 and 1920 px on every main page, and also at 390 / 1366 px with the largest accessibility text (160 %), dyslexia font and wide spacing (tables inside articles scroll within themselves) (checked automatically: `document.scrollWidth === clientWidth`). The typing stage wraps text itself, so it never overflows (doc 08). Exam catalog categories become a horizontally scrolling chip row on phones. Games use a canvas that resizes with its container; duel/race layouts stack on narrow screens.

## Accessibility
Skip link, visible focus rings, 44 px touch targets, `aria-pressed` chips, labelled inputs, `aria-live` for hints and timers, reduced-motion support, high-contrast tokens in both themes, textarea-based input that works with screen readers.

### Accessibility settings (floating button)
A round button sits at the bottom-right of every page (above the tab bar on phones). It opens a dialog (`src/components/a11y/A11yFab.tsx`); the same form (`A11yPanel.tsx`) is embedded on `/accessibility` and in **Profile → Accessibility**. Other entry points: `Alt + Shift + A`, the typing test's Display sheet, the games launcher, the footer link and the search palette ("Accessibility settings"). Call `openA11yPanel()` from `src/lib/client/a11y.ts` to open it from new places.

| Setting | Effect | How it is applied |
|---|---|---|
| Text size 90–160 % | Whole site, typing passage, game labels | `--th-a11y-scale` on `<html>` |
| Font: Default / Lexend / Dyslexia-friendly (OpenDyslexic) | Body, headings and (for OpenDyslexic) the typing passage | `data-a11y-font` swaps `--th-font-*` |
| Line spacing Normal / Relaxed / Loose | Body and typing passage | `data-a11y-lh` |
| Letter spacing Normal / Wide | Body and typing passage | `data-a11y-ls` |
| Theme Auto / Light / Dark | Same as the header toggle | ThemeProvider |
| Contrast Normal / High | Darker text, stronger borders (both themes) | `data-a11y-contrast` |
| Animations Device / Reduced / Full | CSS animations off; games: no shake, fewer particles, steady backgrounds, posters stop animating | `data-a11y-motion` + `prefersCalm()` |
| Colour-blind safe typing | Orange mistakes, blue passes (wavy underline kept) | `data-a11y-colorsafe` |
| Underline links / Strong focus outline / Bigger buttons | As named | `data-a11y-links`, `-focus`, `-targets` |
| Reading guide | A soft band follows the pointer | React overlay |

Settings are stored per device in `localStorage` (`th.a11y.v1`) and applied **before first paint** by `a11yScript` (inline in `<head>`, next to the theme script). Changes broadcast a `th:a11y-change` event; the typing stage re-measures and running games update live. At 125 % and above `data-a11y-big` is set, which compacts the header (icon-only nav, search icon) and lets buttons wrap. The settings button fades to 35 % while a typing input is focused so it never covers the passage.

Fonts: `@fontsource-variable/lexend` and `@fontsource/opendyslexic` are declared globally but only downloaded when chosen.

## Class naming
`th-{area}-{element}` (e.g. `th-stage-box`, `th-cmd-item`, `th-game-hud`). `th` is an internal prefix and is **not** tied to the public site name.
