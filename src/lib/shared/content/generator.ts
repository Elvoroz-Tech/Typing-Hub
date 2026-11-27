/**
 * No-AI passage generator.
 *
 * Expands the template grammars in src/data/content/grammar-*.ts into
 * natural sentences, mixes them with the hand-written sentence banks and
 * assembles exam-length passages. Combined with the "seen" tracker the same
 * sentence practically never repeats for a user.
 *
 * Pure + deterministic for a given seed (daily challenge, phone hand-off).
 */

import { EN_GRAMMARS, EN_SHARED, type StyleGrammar, type Pools } from "@/data/content/grammar-en";
import { HI_GRAMMARS, HI_SHARED } from "@/data/content/grammar-hi";
import { EN_BY_STYLE, HI_BY_STYLE } from "@/data/content/passages";
import { EXTRA_EN_BY_STYLE, EXTRA_HI_BY_STYLE } from "@/data/content/sentences-extra";

export type GenStyle = "official" | "legal" | "general" | "news" | "data" | "medical" | "customer" | "software";
export type GenLang = "english" | "hindi";
export type Difficulty = "easy" | "medium" | "hard";

// ── Seen-sentence store (pluggable; the browser registers a localStorage one) ──
export interface SeenStore {
  has(hash: number): boolean;
  add(hash: number): void;
}
let seenStore: SeenStore | null = null;
export const setSeenStore = (s: SeenStore | null) => {
  seenStore = s;
};

export const hashText = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

// ── Number / date helpers ──────────────────────────────────────────────────
const pick = <T,>(arr: readonly T[], rand: () => number): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number, rand: () => number) => min + Math.floor(rand() * (max - min + 1));

/** Indian digit grouping: 1234567 → 12,34,567 */
export function inr(n: number): string {
  const s = String(Math.round(n));
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${last3}`;
}

const EN_MONTHS = EN_SHARED.month!;
const HI_MONTHS = HI_SHARED.month!;

function builtin(name: string, lang: GenLang, rand: () => number): string | null {
  const hi = lang === "hindi";
  switch (name) {
    case "date": {
      const d = int(1, 28, rand);
      const m = int(0, 11, rand);
      const y = int(2024, 2027, rand);
      if (rand() < 0.3) return `${String(d).padStart(2, "0")}.${String(m + 1).padStart(2, "0")}.${y}`;
      return `${d} ${hi ? HI_MONTHS[m] : EN_MONTHS[m]} ${y}`;
    }
    case "num":
      return String(int(101, 9999, rand));
    case "count":
      return String(int(2, 48, rand));
    case "days":
      return String(pick([7, 10, 15, 21, 30, 45, 60], rand));
    case "year":
      return String(int(2018, 2027, rand));
    case "fy": {
      const y = int(2022, 2027, rand);
      return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
    }
    case "pct": {
      const v = rand() < 0.4 ? `${int(1, 49, rand)}.${int(1, 9, rand)}` : String(int(2, 85, rand));
      return hi ? `${v} प्रतिशत` : `${v}%`;
    }
    case "amt": {
      const r = rand();
      if (r < 0.35) return hi ? `₹ ${inr(int(150, 99999, rand))}` : `Rs. ${inr(int(150, 99999, rand))}`;
      if (r < 0.7) return hi ? `${int(2, 95, rand)} लाख रुपये` : `Rs. ${int(2, 95, rand)} lakh`;
      if (r < 0.85) return hi ? `${int(2, 900, rand)} करोड़ रुपये` : `Rs. ${int(2, 900, rand)} crore`;
      return hi ? `₹ ${inr(int(1000, 9999999, rand))}` : `₹${inr(int(1000, 9999999, rand))}`;
    }
    case "time": {
      const h = int(9, 17, rand);
      const mm = pick(["00", "15", "30", "45"], rand);
      if (hi) return `${h > 12 ? h - 12 : h}:${mm}`;
      return `${h > 12 ? h - 12 : h}:${mm} ${h >= 12 ? "p.m." : "a.m."}`;
    }
    case "phone":
      return rand() < 0.5 ? `1800-${int(100, 999, rand)}-${int(1000, 9999, rand)}` : `${int(6, 9, rand)}${int(100000000, 999999999, rand)}`;
    case "pin":
      return String(int(110001, 855999, rand));
    case "ref": {
      const n = int(1, 99, rand);
      const y = int(2024, 2027, rand);
      return pick([`F.No. A-${int(10000, 99999, rand)}/${n}/${y}-Estt.`, `${int(100, 999, rand)}/${y}`, `${int(1, 9, rand)}/${n}/${y}-Admn.`, `REF${y}${int(10000, 99999, rand)}`], rand);
    }
    default:
      return null;
  }
}

function caseOf(s: string, mod: string | undefined) {
  if (mod === "upper") return s.toUpperCase();
  if (mod === "cap") return s.charAt(0).toUpperCase() + s.slice(1);
  if (mod === "lower") return s.charAt(0).toLowerCase() + s.slice(1);
  return s;
}

/** Expand one template (recursive, depth-limited). */
export function expand(template: string, pools: Pools, lang: GenLang, rand: () => number, depth = 0, used: Map<string, Set<string>> = new Map()): string {
  return template.replace(/\{(\w+)(?:\|(cap|lower|upper))?\}/g, (_m, name: string, mod?: string) => {
    const b = builtin(name, lang, rand);
    if (b !== null) return b;
    const pool = pools[name];
    if (!pool || !pool.length) return name;
    // Never repeat the same choice for the same slot inside one sentence ("A or A").
    const seen = used.get(name) || new Set<string>();
    let v = pick(pool, rand);
    for (let k = 0; k < 4 && seen.has(v) && pool.length > 1; k++) v = pick(pool, rand);
    seen.add(v);
    used.set(name, seen);
    return caseOf(depth < 4 && v.includes("{") ? expand(v, pools, lang, rand, depth + 1, used) : v, mod);
  });
}

function grammarFor(style: GenStyle, lang: GenLang): { g: StyleGrammar; pools: Pools } {
  if (lang === "hindi") {
    const g = (HI_GRAMMARS as Record<string, StyleGrammar>)[style] || HI_GRAMMARS.general;
    return { g, pools: { ...HI_SHARED, ...g.pools } };
  }
  const g = (EN_GRAMMARS as Record<string, StyleGrammar>)[style] || EN_GRAMMARS.general;
  return { g, pools: { ...EN_SHARED, ...g.pools } };
}

export function generateSentence(style: GenStyle, lang: GenLang, rand: () => number = Math.random): string {
  const { g, pools } = grammarFor(style, lang);
  return expand(pick(g.templates, rand), pools, lang, rand).replace(/\s+/g, " ").trim();
}

function staticBank(style: GenStyle, lang: GenLang): readonly string[] {
  if (lang === "hindi") {
    const key = (["official", "legal", "general", "news", "data"].includes(style) ? style : "general") as keyof typeof HI_BY_STYLE;
    return [...HI_BY_STYLE[key], ...(EXTRA_HI_BY_STYLE[style] || [])];
  }
  const key = (["official", "legal", "general", "news", "data"].includes(style) ? style : "general") as keyof typeof EN_BY_STYLE;
  const base = ["official", "legal", "general", "news", "data"].includes(style) ? EN_BY_STYLE[key] : [];
  return [...base, ...(EXTRA_EN_BY_STYLE[style] || [])];
}

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
const digitCount = (s: string) => (s.match(/\d/g) || []).length;

function fitsDifficulty(s: string, d: Difficulty) {
  const w = wordCount(s);
  if (d === "easy") return w <= 16 && digitCount(s) <= 4;
  if (d === "hard") return w >= 10;
  return true;
}

export interface PassageOptions {
  style: GenStyle;
  language: GenLang;
  words: number;
  seed?: number;
  difficulty?: Difficulty;
  /** Share of hand-written bank sentences (rest are generated). Default 0.3. */
  staticShare?: number;
  /** Ignore the user's seen-history (daily challenge, shared passages). */
  ignoreSeen?: boolean;
}

/** Seeded PRNG (mulberry32). */
export function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildPassage(o: PassageOptions): string {
  const rand = o.seed != null ? rngFrom(o.seed) : Math.random;
  const diff = o.difficulty || "medium";
  const bank = staticBank(o.style, o.language).filter((s) => fitsDifficulty(s, diff));
  const share = bank.length ? o.staticShare ?? 0.3 : 0;
  const useSeen = !o.ignoreSeen && o.seed == null && seenStore;
  const out: string[] = [];
  const used = new Set<number>();
  let count = 0;
  let guard = 0;
  while (count < o.words && guard++ < o.words * 8 + 200) {
    const s = rand() < share ? pick(bank, rand) : generateSentence(o.style, o.language, rand);
    if (!fitsDifficulty(s, diff) && guard < o.words * 4) continue;
    const h = hashText(s);
    if (used.has(h)) continue;
    if (useSeen && seenStore!.has(h) && guard < o.words * 6) continue;
    used.add(h);
    out.push(s);
    count += wordCount(s);
  }
  if (useSeen) for (const h of used) seenStore!.add(h);
  return out.join(" ");
}

/** Rough count of distinct sentences the grammar can produce (shown in docs/admin). */
export function grammarSize(style: GenStyle, lang: GenLang): number {
  const { g, pools } = grammarFor(style, lang);
  const slotSize = (name: string): number => {
    if (["date"].includes(name)) return 1300;
    if (["num", "amt", "ref", "phone", "pin"].includes(name)) return 5000;
    if (["count", "pct", "year", "time", "fy", "days"].includes(name)) return 30;
    return pools[name]?.length || 1;
  };
  let total = 0;
  for (const t of g.templates) {
    let n = 1;
    for (const m of t.matchAll(/\{(\w+)/g)) n *= slotSize(m[1]!);
    total += n;
  }
  return total;
}
