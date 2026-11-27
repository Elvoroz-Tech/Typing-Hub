import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPassage, generateSentence, grammarSize, hashText, setSeenStore } from "@/lib/shared/content/generator";
import { validateDevanagari } from "@/lib/shared/hindi/validate";
import { generateText, examPassage, CONTENT_MODES } from "@/lib/shared/textgen";
import { TYPING_LANGS } from "@/lib/shared/languages";

const STYLES = ["official", "legal", "general", "data", "medical", "customer", "software"] as const;

test("no unresolved {slots} in any generated sentence", () => {
  for (let i = 0; i < 400; i++) {
    for (const st of STYLES) assert.doesNotMatch(generateSentence(st, "english"), /[{}]/, st);
    for (const st of ["official", "legal", "general", "medical"] as const) assert.doesNotMatch(generateSentence(st, "hindi"), /[{}]/, st);
  }
});

test("seeded passages are reproducible (daily challenge, phone hand-off)", () => {
  assert.equal(buildPassage({ style: "official", language: "english", words: 80, seed: 42 }), buildPassage({ style: "official", language: "english", words: 80, seed: 42 }));
  assert.notEqual(buildPassage({ style: "official", language: "english", words: 80, seed: 42 }), buildPassage({ style: "official", language: "english", words: 80, seed: 43 }));
});

test("a passage never repeats a sentence, and the seen-store avoids old ones", () => {
  const seen = new Set<number>();
  setSeenStore({ has: (h) => seen.has(h), add: (h) => void seen.add(h) });
  const a = buildPassage({ style: "official", language: "english", words: 300 });
  // Split on sentence ends that are followed by a capital (abbreviations like "Rs." / "No." stay inside).
  const split = (t: string) => t.split(/(?<=[.!?])\s+(?=[A-Z])/).filter((x) => x.length > 40);
  const sents = split(a);
  assert.equal(new Set(sents.map((s) => hashText(s.trim()))).size, sents.length);
  const b = buildPassage({ style: "official", language: "english", words: 300 });
  const overlap = split(b).filter((s) => sents.includes(s)).length;
  assert.ok(overlap <= 2, `overlap ${overlap}`);
  setSeenStore(null);
});

test("grammars are large enough to avoid repeats", () => {
  assert.ok(grammarSize("official", "english") > 1e8);
  assert.ok(grammarSize("legal", "english") > 1e5);
  assert.ok(grammarSize("official", "hindi") > 1e8);
});

test("generated Hindi passes the Devanagari validator", () => {
  for (let i = 0; i < 200; i++) for (const st of ["official", "legal", "general", "medical"] as const) {
    const p = buildPassage({ style: st, language: "hindi", words: 60 });
    assert.ok(validateDevanagari(p, { minShare: 0.7 }).ok, p.slice(0, 120));
  }
});

test("every language × content mode produces text", () => {
  for (const lang of TYPING_LANGS) {
    for (const m of CONTENT_MODES) {
      if (lang !== "english" && !m.hindi) continue;
      const t = generateText({ mode: m.id, language: lang, targetWords: 30 });
      assert.ok(t.trim().split(/\s+/).length >= 10, `${lang}/${m.id}`);
    }
    assert.ok(examPassage("official", lang, 50).length > 50, lang);
  }
});
