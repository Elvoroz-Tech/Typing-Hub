/**
 * Site search engine (command palette + exam catalogue).
 *
 * Forgiving by design — people type fast and on phones:
 *   • typos            "chls", "hgih court", "typng"      → edit distance (Damerau, transpositions = 1)
 *   • missing letters  "kybrd", "stno", "hndi"            → in-order subsequence of a word
 *   • glued words      "highcourt", "sscchsl"             → matched against words without spaces
 *   • short forms      "hc", "deo", "ldc", "jsa", "kbd"   → alias table + word initials
 *   • Hindi/English    "हिंदी" ⇄ "hindi", "टाइपिंग" ⇄ "typing"
 *   • word order / extra words → every word is scored on its own; if nothing
 *     matches ALL words, results matching most of them are returned (`partial`).
 * When a word only matched after correcting it, `corrected` holds the
 * corrected query for a "Showing results for …" line.
 *
 * Pure TypeScript, no dependencies, ~150 items searched in well under 1 ms.
 */

export interface SearchDoc {
  id: string;
  title: string;
  /** Second title (e.g. the Hindi name) — scored like the title. */
  titleAlt?: string;
  /** Extra searchable text (subtitle, aliases, posts, Hindi names …). */
  text: string;
  /** Static boost (e.g. popular exams). */
  boost?: number;
}

export interface SearchHit<T> {
  item: T;
  score: number;
}

export interface SearchResult<T> {
  hits: SearchHit<T>[];
  /** The query with misspelt words replaced, when that is what matched. */
  corrected: string | null;
  /** True when no result contained every word and we fell back to the closest ones. */
  partial: boolean;
}

/** Short forms people actually type → what they mean. */
const ALIASES: Record<string, string[]> = {
  hc: ["high court"],
  hcm: ["head constable ministerial"],
  sc: ["supreme court"],
  deo: ["data entry operator"],
  dest: ["data entry speed test"],
  ldc: ["lower division clerk"],
  udc: ["upper division clerk"],
  jsa: ["junior secretariat assistant"],
  jja: ["junior judicial assistant"],
  ntpc: ["non technical popular categories"],
  kbd: ["keyboard"],
  kb: ["keyboard"],
  wpm: ["speed"],
  kph: ["10 key numpad"],
  numpad: ["10 key"],
  tenkey: ["10 key"],
  steno: ["stenographer dictation"],
  shorthand: ["steno dictation"],
  dictation: ["steno"],
  mangal: ["inscript hindi"],
  krutidev: ["kruti dev remington hindi"],
  gail: ["remington"],
  govt: ["government"],
  sarkari: ["government"],
  naukri: ["job exam"],
  pariksha: ["exam"],
  mock: ["test practice"],
  ms: ["word excel office"],
  excel: ["office"],
  word: ["office"],
  login: ["sign in account"],
  signup: ["account register"],
  dark: ["theme"],
  font: ["accessibility text size"],
  dyslexia: ["accessibility"],
  // Hindi ⇄ English
  हिंदी: ["hindi"],
  हिन्दी: ["hindi"],
  hindi: ["हिंदी"],
  टाइपिंग: ["typing"],
  टेस्ट: ["test"],
  परीक्षा: ["exam"],
  खेल: ["games"],
  अभ्यास: ["practice drills"],
  कीबोर्ड: ["keyboard"],
  अंग्रेजी: ["english"],
  अंग्रेज़ी: ["english"],
  कोर्ट: ["court"],
  न्यायालय: ["court"],
  स्टेनो: ["steno"],
};

/** Words that carry no meaning on their own in this site's context. */
const STOP = new Set(["the", "a", "an", "for", "of", "to", "in", "on", "and", "with", "my", "me", "i", "want", "how", "find", "show", "page", "ka", "ki", "ke", "का", "की", "के"]);

/** Lower-case, strip accents and punctuation, collapse spaces (keeps Indic letters + marks). */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}

const tokens = (s: string) => normalize(s).split(" ").filter(Boolean);

/** Optimal-string-alignment distance with an early exit above `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2]! + 1);
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[lb]!;
}

/** "kybrd" ⊂ "keyboard": all letters, in order, same first letter. */
function isSubsequence(q: string, w: string): boolean {
  if (q[0] !== w[0]) return false;
  let i = 0;
  for (let j = 0; j < w.length && i < q.length; j++) if (w[j] === q[i]) i++;
  return i === q.length;
}

const allowedTypos = (len: number) => (len <= 3 ? 0 : len <= 5 ? 1 : 2);

interface Prepared<T> {
  item: T;
  doc: SearchDoc;
  titleWords: string[];
  words: string[];
  titleCompact: string;
  allCompact: string;
  initials: string;
  normTitle: string;
}

interface TokenMatch {
  score: number;
  /** The indexed word that matched after a correction (typo / missing letters). */
  fixedTo: string | null;
}

function matchWord(q: string, words: string[]): TokenMatch {
  let best: TokenMatch = { score: 0, fixedTo: null };
  const take = (score: number, fixedTo: string | null) => {
    if (score > best.score) best = { score, fixedTo };
  };
  const typos = allowedTypos(q.length);
  for (const w of words) {
    if (w === q) return { score: 1, fixedTo: null };
    if (q.length >= 2 && w.startsWith(q)) take(0.86 - Math.min(0.15, (w.length - q.length) * 0.015), null);
    else if (q.length >= 3 && w.includes(q)) take(0.62, null);
    if (best.score >= 0.86) continue;
    if (typos) {
      const d = editDistance(q, w, typos);
      if (d <= typos) take(0.7 - d * 0.12, w);
      else if (w.length > q.length) {
        // typo while still typing the word: "kybo" vs "keyb…"
        const dp = editDistance(q, w.slice(0, q.length), typos);
        if (dp <= Math.max(1, typos - 1)) take(0.52 - dp * 0.1, w);
      }
    }
    if (q.length >= 3 && q.length >= w.length * 0.5 && isSubsequence(q, w)) take(0.5, w);
  }
  return best;
}

export function createSearch<T>(items: T[], toDoc: (t: T) => SearchDoc) {
  const prepared: Prepared<T>[] = items.map((item) => {
    const doc = toDoc(item);
    const titleWords = [...new Set([...tokens(doc.title), ...tokens(doc.titleAlt ?? "")])];
    const words = [...new Set([...titleWords, ...tokens(doc.text)])];
    return {
      item,
      doc,
      titleWords,
      words,
      titleCompact: tokens(doc.title).join(""),
      allCompact: words.join(""),
      initials: tokens(doc.title).map((w) => w[0]).join(""),
      normTitle: tokens(doc.title).join(" "),
    };
  });
  const vocabulary = new Set(prepared.flatMap((p) => p.words));
  const TITLE = 1.6;

  function scoreToken(q: string, p: Prepared<T>): TokenMatch {
    const inTitle = matchWord(q, p.titleWords);
    const anywhere = inTitle.score >= 1 ? inTitle : matchWord(q, p.words);
    let best: TokenMatch = inTitle.score * TITLE >= anywhere.score ? { score: inTitle.score * TITLE, fixedTo: inTitle.fixedTo } : anywhere;
    if (q.length >= 4 && (p.titleCompact.includes(q) || p.allCompact.includes(q)) && best.score < 0.75) best = { score: 0.75, fixedTo: null };
    if (q.length >= 2 && q.length <= 5 && p.initials.startsWith(q) && best.score < 0.8) best = { score: 0.8, fixedTo: null };
    // aliases: "hc" → "high court" (all words of the expansion must match)
    const alias = ALIASES[q];
    if (alias) {
      for (const phrase of alias) {
        const parts = tokens(phrase);
        const inT = parts.reduce((acc, part) => Math.min(acc, matchWord(part, p.titleWords).score), 1);
        const any = parts.reduce((acc, part) => Math.min(acc, matchWord(part, p.words).score), 1);
        const s = Math.max(inT * TITLE, any) * 0.95;
        if (Math.max(inT, any) >= 0.6 && s > best.score) best = { score: s, fixedTo: null };
      }
    }
    return best;
  }

  return function search(query: string, limit = 20): SearchResult<T> {
    const raw = tokens(query);
    let qs = raw.filter((t) => !STOP.has(t));
    if (!qs.length) qs = raw;
    if (!qs.length) return { hits: [], corrected: null, partial: false };
    const normQ = qs.join(" ");
    const compactQ = qs.join("");

    const scored = prepared.map((p) => {
      let total = 0;
      let matched = 0;
      const fixes: (string | null)[] = [];
      for (const q of qs) {
        const m = scoreToken(q, p);
        if (m.score >= 0.4) {
          matched++;
          total += m.score;
        }
        fixes.push(m.score >= 0.4 ? m.fixedTo : null);
      }
      // The whole query glued together ("ssc chsl" typed as "sscchsl").
      if (qs.length === 1 && compactQ.length >= 5 && p.allCompact.includes(compactQ)) {
        matched = 1;
        total = Math.max(total, 0.8);
      }
      let score = total;
      if (p.normTitle === normQ) score += 3;
      else if (p.normTitle.startsWith(normQ)) score += 1.6;
      else if (p.normTitle.includes(normQ)) score += 0.8;
      score += p.doc.boost ?? 0;
      return { p, score, matched, fixes };
    });

    const full = scored.filter((s) => s.matched === qs.length);
    let pool = full;
    let partial = false;
    if (!full.length && qs.length > 1) {
      const need = Math.max(1, Math.ceil(qs.length / 2));
      pool = scored.filter((s) => s.matched >= need);
      partial = pool.length > 0;
    }
    pool.sort((a, b) => b.matched - a.matched || b.score - a.score);
    const hits = pool.slice(0, limit).map((s) => ({ item: s.p.item, score: Math.round(s.score * 100) / 100 }));

    // "Showing results for …": only when the top hit needed a correction.
    let corrected: string | null = null;
    const top = pool[0];
    if (top && top.fixes.some((f, i) => f && !vocabulary.has(qs[i]!))) {
      // never "correct" a word the site already knows ("typing" must not become "typist")
      const fixed = qs.map((q, i) => (vocabulary.has(q) ? q : (top.fixes[i] ?? q)));
      const s = fixed.join(" ");
      if (s !== normQ) corrected = s;
    }
    return { hits, corrected, partial };
  };
}

/** Convenience wrapper: `createSearch` + the suggestion helper. */
export function createSearcher<T>(items: T[], toDoc: (t: T) => SearchDoc) {
  const prepared = items.map(toDoc);
  const vocabulary = [...new Set(prepared.flatMap((d) => [...tokens(d.title), ...tokens(d.text)]))].filter((w) => w.length >= 3);
  const search = createSearch(items, toDoc);
  const suggest = (query: string, n = 3): string[] => {
    const scored: { w: string; d: number }[] = [];
    for (const q of tokens(query)) {
      if (q.length < 3) continue;
      for (const w of vocabulary) {
        const d = editDistance(q, w, 3);
        if (d <= 3 && d < q.length - 1) scored.push({ w, d });
      }
    }
    return [...new Set(scored.sort((a, b) => a.d - b.d).map((x) => x.w))].slice(0, n);
  };
  return { search, suggest };
}
