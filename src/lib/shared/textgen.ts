import bank from "@/data/content/legacy-bank.json";
import { EN_BY_STYLE, HI_BY_STYLE, HI_WORDS } from "@/data/content/passages";
import { EN_COMMON_1000, EN_EXAM_VOCAB } from "@/data/content/words-en";
import { HI_COMMON, HI_OFFICIAL_VOCAB, HI_CONJUNCT } from "@/data/content/words-hi";
import { buildPassage, rngFrom, type Difficulty, type GenStyle } from "@/lib/shared/content/generator";
import { REGIONAL } from "@/data/content/regional";
import { GK_PASSAGES, type GkPassage } from "@/data/content/gk";

/** Admin current-affairs passages fetched by the browser are added here (optional). */
let extraGk: GkPassage[] = [];
export const setExtraGk = (p: GkPassage[]) => {
  extraGk = p;
};
export const allGk = (lang: "english" | "hindi") => [...extraGk.filter((p) => p.lang === lang), ...GK_PASSAGES.filter((p) => p.lang === lang)];

/** GK passages back-to-back (current affairs first, then the static bank, shuffled). */
export function gkText(lang: "english" | "hindi", words: number, rand: () => number = Math.random): string {
  const cur = extraGk.filter((p) => p.lang === lang);
  const pool = [...cur, ...shuffle(GK_PASSAGES.filter((p) => p.lang === lang), rand)];
  const out: string[] = [];
  let n = 0;
  for (let i = 0; n < words && i < pool.length * 3; i++) {
    const p = pool[i % pool.length]!;
    out.push(p.text);
    n += p.text.split(/\s+/).length;
  }
  return out.join(" ");
}
import type { TypingLang } from "@/lib/shared/languages";

type RegionalLang = keyof typeof REGIONAL;
const isRegional = (l: string): l is RegionalLang => l in REGIONAL;

/** Regional languages: shuffled sentences (passages) or words from the banks. */
function regionalText(lang: RegionalLang, n: number, sentences: boolean, rand: () => number): string {
  const bank = REGIONAL[lang];
  const out: string[] = [];
  let count = 0;
  const src = sentences ? bank.sentences : bank.words;
  while (count < n) {
    for (const item of shuffle(src, rand)) {
      out.push(item);
      count += sentences ? item.split(/\s+/).length : 1;
      if (count >= n) break;
    }
  }
  return out.join(" ");
}

/** Deterministic PRNG (mulberry32) so the daily challenge is the same for everyone. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedFrom = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

export function shuffle<T>(arr: readonly T[], rand = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type ContentMode =
  | "words" | "sentences" | "official" | "legal" | "data" | "numbers" | "symbols" | "mixed"
  | "software" | "medical" | "customer" | "student" | "code" | "gk";
export type TypingLanguage = TypingLang;

export const CONTENT_MODES: { id: ContentMode; label: string; group: "Text" | "Exam style" | "Special" | "Professional"; hindi: boolean }[] = [
  { id: "words", label: "Common words", group: "Text", hindi: true },
  { id: "sentences", label: "Sentences", group: "Text", hindi: true },
  { id: "official", label: "Official notice", group: "Exam style", hindi: true },
  { id: "legal", label: "Legal / court", group: "Exam style", hindi: true },
  { id: "gk", label: "GK revision (learn while you type)", group: "Exam style", hindi: true },
  { id: "data", label: "Data entry", group: "Exam style", hindi: false },
  { id: "numbers", label: "Numbers", group: "Special", hindi: false },
  { id: "symbols", label: "Symbols", group: "Special", hindi: false },
  { id: "mixed", label: "Letters + numbers + symbols", group: "Special", hindi: false },
  { id: "software", label: "Software", group: "Professional", hindi: false },
  { id: "medical", label: "Medical", group: "Professional", hindi: true },
  { id: "customer", label: "Customer support", group: "Professional", hindi: false },
  { id: "student", label: "Essay vocabulary", group: "Professional", hindi: false },
  { id: "code", label: "Code", group: "Professional", hindi: false },
];

let enWordsCache: string[] | null = null;
let hiWordsCache: string[] | null = null;
/** Large de-duplicated everyday word lists (≈1,200 English, ≈700 Hindi). */
export const enWordList = () => (enWordsCache ??= [...new Set([...bank.commonWords, ...EN_COMMON_1000])].filter((w) => /^[a-z]+$/i.test(w)).map((w) => (w === "I" ? w : w.toLowerCase())));
export const hiWordList = () => (hiWordsCache ??= [...new Set([...HI_WORDS, ...HI_COMMON])]);

const words = (list: readonly string[], n: number, rand: () => number) => {
  const out: string[] = [];
  while (out.length < n) out.push(...shuffle(list, rand));
  return out.slice(0, n).join(" ");
};

/** Build a passage of roughly `targetWords` words. */
export function generateText(opts: {
  mode: ContentMode;
  language: TypingLanguage;
  targetWords?: number;
  seed?: number;
  capitals?: boolean;
  punctuation?: boolean;
  codeLang?: keyof typeof bank.code;
  difficulty?: Difficulty;
}): string {
  const rand = opts.seed != null ? rng(opts.seed) : Math.random;
  const n = Math.max(10, opts.targetWords ?? 60);
  if (isRegional(opts.language)) return regionalText(opts.language, n, opts.mode !== "words", rand);
  const hi = opts.language === "hindi";

  const passage = (style: GenStyle) =>
    buildPassage({ style, language: hi ? "hindi" : "english", words: n, seed: opts.seed, difficulty: opts.difficulty });


  switch (opts.mode) {
    case "sentences":
      return passage("general");
    case "official":
      return passage("official");
    case "legal":
      return passage("legal");
    case "data":
      return hi ? passage("official") : passage("data");
    case "numbers": {
      const out: string[] = [];
      for (let i = 0; i < n; i++) out.push(String(Math.floor(rand() * (rand() < 0.3 ? 99999 : 999))));
      return out.join(" ");
    }
    case "symbols":
      return words(["@", "#", "$", "%", "&", "*", "(", ")", "-", "+", "=", "[", "]", ";", ":", ",", ".", "/", "?", "!", "'", '"', "{", "}", "<", ">", "_"], n, rand)
        .replace(/ /g, (m) => (rand() < 0.5 ? m : ""))
        .replace(/(.{4,7})/g, "$1 ")
        .trim();
    case "mixed": {
      const out: string[] = [];
      const ws = bank.commonWords.filter((w) => w.length > 2);
      for (let i = 0; i < n; i++) {
        const r = rand();
        const w = ws[Math.floor(rand() * ws.length)];
        out.push(r < 0.2 ? `${w}${Math.floor(rand() * 99)}` : r < 0.35 ? `${w}${"!?.,;:"[Math.floor(rand() * 6)]}` : r < 0.45 ? `#${w}` : r < 0.55 ? w[0].toUpperCase() + w.slice(1) : w);
      }
      return out.join(" ");
    }
    case "software":
    case "medical":
      return passage("medical");
    case "customer":
      return hi ? passage("general") : passage(opts.mode);
    case "gk":
      return gkText(hi ? "hindi" : "english", n, rand);
    case "student":
      return words([...bank.student, ...EN_EXAM_VOCAB], n, rand);
    case "code": {
      const langs = Object.keys(bank.code) as (keyof typeof bank.code)[];
      const lang = opts.codeLang || langs[Math.floor(rand() * langs.length)];
      // Code keeps its own line structure collapsed to single spaces for the single-line stage.
      return shuffle(bank.code[lang], rand).join(" ").replace(/\s+/g, " ");
    }
    case "words":
    default: {
      const list = hi
        ? opts.difficulty === "hard" ? [...hiWordList(), ...HI_CONJUNCT, ...HI_OFFICIAL_VOCAB] : hiWordList()
        : opts.difficulty === "hard" ? [...enWordList(), ...EN_EXAM_VOCAB] : opts.difficulty === "easy" ? enWordList().slice(0, 300) : enWordList();
      let t = words(list, n, rand);
      if (!hi && opts.capitals) t = t.replace(/\b\w/g, (c) => (rand() < 0.25 ? c.toUpperCase() : c));
      if (!hi && opts.punctuation) t = t.replace(/ /g, () => (rand() < 0.1 ? ", " : rand() < 0.05 ? ". " : " "));
      return t;
    }
  }
}

/** Passage for an exam preset: style + language + length tuned to the exam. */
export function examPassage(style: "general" | "legal" | "official" | "news" | "data", language: TypingLanguage, words: number, seed?: number, difficulty?: Difficulty) {
  if (isRegional(language)) return regionalText(language, Math.max(10, words), true, seed != null ? rngFrom(seed) : Math.random);
  const s: GenStyle = style === "data" && language === "hindi" ? "official" : style;
  return buildPassage({ style: s, language: language === "hindi" ? "hindi" : "english", words: Math.max(10, words), seed, difficulty });
}

/** Vocabulary list for games (optionally exam-flavoured). */
export function gameWords(opts: { language?: "english" | "hindi"; style?: "general" | "legal" | "official" | "data"; minLen?: number; maxLen?: number } = {}): string[] {
  const lang = opts.language || "english";
  const src: string[] = [];
  if (lang === "hindi") {
    // Big everyday list first, then the exam style's own words (≈500 unique words).
    src.push(...HI_WORDS, ...HI_COMMON);
    const style = opts.style || "general";
    for (const s of HI_BY_STYLE[style === "data" ? "official" : style]) src.push(...s.replace(/[।,]/g, "").split(/\s+/));
    if (style === "official" || style === "legal" || style === "data") src.push(...HI_OFFICIAL_VOCAB);
  } else if (opts.style) {
    // Exam mode: the style's own vocabulary + exam words + everyday words, so a
    // 3-minute session does not cycle through a tiny list (data style alone ≈ 90 words).
    for (const s of EN_BY_STYLE[opts.style]) src.push(...s.replace(/[.,;:()]/g, "").split(/\s+/));
    src.push(...EN_EXAM_VOCAB, ...enWordList());
  } else {
    src.push(...enWordList(), ...bank.software, ...bank.student);
  }
  const min = opts.minLen ?? 2;
  const max = opts.maxLen ?? 14;
  return [...new Set(src.map((w) => (lang === "hindi" ? w : w.toLowerCase())).filter((w) => [...w].length >= min && [...w].length <= max && !/^\d+$/.test(w) && !/[^\p{L}\p{M}'-]/u.test(w)))];
}
