# 21 · AI system (optional) and its non-AI fallbacks

AI is **optional**. With no key the site is complete: every AI feature has a deterministic fallback that is the *primary* experience. AI only rewords or adds variety.

## How the key check works (fast)
* **Server:** `src/lib/server/ai/config.ts` reads `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` **once at process start** and freezes `aiConfig`. Env vars only change with a redeploy, so this is always correct and costs nothing per request. No key → `mode: "fallback"` → `runAI()` returns the fallback immediately (no DB, no network).
* **Browser:** `next.config.ts` sets `NEXT_PUBLIC_AI_AVAILABLE=0|1` at **build time**. When `0`, `withAI()` (`src/lib/client/ai.ts`) runs the fallback locally and never calls the API.
* **Key exists but fails** (invalid, out of credit, rate limited, timeouts): a **circuit breaker** (`breaker.ts`) pauses that provider (auth 24 h, quota 6 h doubling, others minutes), mirrored to Mongo (`ai_state`) so all instances skip it. The browser also stops asking for the rest of the tab session when the server reports it had to fall back.

## Order and safety rails — `runAI()` in `src/lib/server/ai/index.ts`
1. No key → fallback. 2. Cached answer (Mongo, TTL `AI_CACHE_TTL_HOURS`) → return. 3. Per-user limit (`AI_RATE_*`) → fallback. 4. Site budget per day (`AI_DAILY_BUDGET`) → fallback. 5. Claude → OpenAI, each with a hard timeout (`AI_TIMEOUT_MS`), JSON extraction, **zod schema validation** and a per-feature `accept()` quality check → otherwise next provider → fallback.

It always resolves with a usable result.

## Features
| Feature | Endpoint | Fallback (primary path) | AI adds |
|---|---|---|---|
| Weak-key passages | `POST /api/ai/weak-passage` | `coach/weakPassage.ts` — scores a large pool of generated sentences by density of weak keys, bigrams, confusion pairs; ~60% weak-focused / 40% normal | Natural passage built around the keys (rejected unless it's at least as dense as the fallback) |
| Coach (next 3 steps) | `POST /api/ai/coach` | `coach/coach.ts` — 33 rules, top 3 by impact, with drill links, English/Hindi | Friendlier wording of the same tips (same ids, same order) |
| Mistake explainer | `POST /api/ai/explain` | `coach/explain.ts` — rule-id → explanation + exam-model cost | Friendlier wording; never changes the score |
| Study plan | `POST /api/ai/plan` | `coach/plan.ts` — phases sized to days left & minutes/day | Reworded titles/summary; rejected if any date, minute or link changes |
| Passage batches (admin) | `POST /api/admin/ai/generate` | Template generator | Original passages saved as **pending** for admin approval; users only ever read approved passages from the DB |

Only compact facts are sent to providers (never the user's full typed text or personal data).

## Admin
Admin → **AI status**: mode, providers + models, breaker state, today's calls vs budget, cache stats, per-user limits, "Reset paused providers" (after topping up credit).

## Adding a new AI feature
1. Write the fallback in `src/lib/shared/...` (pure, works in browser + server).
2. Add input schema + `DEFS` entry in `src/lib/server/ai/features.ts` (prompt, output schema, `accept`).
3. Add the id to `AI_FEATURES` and a default limit in `src/lib/shared/ai/features.ts` (+ `AI_RATE_<ID>` in `.env.example`).
4. Call `withAI("<id>", input, fallback)` in the UI.
