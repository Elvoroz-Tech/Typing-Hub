import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyCheck, feed, report, REQUIRED_CODES } from "@/lib/shared/keyboardCheck";
import { tenKeyScore, tenKeyEntries } from "@/lib/shared/tenkey";
import { readiness, type ExamAttempt } from "@/lib/shared/readiness";
import { buildPlan } from "@/lib/shared/coach/plan";
import { coachTips, COACH_RULE_COUNT } from "@/lib/shared/coach/coach";
import { weakPassage, weaknessDensity } from "@/lib/shared/coach/weakPassage";
import { buildPassage } from "@/lib/shared/content/generator";

test("keyboard check finds chatter, stuck keys, caps lock and double spaces", () => {
  const s = emptyCheck();
  feed(s, { type: "down", code: "Space", key: " ", t: 100, repeat: false });
  feed(s, { type: "down", code: "Space", key: " ", t: 110, repeat: false }); // chatter (10 ms, no keyup)
  feed(s, { type: "up", code: "Space", key: " ", t: 150, repeat: false });
  for (let i = 0; i < 30; i++) feed(s, { type: "down", code: "KeyE", key: "e", t: 200 + i * 30, repeat: i > 0 });
  feed(s, { type: "down", code: "KeyA", key: "a", t: 2000, repeat: false, caps: true });
  const r = report(s, "the  quick");
  assert.deepEqual(r.chatter, ["Space"]);
  assert.deepEqual(r.stuck, ["KeyE"]);
  assert.equal(r.caps, true);
  assert.equal(r.doubleSpaces, 1);
  assert.equal(r.ok, false);
  assert.ok(r.missing.length < REQUIRED_CODES.length);
});

test("keyboard check flags a non-English input language", () => {
  const s = emptyCheck();
  feed(s, { type: "down", code: "KeyK", key: "क", t: 1, repeat: false });
  assert.equal(report(s).wrongLang, true);
});

test("10-key KPH maths", () => {
  const r = tenKeyScore({ entries: 100, correctEntries: 95, keystrokes: 600, correctKeystrokes: 570, numpadKeys: 500, rowKeys: 10, seconds: 240 });
  assert.equal(r.kph, 9000);
  assert.equal(r.netKph, 8550);
  assert.equal(r.errorRate, 5);
  assert.equal(r.usedNumpad, true);
  assert.equal(tenKeyEntries("indian", 5).length, 5);
});

test("readiness score", () => {
  const mk = (passed: boolean, i: number): ExamAttempt => ({ examId: "ssc_chsl", lang: "english", at: i, official: true, realExam: true, passed, netWpm: passed ? 38 : 31, required: 35, errorPct: 3, allowance: 7 });
  assert.equal(readiness([mk(true, 1)], "ssc_chsl", "english").level, "noData");
  const eight = [...Array.from({ length: 8 }, (_, i) => mk(true, i)), mk(false, 8), mk(false, 9)];
  const r = readiness(eight, "ssc_chsl", "english");
  assert.equal(r.level, "ready");
  assert.equal(r.passes, 8);
  assert.equal(r.speedGap, 4);
});

test("study plan covers every day up to the exam with all phases", () => {
  const p = buildPlan({ lang: "en", examId: "ssc_chsl", examName: "SSC CHSL", examSlug: "ssc-chsl-typing-test", required: 35, examDate: "2027-01-31", minutesPerDay: 45, currentWpm: 28, errorsMain: false, today: "2026-12-01" }, 200);
  assert.equal(p.daysLeft, 61);
  assert.equal(p.days.length, 61);
  assert.deepEqual(p.phases.map((x) => x.phase), ["accuracy", "speed", "stamina", "mock"]);
  assert.equal(p.days.at(-1)!.phase, "mock");
  assert.ok(p.days.every((d) => d.items.length > 0));
});

test("coach always returns tips and has 30+ rules", () => {
  assert.ok(COACH_RULE_COUNT >= 30);
  const tips = coachTips({ lang: "hi", wpm: 25, rawWpm: 30, accuracy: 88, consistency: 50, backspaces: 40, totalKeystrokes: 300, errorKeystrokes: 30, elapsedSec: 600, samples: [], problemKeys: { e: 6, r: 5 }, confusions: { "e→r": 4 }, typed: "a  b  c", exam: { required: 35, netWpm: 24, errorPct: 9, allowance: 7, passed: false, official: true, full: 10, half: 4, reasons: { omission: 5, substitution: 4, addition: 1, punctuation: 2, capitalization: 2, spelling: 4 } } });
  assert.equal(tips.length, 3);
  assert.equal(tips[0]!.id, "overLimit");
  assert.ok(/[ऀ-ॿ]/.test(tips[0]!.title));
});

test("weak-key passage is denser in weak keys than a normal passage", () => {
  const keys = ["q", "z", "x", "v"];
  let w = 0;
  let n = 0;
  for (let i = 0; i < 5; i++) {
    w += weaknessDensity(weakPassage({ lang: "english", weakKeys: keys, words: 100 }), keys, "english");
    n += weaknessDensity(buildPassage({ style: "general", language: "english", words: 100 }), keys, "english");
  }
  assert.ok(w > n * 1.3, `${w} vs ${n}`);
});
