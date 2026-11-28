import { test } from "node:test";
import assert from "node:assert/strict";

// Make sure no key leaks in from the developer's shell.
delete process.env.ANTHROPIC_API_KEY;
delete process.env.CLAUDE_API_KEY;
delete process.env.OPENAI_API_KEY;

test("without keys the AI system is fallback-only and never touches the network", async () => {
  let fetches = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (...a: Parameters<typeof fetch>) => {
    fetches++;
    return realFetch(...a);
  }) as typeof fetch;
  const { runAI, aiEnabled, aiConfig } = await import("@/lib/server/ai");
  const { z } = await import("zod");
  assert.equal(aiEnabled(), false);
  assert.equal(aiConfig.mode, "fallback");
  const t0 = performance.now();
  const r = await runAI({ feature: "coach", input: { x: 1 }, actor: { key: "u:test", ip: "1.2.3.4" }, system: "s", prompt: () => "p", schema: z.object({ ok: z.boolean() }), fallback: () => ({ ok: true }) });
  assert.deepEqual(r, { data: { ok: true }, source: "fallback", reason: "no-key" });
  assert.ok(performance.now() - t0 < 50, "fallback must be instant");
  assert.equal(fetches, 0);
  globalThis.fetch = realFetch;
});

test("JSON is extracted from fenced / chatty model replies", async () => {
  const { extractJson } = await import("@/lib/server/ai/providers");
  assert.deepEqual(extractJson('Sure! ```json\n{"a": [1, "x}"]}\n``` hope it helps'), { a: [1, "x}"] });
  assert.deepEqual(extractJson('{"tips":[{"id":"a"}]} trailing'), { tips: [{ id: "a" }] });
  assert.throws(() => extractJson("no json here"));
});

test("every AI feature has a working fallback with the right shape", async () => {
  const { DEFS } = await import("@/lib/server/ai/features");
  const weak = (await DEFS["weak-passage"].fallback({ lang: "english", weakKeys: ["q", "z"], words: 60 })) as { text: string };
  assert.ok(weak.text.length > 100);
  const coach = (await DEFS.coach.fallback({ lang: "en", wpm: 30, rawWpm: 33, accuracy: 85, consistency: 70, backspaces: 40, totalKeystrokes: 900, errorKeystrokes: 90, elapsedSec: 120, samples: [], problemKeys: { q: 5 }, confusions: { "e→r": 4 }, doubleSpaces: 2 })) as { tips: { id: string }[] };
  assert.ok(coach.tips.length >= 1 && coach.tips.length <= 3);
  const ex = (await DEFS.explain.fallback({ item: { target: "A", typed: "a", verdict: "half", rule: "capitalization" }, model: "ssc-word", lang: "hi" })) as { title: string };
  assert.ok(ex.title);
  const plan = (await DEFS.plan.fallback({ lang: "en", examId: (await import("@/data/exams")).EXAMS[0]!.id, examDate: null, minutesPerDay: 30, currentWpm: 20, errorsMain: false })) as { days: unknown[] };
  assert.ok(plan.days.length > 0);
});
