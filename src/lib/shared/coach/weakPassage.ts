/**
 * Weak-spot passage — the no-AI version (primary path without an API key).
 *
 * Generates a large pool of candidate sentences (grammar + hand-written
 * banks), scores each one by how densely it contains the user's weak keys,
 * weak bigrams and confusion pairs, then builds a passage that is ~60%
 * high-scoring sentences and ~40% normal ones — so it still reads like an
 * exam passage while drilling the weak spots. Caps/punctuation weaknesses
 * pull in sentences with more capitals/punctuation.
 */

import { generateSentence, hashText, type GenStyle } from "@/lib/shared/content/generator";

export interface WeakInput {
  lang: "english" | "hindi";
  weakKeys: string[];
  /** "e→r" style pairs. */
  confusions?: string[];
  words: number;
  style?: GenStyle;
  focusCaps?: boolean;
  focusPunct?: boolean;
}

function bigramsOf(keys: string[], confusions: string[]): string[] {
  const out: string[] = [];
  for (const c of confusions) {
    const [a, b] = c.split("→");
    if (a && b && a !== "␣" && b !== "␣") out.push(`${a}${b}`, `${b}${a}`);
  }
  for (let i = 0; i < keys.length; i++) for (let j = 0; j < keys.length; j++) if (i !== j) out.push(`${keys[i]}${keys[j]}`);
  return out.slice(0, 40);
}

export function scoreSentence(s: string, weak: Set<string>, bigrams: string[], o: Pick<WeakInput, "focusCaps" | "focusPunct" | "lang">): number {
  const chars = [...(o.lang === "english" ? s.toLowerCase() : s)];
  if (!chars.length) return 0;
  let hits = 0;
  for (const c of chars) if (weak.has(c)) hits++;
  let bi = 0;
  const low = o.lang === "english" ? s.toLowerCase() : s;
  for (const b of bigrams) if (low.includes(b)) bi++;
  let extra = 0;
  if (o.focusCaps) extra += (s.match(/[A-Z]/g) || []).length * 0.6;
  if (o.focusPunct) extra += (s.match(/[,.;:()'"।-]/g) || []).length * 0.6;
  return (hits + bi * 2 + extra) / chars.length;
}

export function weakPassage(i: WeakInput): string {
  const style: GenStyle = i.style || (i.lang === "hindi" ? "official" : "general");
  const weak = new Set(i.weakKeys.map((k) => (i.lang === "english" ? k.toLowerCase() : k)).filter((k) => k && k !== "␣"));
  const bigrams = bigramsOf([...weak], i.confusions || []);
  const target = Math.max(20, i.words);
  // Mix styles for variety: the user's style, plus general and official.
  const styles: GenStyle[] = Array.from(new Set([style, "general", "official"]));
  const pool: { s: string; score: number }[] = [];
  const seen = new Set<number>();
  const want = Math.ceil(target / 12) * 7;
  for (let k = 0; k < want * 2 && pool.length < want; k++) {
    const s = generateSentence(styles[k % styles.length]!, i.lang);
    const h = hashText(s);
    if (seen.has(h)) continue;
    seen.add(h);
    pool.push({ s, score: scoreSentence(s, weak, bigrams, i) });
  }
  const byScore = [...pool].sort((a, b) => b.score - a.score);
  const strong = byScore.slice(0, Math.ceil(pool.length * 0.35));
  const normal = byScore.slice(Math.ceil(pool.length * 0.35));
  const out: string[] = [];
  let n = 0;
  let si = 0;
  let ni = 0;
  while (n < target && (si < strong.length || ni < normal.length)) {
    // 3 weak-focused sentences for every 2 normal ones (≈60/40).
    const takeStrong = (out.length % 5) < 3 ? si < strong.length : ni >= normal.length;
    const pick = takeStrong ? strong[si++] : normal[ni++];
    if (!pick) break;
    out.push(pick.s);
    n += pick.s.split(/\s+/).length;
  }
  return out.join(" ");
}

/** Average weakness density of a passage (used in tests and the admin quality check). */
export function weaknessDensity(text: string, weakKeys: string[], lang: "english" | "hindi"): number {
  const weak = new Set(weakKeys.map((k) => (lang === "english" ? k.toLowerCase() : k)));
  const chars = [...(lang === "english" ? text.toLowerCase() : text)];
  return chars.length ? chars.filter((c) => weak.has(c)).length / chars.length : 0;
}
