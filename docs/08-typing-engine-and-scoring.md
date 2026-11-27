# 08 · Typing engine & scoring

## Engine (`src/hooks/useTypingEngine.ts`)
One hook powers every typing surface. It reads the full value of a `<textarea>` on each `input` event (not `keydown`), so it works with **phone keyboards, Hindi IMEs, screen readers** and keyboards that don't fire reliable key events.

* Diffs the new value against what was typed: added characters are scored one by one; removals count as backspaces (or are **rejected** when backspace is disabled, as in RRB).
* **IME composition** (Hindi Inscript/Remington via the OS): during `compositionstart…compositionend` the text is displayed but not scored; it's scored once on `compositionend`.
* Timer starts on the first character; per-second samples feed the chart and consistency.
* Timed tests extend the passage endlessly; passage tests finish when the last character is typed.
* `stopOnError` (drills' strict mode) refuses to advance on a wrong key.
* Tracks: correct/incorrect keystrokes, backspaces, problem keys (expected key → misses), confusion pairs (`e→r`).

## Responsive stage — the overflow fix (`TypingStage.tsx`)
Text size: `--stage-fs` = the chosen size × `--th-root-scale` (bigger on laptops/desktops) × `--th-a11y-scale` (accessibility text size). The stage re-measures the caret when the accessibility font or spacing changes (`th:a11y-change`) and when web fonts finish loading.

The old home page split text into lines with a **fixed characters-per-line** count (`charsPerLine = 70`), so on narrow screens a "line" was wider than the box and spilled out to the right. The new stage:
1. Renders the passage as inline word spans and **lets the browser wrap** (`white-space: pre-wrap; overflow-wrap: anywhere`), so it can never overflow at any width.
2. Shows N lines through a fixed-height window (`--stage-lines`) and translates the inner text so the caret's line stays on line 2.
3. Positions a smooth marigold caret by measuring the current character's `offsetLeft/Top`; re-measures on resize (`ResizeObserver`).
4. Memoises per-word rendering so only words near the caret re-render on each keystroke (long exam passages stay fast).
5. On phones the font is capped (`clamp(17px, 4.8vw, 21px)`) so three readable lines always fit.

**Hindi:** Devanagari is coloured **per word**, not per character — splitting matras/conjuncts into separate spans breaks text shaping. The current word is highlighted and an echo line shows what you're typing.

## Exam-hall view (`ExamView.tsx`)
Passage in a read-only pane above, your text in a visible box below (like SSC/RRB software). Caret is pinned to the end (no mid-text editing), paste/drop/context menu blocked, optional current-word highlight.

## Metrics (`src/lib/shared/scoring.ts`)
| Metric | Formula |
|---|---|
| WPM (net) | correct characters ÷ 5 ÷ minutes |
| Raw WPM | all typed characters ÷ 5 ÷ minutes |
| Accuracy | (keystrokes − wrong keystrokes) ÷ keystrokes (counts corrected errors) |
| Consistency | 100 − coefficient of variation of per-second speed |
| KDPH | keystrokes per hour |

## Exam scoring models
Words are aligned with a 3-word look-ahead so one missed or extra word doesn't turn every following word into a mistake (the old app compared words strictly by position).

| Model | Used by | Rule |
|---|---|---|
| `ssc-word` | SSC, RRB, EPFO, KVS, courts, most states | Full mistake (omitted / extra / wrong word) = 1; half mistake (single-letter slip, capitalisation, punctuation) = 0.5. Net WPM = (words typed − mistakes) ÷ minutes. Error % = mistakes ÷ words typed |
| `aiims-penalty` | AIIMS CRE | 50 strokes deducted per total mistake |
| `char-net` | Delhi HC JJA/PA, CPCT, PSSSB | Character based; wrong/extra characters subtracted |
| `gross-only` | practice | Gross speed |

Pass/fail compares net WPM to the requirement, error % to `errorAllowancePct`, accuracy to `minAccuracy`, and (RRB) words typed to the evaluation minimum. Pass/fail is recorded only at the official duration.

The results screen shows the verdict, net/gross speed, full/half counts, a chart with the required speed line, weak-key heatmap, confusion pairs and a word-by-word review (red = full, amber = half).

## Server plausibility (`plausible()`)
Rejects submitted results whose WPM doesn't match `correctChars ÷ durationSec` (±15% or ±3), whose accuracy doesn't match keystrokes (±5), or that claim > 250 WPM for > 30 s.

## Text generation (`src/lib/shared/textgen.ts`)
Seeded PRNG (mulberry32) for reproducible passages (daily challenge). Exam passages are assembled from original sentence banks (`src/data/content/passages.ts`): official notices, legal/court language, general awareness and data-entry lines, in English and Hindi. Word lists come from the legacy bank (`legacy-bank.json`).
