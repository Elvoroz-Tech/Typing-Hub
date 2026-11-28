import { test } from "node:test";
import assert from "node:assert/strict";
import { editDistance, normalize } from "../src/lib/shared/search";
import { searchSite } from "../src/data/nav";

const top = (q: string) => searchSite(q, 5).hits.map((h) => h.item.title);
const has = (q: string, re: RegExp) => assert.ok(top(q).some((t) => re.test(t)), `"${q}" → ${top(q).join(" | ")}`);

test("normalize + edit distance", () => {
  assert.equal(normalize("  High-Court  (Clerk) "), "high court clerk");
  assert.equal(normalize("हिंदी टाइपिंग"), "हिंदी टाइपिंग");
  assert.equal(editDistance("chls", "chsl"), 1); // transposition
  assert.equal(editDistance("typng", "typing"), 1);
  assert.ok(editDistance("abc", "xyzxyz", 2) > 2);
});

test("exact and short-form queries", () => {
  has("ssc chsl", /SSC CHSL/);
  has("rrb ntpc", /RRB NTPC/);
  has("hc", /High Court/);
  has("deo", /DEO/);
  has("cpct", /CPCT/);
});

test("typos, missing letters and glued words", () => {
  has("chls", /CHSL/);
  has("hgih court", /High Court/);
  has("highcourt", /High Court/);
  has("sscchsl", /SSC CHSL/);
  has("kybrd check", /Keyboard check/);
  has("stno", /Steno/);
  has("dlehi polise", /Delhi Police/);
  has("word invasoin", /Word Invasion/);
});

test("Hindi and mixed queries", () => {
  has("हिंदी", /Hindi/);
  has("hndi", /Hindi/);
  has("dark mode", /Accessibility/);
});

test("corrections are reported, real words are never 'corrected'", () => {
  assert.equal(searchSite("chls").corrected, "chsl");
  assert.equal(searchSite("hindi typing").corrected, null);
});

test("nothing found → empty hits, never throws", () => {
  const r = searchSite("qqqqzzzz");
  assert.equal(r.hits.length, 0);
  assert.ok(Array.isArray(r.suggestions));
  assert.equal(searchSite("   ").hits.length, 0);
});
