import { test } from "node:test";
import assert from "node:assert/strict";
import { WordDeck, paceOf, PACES } from "../src/components/games/core/deck";
import { gameWords } from "../src/lib/shared/textgen";

test("deck deals every word once before any repeat", () => {
  const words = Array.from({ length: 50 }, (_, i) => `w${i}`);
  const d = new WordDeck(words);
  const seen = new Set<string>();
  for (let i = 0; i < 50; i++) seen.add(d.next()!);
  assert.equal(seen.size, 50);
});

test("recent memory blocks immediate repeats across reshuffles", () => {
  const d = new WordDeck(["a1", "b2", "c3", "d4", "e5", "f6", "g7", "h8", "i9", "j10"]);
  const seq = Array.from({ length: 200 }, () => d.next()!);
  // memory = 60% of 10 = 6 → any word reappears at least 6 picks later
  for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < Math.min(seq.length, i + 7); j++) assert.notEqual(seq[i], seq[j], `repeat at ${i}/${j}`);
});

test("filters are honoured and never dead-end", () => {
  const d = new WordDeck(["apple", "ant", "bear", "cat", "dog"]);
  for (let i = 0; i < 20; i++) {
    const w = d.next((x) => x[0] !== "a");
    assert.ok(w && w[0] !== "a");
  }
  assert.equal(d.next((x) => x === "zebra"), null);
  assert.equal(new Set(d.many(4)).size, 4);
});

test("game vocabularies are large enough to avoid repetition", () => {
  assert.ok(gameWords({ language: "english" }).length > 800);
  assert.ok(gameWords({ language: "english", style: "data" }).length > 800);
  assert.ok(gameWords({ language: "hindi" }).length > 400);
});

test("pace presets", () => {
  assert.equal(PACES.length, 4);
  assert.equal(paceOf(undefined).id, "normal");
  assert.ok(paceOf("turbo").spawn < paceOf("relaxed").spawn);
});
