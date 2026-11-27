# 25 · Content banks and the no-repeat engine

Goal: users practically never see the same text twice — **without AI**.

| Source | File | Size |
|---|---|---|
| Template grammars (English) | `src/data/content/grammar-en.ts` | official ≈5.8×10⁹, legal ≈2.7×10⁸, general ≈1.8×10⁷, data ≈10¹⁷, medical ≈5.6×10⁷ distinct sentences |
| Template grammars (Hindi) | `src/data/content/grammar-hi.ts` | official ≈2×10⁹, general ≈1.5×10⁷, legal ≈3.7×10⁵, medical (patient instructions) |
| Hand-written sentences | `passages.ts`, `sentences-extra.ts` | ~300 (mixed in at ~30% for human rhythm) |
| Word lists | `words-en.ts` (≈1,000 common + exam/medical/legal/data vocab), `words-hi.ts` (common, official, legal, conjunct-heavy) | |
| Regional | `regional.ts` — Marathi, Punjabi, Gujarati, Bengali words + sentences | |
| GK passages | `gk.ts` — 26 passages (EN + HI) with quiz facts | + admin current affairs |

`npm run content:check` prints the exact sizes and fails on any broken output.

## Generator — `src/lib/shared/content/generator.ts`
* `{slot}` placeholders resolve to pools (nested) or built-ins (`{date} {amt} {pct} {time} {fy} {ref} {phone} {pin} {count}` …) rendered in English or Hindi style (Indian number grouping, ₹/Rs., Hindi month names).
* Hindi agreement: each pool only holds items interchangeable in its slot (e.g. `obj_f` = feminine singular).
* The same slot never repeats inside one sentence.
* `buildPassage()` — mixes generated + bank sentences, difficulty filter (easy/medium/hard), never repeats a sentence within a passage, seeded mode for the daily challenge and phone hand-off.

## No-repeat tracker — `src/lib/client/seen.ts`
Ring buffer of ~4,000 sentence hashes in localStorage; the generator skips seen sentences.

## Quality gates
* `validateDevanagari()` (`src/lib/shared/hindi/validate.ts`) — NFC, matra order, double matras, stray halant/nukta, mixed script, absurd word length. Used for generated text, AI batches and admin uploads.
* Unit tests: `tests/content.test.ts`.

## Admin passages
`Passage` model (`passages` collection). Admin → *Passages & current affairs*: generate batches (AI or generator) → pending → approve; add monthly current-affairs passages with quiz facts. Approved exam passages are mixed into exam attempts (`useApprovedPassages`).
