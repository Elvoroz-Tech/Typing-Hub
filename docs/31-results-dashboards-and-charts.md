# 31 · Results dashboards, interactive charts & "Modern visuals"

Since v2.5.0 every result screen explains **what went wrong, why, and what to practise next**, using an in-house, dependency-free SVG chart kit. Everything is optional: one switch ("Modern visuals & animations") returns the classic layout.

## The switch
| Where | How |
|---|---|
| Top of every result, the analytics page, accessibility panel | `<ModernSwitch />` (`src/components/viz/ModernSwitch.tsx`) |
| Storage | `localStorage["th.ui.modern.v1"]` — `"0"` = classic, anything else = modern (default **on**) |
| Hook | `useModern()` in `src/lib/client/vizPrefs.ts` (useSyncExternalStore, syncs across tabs) |
| Before first paint | `modernScript` (`src/lib/client/modernScript.ts`, inlined in `<head>`) sets `html[data-th-modern]` so hover effects never flash |
| CSS | all modern animations live under `html[data-th-modern]:not(.th-calm)`; *Reduce motion* (`.th-calm`) and `prefers-reduced-motion` switch them off |

## Analysis engine — `src/lib/shared/analysis/deep.ts`
`analyze(result, layout)` rebuilds the test from the keystroke timeline and returns:
- `seconds[]` — speed now (rolling 3 s), raw, average so far, correct / wrong / corrections per second;
- `words[]` — every word with what was typed, ok/not, **mistake type** (`spelling | capital | punctuation | space | missing | extra`), time and WPM; `MISTAKE_LABEL` / `MISTAKE_HINT` hold the plain-language label and fix;
- `keys[]` (hits, errors, accuracy, median ms, finger), `fingers`, `hands`, `intervals`, slowest `bigrams`, `confusions` (expected → pressed);
- `skills` (speed, accuracy, consistency, rhythm, endurance, clean — 0–100), `flow` (raw → error penalty → net), best / slowest words.
Exams use the **official word alignment** from the scorer (handles skipped/extra words) for the word review. Covered by `tests/analysis.test.ts`.

## Local history — `src/lib/client/history.ts`
Last 40 results per browser (`th.history.v1`): speed, accuracy, consistency, corrections, weak keys and skills. Powers the "vs last test" slope chart, KPI sparklines, the skills radar average and the weak-key ranking — also for guests.

## Chart kit — `src/components/viz/*`
| File | Charts |
|---|---|
| `core.tsx` | `VizCard` (title, info, full-screen, PNG download, keyboard), tooltip, legend, `Seg`, count-up, in-view hooks |
| `LineChart.tsx` | line/area (crosshair, drag-zoom, double-click reset, legend toggles, markers, target line, right axis), `Sparkline` |
| `Radial.tsx` | `Gauge`, `Donut` (selectable), `Radar`, `Sunburst` |
| `Rect.tsx` | `Bars` (sortable), `Bullet`, `Dumbbell`, `Slope`, `Waterfall`, `Treemap` (drill-down), `Marimekko` |
| `Flow.tsx` | `Sankey`, `Chord`, `Network` (draggable force layout) |
| `Dist.tsx` | `Violin`/box, `Bubble`, `Heatmap`, `CalendarHeat`, `Stream`, `Candles`, `Bump`, `Parallel` (brushing), `WordCloud`, `Kpi` |

Every chart: hover tooltip with dimming, click to pin/select, Tab + arrow keys + Enter/Esc, entrance animation when scrolled into view, theme colours via CSS variables (light/dark), no horizontal overflow from 320 px. Choropleth, cartogram and hexbin maps were deliberately left out — there is no geographic data to show.

## Where they are used
- **Every result** (`ResultsPanel` → `ResultsDashboard.tsx`): hero gauge + verdict, 6 KPI cards, speed second by second, word-by-word review with filters, "What to correct first", mistake donut (cross-filters the review), skills radar, weak keys + mini keyboard heat, key mix-ups (sankey/chord), mistakes by hand → finger → key (treemap/sunburst), finger reaction dumbbell, rhythm violin, word bubble chart, wrong-word cloud, activity stream, raw → net waterfall, hand × type marimekko, row × finger heatmap, slow letter-pair network, exam bullets, vs last test, weak-key ranking.
- **Progress page** (`AnalyticsModern.tsx`): KPIs with sparklines, speed/accuracy trend ↔ daily candles, practice calendar (click a day), level gauge + weekly goal, practice-type donut (filters other charts), progress radar, weekday × hour heatmap, weak keys, every-test bubble chart, speed spread violin, parallel coordinates, volume stream, time treemap, exam readiness bullets, exam attempts sankey, earlier vs recent slope, week-by-week waterfall, first vs latest dumbbell, type × language marimekko, weak-key bump. API: `/api/user/profile/results` now also returns `daily.open/close/low`, `hours` (weekday × hour, IST) and `recent` (last 300 tests, compact).
- **Games**: `GameSummary.tsx` on the game-over card — speed gauge, accuracy ring, speed curve, missed letters.

## Reliability
- Each dashboard and the coach/replay block sit in an `ErrorBoundary` (`src/components/ui/ErrorBoundary.tsx`): a chart meeting unexpected data shows a one-line note instead of blanking the result.
- The result scrolls into view when a test ends (`bringIntoViewSoon`).
- The classic speed chart skips the first 2 seconds (tiny samples produced a huge start-up spike).
