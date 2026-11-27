/**
 * Content quality check — run with `npm run content:check`.
 * Generates thousands of sentences/passages and reports: unresolved slots,
 * duplicates in the static banks, Devanagari problems, grammar sizes.
 * Exit code 1 if anything is broken.
 */
import { EN_BY_STYLE, HI_BY_STYLE } from "@/data/content/passages";
import { EXTRA_EN_BY_STYLE, EXTRA_HI_BY_STYLE } from "@/data/content/sentences-extra";
import { REGIONAL } from "@/data/content/regional";
import { GK_PASSAGES } from "@/data/content/gk";
import { generateSentence, grammarSize, buildPassage, type GenStyle } from "@/lib/shared/content/generator";
import { validateDevanagari } from "@/lib/shared/hindi/validate";

let errors = 0;
const fail = (msg: string) => {
  errors++;
  console.error("✗", msg);
};

// 1. Static banks: duplicates
const banks: Record<string, readonly string[]> = {};
for (const [k, v] of Object.entries(EN_BY_STYLE)) banks[`en.${k}`] = v;
for (const [k, v] of Object.entries(HI_BY_STYLE)) banks[`hi.${k}`] = v;
for (const [k, v] of Object.entries(EXTRA_EN_BY_STYLE)) banks[`en.extra.${k}`] = v;
for (const [k, v] of Object.entries(EXTRA_HI_BY_STYLE)) banks[`hi.extra.${k}`] = v;
for (const [k, v] of Object.entries(REGIONAL)) banks[`${k}.sentences`] = v.sentences;
for (const [name, list] of Object.entries(banks)) {
  const dup = list.filter((s, i) => list.indexOf(s) !== i);
  if (dup.length && !name.endsWith(".news")) fail(`${name}: ${dup.length} duplicate sentences`);
}

// 2. Hindi static text + GK
for (const [name, list] of Object.entries(banks)) {
  if (!name.startsWith("hi.")) continue;
  for (const s of list) {
    const v = validateDevanagari(s, { minShare: 0.6 });
    if (!v.ok) fail(`${name}: "${s.slice(0, 50)}…" → ${v.problems.join(", ")}`);
  }
}
for (const g of GK_PASSAGES) {
  if (g.lang === "hindi" && !validateDevanagari(g.text, { minShare: 0.7 }).ok) fail(`GK ${g.id} failed Devanagari check`);
  for (const f of g.facts) if (f.answer < 0 || f.answer > 3 || f.options.length !== 4) fail(`GK ${g.id}: bad fact "${f.q}"`);
}

// 3. Generated sentences: unresolved slots
const EN: GenStyle[] = ["official", "legal", "general", "data", "medical", "customer", "software"];
const HI: GenStyle[] = ["official", "legal", "general", "medical"];
for (let i = 0; i < 2000; i++) {
  for (const st of EN) {
    const s = generateSentence(st, "english");
    if (/[{}]/.test(s)) fail(`en.${st}: unresolved slot in "${s}"`);
  }
  for (const st of HI) {
    const s = generateSentence(st, "hindi");
    if (/[{}]/.test(s)) fail(`hi.${st}: unresolved slot in "${s}"`);
  }
}
for (let i = 0; i < 300; i++) for (const st of HI) {
  const p = buildPassage({ style: st, language: "hindi", words: 80 });
  const v = validateDevanagari(p, { minShare: 0.7 });
  if (!v.ok) fail(`hi.${st} passage: ${v.problems.join(", ")}`);
}

// 4. Report sizes
console.log("\nDistinct sentences each grammar can produce (approx.):");
for (const st of EN) console.log(`  english ${st.padEnd(9)} ${grammarSize(st, "english").toExponential(1)}`);
for (const st of HI) console.log(`  hindi   ${st.padEnd(9)} ${grammarSize(st, "hindi").toExponential(1)}`);
console.log(`\nStatic banks: ${Object.values(banks).reduce((a, b) => a + b.length, 0)} sentences · GK passages: ${GK_PASSAGES.length}`);
console.log(errors ? `\n${errors} problem(s) found.` : "\nAll content checks passed ✓");
process.exit(errors ? 1 : 0);
