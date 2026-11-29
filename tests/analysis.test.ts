import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/lib/shared/analysis/deep";
import type { EngineResult } from "../src/hooks/useTypingEngine";

/** Build an EngineResult as if `typed` was typed one key every `gap` ms (with optional backspaces "⌫"). */
function make(text: string, keys: string, gap = 200): EngineResult {
  const timeline: [number, string | number][] = [];
  let typed = "";
  let t = 0;
  let back = 0;
  for (const k of keys) {
    t += gap;
    if (k === "⌫") {
      typed = typed.slice(0, -1);
      timeline.push([t, -1]);
      back++;
    } else {
      typed += k;
      timeline.push([t, k]);
    }
  }
  let ok = 0;
  let bad = 0;
  for (let i = 0; i < typed.length; i++) typed[i] === text[i] ? ok++ : bad++;
  const sec = t / 1000;
  return {
    wpm: ok / 5 / (sec / 60),
    rawWpm: typed.length / 5 / (sec / 60),
    accuracy: Math.round((ok / Math.max(1, typed.length)) * 1000) / 10,
    consistency: 80,
    correctChars: ok,
    errorChars: bad,
    totalKeystrokes: keys.length,
    errorKeystrokes: bad,
    backspaces: back,
    elapsedSec: sec,
    typed,
    text,
    samples: [],
    problemKeys: {},
    confusions: {},
    timeline,
  } as EngineResult;
}

test("a perfect run has no mistakes and every word is ok", () => {
  const text = "the quick brown fox";
  const a = analyze(make(text, text));
  assert.equal(a.words.length, 4);
  assert.ok(a.words.every((w) => w.ok));
  assert.equal(Object.values(a.mistakes).reduce((x, y) => x + y, 0), 0);
  assert.ok(a.seconds.length >= 3, "per-second series exists");
});

test("classifies spelling, capital and punctuation mistakes per word", () => {
  const text = "Hello world, dear friend";
  const typed = "hello world. dear frient";
  const a = analyze(make(text, typed));
  const byWord = Object.fromEntries(a.words.map((w) => [w.target, w]));
  assert.equal(byWord["Hello"]!.type, "capital");
  assert.equal(byWord["world,"]!.type, "punctuation");
  assert.equal(byWord["dear"]!.ok, true);
  assert.equal(byWord["friend"]!.type, "spelling");
  assert.equal(a.mistakes.capital, 1);
  assert.equal(a.mistakes.punctuation, 1);
  assert.equal(a.mistakes.spelling, 1);
});

test("corrections are counted and the fixed word is ok", () => {
  const text = "cat dog";
  const a = analyze(make(text, "cax⌫t dog"));
  assert.ok(a.words.every((w) => w.ok), "corrected word counts as right");
  assert.equal(a.seconds.reduce((s, p) => s + p.corrections, 0), 1);
});

test("keys with errors are reported with accuracy and a finger", () => {
  const text = "aaaa ssss";
  const a = analyze(make(text, "aaqa ssss"));
  const k = a.keys.find((x) => x.key === "a");
  assert.ok(k, "key a present");
  assert.equal(k!.errors, 1);
  assert.ok(k!.accuracy < 100);
  assert.ok(k!.finger, "finger is known");
});

test("skills are 0–100 and the flow adds up", () => {
  const text = "practice makes perfect every single day";
  const a = analyze(make(text, "practice makes perfekt every singel day", 150));
  for (const s of a.skills) assert.ok(s.value >= 0 && s.value <= 100, `${s.id} in range`);
  assert.ok(a.flow.net <= a.flow.gross + 0.01);
  assert.ok(Math.abs(a.flow.gross - a.flow.errorPenalty - a.flow.net) < 1.01);
});

test("never throws on empty or unfinished results", () => {
  assert.doesNotThrow(() => analyze(make("hello world", "")));
  assert.doesNotThrow(() => analyze(make("hello world", "hel")));
  const r = make("hello", "hello");
  delete (r as { timeline?: unknown }).timeline;
  assert.doesNotThrow(() => analyze(r));
});
