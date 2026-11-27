import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyWords, scoreExam, verdictFor } from "@/lib/shared/scoring";
import { allowanceFor, sscSplit, hasCategorySplit } from "@/lib/shared/categories";
import { scoreSteno } from "@/lib/shared/steno";
import { explainMistake } from "@/lib/shared/coach/explain";

test("word classification carries rule ids", () => {
  const w = classifyWords("The office is closd on monday", "The office is closed on Monday.");
  const rules = w.review.map((r) => r.rule);
  assert.deepEqual(rules, ["ok", "ok", "ok", "spelling", "ok", "capitalization"]);
  assert.equal(w.full, 0);
  assert.equal(w.half, 1);
});

test("omission and addition are full mistakes", () => {
  const w = classifyWords("The is closed today today", "The office is closed today");
  assert.equal(w.reasons.omission, 1);
  assert.equal(w.reasons.addition, 1);
  assert.equal(w.full, 2);
});

test("category-wise verdict (SSC 7% / 10%)", () => {
  const exam = { errorAllowancePct: 7, allowanceByCategory: sscSplit(7, 10) };
  assert.equal(allowanceFor(exam, "UR"), 7);
  assert.equal(allowanceFor(exam, "OBC"), 10);
  assert.equal(allowanceFor(exam, null), 7);
  assert.ok(hasCategorySplit(exam));
  // 100 words typed, 8 full mistakes → 8% error, fast enough.
  const target = Array.from({ length: 100 }, (_, i) => `word${i}`).join(" ");
  const typed = target.split(" ").map((w, i) => (i < 8 ? "zzzz" : w)).join(" ");
  const s = scoreExam({ model: "ssc-word", typed, target, elapsedSec: 60, requiredWpm: 30, errorAllowancePct: 7, charAccuracy: 95 });
  assert.equal(s.errorPct, 8);
  assert.equal(s.passed, false);
  assert.equal(verdictFor(s, 10), true); // passes for reserved categories
  assert.equal(s.detail.speedOk, true);
});

test("steno counts untyped words as omissions", () => {
  const s = scoreSteno("one two three", "one two three four five six seven eight nine ten", 7);
  assert.equal(s.untyped, 7);
  assert.equal(s.errorPct, 70);
  assert.equal(s.passed, false);
});

test("mistake explainer gives text for every rule, in both languages", () => {
  for (const rule of ["omission", "addition", "substitution", "punctuation", "capitalization", "spelling"] as const) {
    for (const lang of ["en", "hi"] as const) {
      const e = explainMistake({ target: "Office", typed: "office", verdict: "half", rule }, "ssc-word", lang);
      assert.ok(e && e.title && e.why && e.rule && e.tip && e.cost, `${rule}/${lang}`);
    }
  }
  assert.equal(explainMistake({ target: "a", typed: "a", verdict: "ok", rule: "ok" }, "ssc-word"), null);
});
