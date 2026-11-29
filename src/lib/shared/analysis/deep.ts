/**
 * Deep analysis of one finished test — rebuilt from the keystroke timeline.
 *
 * Pure and deterministic (browser + server + tests). Everything the result
 * dashboards draw comes from here:
 *   • speed over time (rolling 3-second window — no start-up spike)
 *   • word-by-word review with the mistake TYPE of every word
 *   • per-key / per-finger / per-hand accuracy and reaction time
 *   • keystroke rhythm (interval distribution) and slow bigrams
 *   • a 0–100 skill profile (speed, accuracy, consistency, rhythm, endurance, corrections)
 */
import type { EngineResult } from "@/hooks/useTypingEngine";
import { keyForChar, KEYS, FINGER_NAMES, type Finger, type GuideLayout } from "@/data/keyboard";

export type MistakeType = "spelling" | "capital" | "punctuation" | "space" | "missing" | "extra";
export const MISTAKE_LABEL: Record<MistakeType, string> = {
  spelling: "Spelling / wrong letter",
  capital: "Capital letter",
  punctuation: "Punctuation",
  space: "Space (joined / split)",
  missing: "Missing letters",
  extra: "Extra letters",
};
export const MISTAKE_HINT: Record<MistakeType, string> = {
  spelling: "Slow down on long words and look one word ahead, not at your fingers.",
  capital: "Hold Shift with the little finger of the OTHER hand, press the letter, then release.",
  punctuation: "Practise , . ; : with the right hand ring and little fingers without looking.",
  space: "Press Space once, with the thumb, only after the last letter of the word.",
  missing: "A letter was skipped — usually typing too fast for your accuracy. Ease off by 5 WPM.",
  extra: "An extra key slipped in — keep fingers resting lightly on the home row.",
};

export interface WordReview {
  i: number;
  target: string;
  typed: string;
  ok: boolean;
  type: MistakeType | null;
  /** Milliseconds spent on the word (first to last key). */
  ms: number;
  wpm: number;
  start: number;
}

export interface KeyStat {
  key: string;
  hits: number;
  errors: number;
  accuracy: number;
  /** Median time before the key was pressed (ms). */
  ms: number;
  finger: Finger | null;
}

export interface FingerStat {
  finger: Finger;
  name: string;
  hand: "left" | "right";
  hits: number;
  errors: number;
  ms: number;
}

export interface SecondPoint {
  t: number;
  /** Net WPM in a rolling 3 s window (what you were doing at that moment). */
  wpm: number;
  /** Raw WPM (all keys) in the same window. */
  raw: number;
  /** Average net WPM from the start (what the result shows). */
  avg: number;
  correct: number;
  errors: number;
  corrections: number;
}

export interface Analysis {
  seconds: SecondPoint[];
  words: WordReview[];
  mistakes: Record<MistakeType, number>;
  keys: KeyStat[];
  fingers: FingerStat[];
  hands: { left: { hits: number; errors: number; ms: number }; right: { hits: number; errors: number; ms: number } };
  intervals: number[];
  bigrams: { pair: string; ms: number; n: number }[];
  confusions: { from: string; to: string; n: number }[];
  skills: { id: string; label: string; value: number; hint: string }[];
  /** Gross → corrections → errors → net, for the waterfall. */
  flow: { gross: number; errorPenalty: number; net: number; raw: number };
  bestWord: WordReview | null;
  slowestWords: WordReview[];
  /** Did speed fade toward the end? (last third ÷ first third) */
  endurance: number;
}

const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const isPunct = (c: string) => /[\p{P}\p{S}]/u.test(c);
const lettersOnly = (s: string) => s.replace(/[\p{P}\p{S}]/gu, "");

/** Typed length after each event + when each character position was last typed. */
function replay(r: EngineResult) {
  const tl = r.timeline ?? [];
  let len = 0;
  /** time at which position i was (last) typed */
  const at: number[] = [];
  const adds: { t: number; dt: number; pos: number; ch: string }[] = [];
  const corr: number[] = [];
  let prevT = 0;
  for (const [t, change] of tl) {
    if (typeof change === "number") {
      len = Math.max(0, len + change);
      corr.push(t);
    } else {
      for (const ch of change) {
        at[len] = t;
        adds.push({ t, dt: t - prevT, pos: len, ch });
        len++;
      }
    }
    prevT = t;
  }
  return { at, adds, corr };
}

export function analyze(r: EngineResult, layout: GuideLayout = "qwerty"): Analysis {
  const text = r.text;
  const typed = r.typed;
  const { at, adds, corr } = replay(r);
  const hasTimeline = adds.length > 3;
  const totalMs = Math.max(1000, r.elapsedSec * 1000);

  // ── seconds (rolling window) ──
  const secs = Math.max(1, Math.ceil(r.elapsedSec));
  const seconds: SecondPoint[] = [];
  if (hasTimeline) {
    const okAt: number[] = [];
    const allAt: number[] = [];
    const errAt: number[] = [];
    for (const a of adds) {
      allAt.push(a.t);
      if (text[a.pos] === a.ch) okAt.push(a.t);
      else errAt.push(a.t);
    }
    const count = (arr: number[], from: number, to: number) => {
      let n = 0;
      for (const x of arr) if (x > from && x <= to) n++;
      return n;
    };
    for (let s = 1; s <= secs; s++) {
      const to = s * 1000;
      const win = Math.min(3000, to);
      const ok = count(okAt, to - win, to);
      const all = count(allAt, to - win, to);
      const okSoFar = count(okAt, -1, to);
      seconds.push({
        t: s,
        wpm: Math.round((ok / 5) * (60000 / win)),
        raw: Math.round((all / 5) * (60000 / win)),
        avg: Math.round((okSoFar / 5) * (60 / s)),
        correct: count(okAt, to - 1000, to),
        errors: count(errAt, to - 1000, to),
        corrections: count(corr, to - 1000, to),
      });
    }
  } else {
    for (const s of r.samples) seconds.push({ t: s.t, wpm: s.wpm, raw: s.raw, avg: s.wpm, correct: 0, errors: s.errors ?? 0, corrections: 0 });
  }

  // ── words ──
  const words: WordReview[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  let wi = 0;
  while ((m = re.exec(text))) {
    const start = m.index;
    const end = start + m[0].length;
    if (start >= typed.length) break;
    const target = m[0];
    const seg = typed.slice(start, Math.min(end, typed.length));
    const after = typed[end];
    let type: MistakeType | null = null;
    if (seg.includes(" ")) type = "space";
    else if (seg.length < target.length && end <= typed.length) type = "missing";
    else if (seg !== target) {
      if (seg.toLowerCase() === target.toLowerCase()) type = "capital";
      else if (lettersOnly(seg) === lettersOnly(target) || [...target].some((c, k) => isPunct(c) && seg[k] !== c && lettersOnly(seg) === lettersOnly(target))) type = "punctuation";
      else if (seg.length >= target.length && seg.startsWith(target.slice(0, -1)) && end < typed.length && after !== " " && text[end] === " ") type = "extra";
      else type = "spelling";
    } else if (after !== undefined && text[end] === " " && after !== " ") type = "space";
    const complete = typed.length >= end;
    if (!complete && !type) {
      // the word being typed when time ran out — not a mistake
      words.push({ i: wi++, target, typed: seg, ok: true, type: null, ms: 0, wpm: 0, start });
      break;
    }
    const t0 = hasTimeline ? (at[start] ?? 0) - (adds.find((a) => a.pos === start)?.dt ?? 0) : 0;
    const t1 = hasTimeline ? (at[end - 1] ?? t0) : 0;
    const ms = Math.max(0, t1 - t0);
    words.push({ i: wi++, target, typed: seg, ok: !type, type, ms, wpm: ms > 0 ? Math.round(((target.length + 1) / 5) * (60000 / ms)) : 0, start });
  }

  const mistakes: Record<MistakeType, number> = { spelling: 0, capital: 0, punctuation: 0, space: 0, missing: 0, extra: 0 };
  for (const w of words) if (w.type) mistakes[w.type]++;

  // ── keys / fingers ──
  const perKey = new Map<string, { hits: number; errors: number; times: number[] }>();
  const intervals: number[] = [];
  const bigram = new Map<string, number[]>();
  for (let k = 0; k < adds.length; k++) {
    const a = adds[k]!;
    const expected = text[a.pos];
    if (expected === undefined) continue;
    const key = expected === " " ? "␣" : expected;
    const s = perKey.get(key) ?? { hits: 0, errors: 0, times: [] };
    s.hits++;
    if (a.ch !== expected) s.errors++;
    if (k > 0 && a.dt > 15 && a.dt < 3000) {
      s.times.push(a.dt);
      intervals.push(a.dt);
      const prevExp = text[a.pos - 1];
      if (prevExp && prevExp !== " " && expected !== " " && a.ch === expected && adds[k - 1]?.ch === prevExp) {
        const pair = prevExp + expected;
        (bigram.get(pair) ?? bigram.set(pair, []).get(pair)!).push(a.dt);
      }
    }
    perKey.set(key, s);
  }
  // keys with errors but no timeline (old results) still count
  if (!hasTimeline) for (const [k, n] of Object.entries(r.problemKeys)) perKey.set(k, { hits: n, errors: n, times: [] });

  const fingerOf = (k: string): Finger | null => {
    if (k === "␣") return "rt";
    const hit = keyForChar(k, layout);
    return hit ? (KEYS.find((x) => x.code === hit.code)?.finger ?? null) : null;
  };
  const keys: KeyStat[] = [...perKey.entries()]
    .map(([key, s]) => ({ key, hits: s.hits, errors: s.errors, accuracy: s.hits ? Math.round(((s.hits - s.errors) / s.hits) * 100) : 100, ms: Math.round(median(s.times)), finger: fingerOf(key) }))
    .sort((a, b) => b.hits - a.hits);

  const fmap = new Map<Finger, { hits: number; errors: number; times: number[] }>();
  for (const [key, s] of perKey) {
    const f = fingerOf(key);
    if (!f) continue;
    const e = fmap.get(f) ?? { hits: 0, errors: 0, times: [] };
    e.hits += s.hits;
    e.errors += s.errors;
    e.times.push(...s.times);
    fmap.set(f, e);
  }
  const ORDER: Finger[] = ["lp", "lr", "lm", "li", "lt", "rt", "ri", "rm", "rr", "rp"];
  const fingers: FingerStat[] = ORDER.filter((f) => fmap.has(f)).map((f) => {
    const e = fmap.get(f)!;
    return { finger: f, name: FINGER_NAMES[f], hand: f.startsWith("l") ? "left" : "right", hits: e.hits, errors: e.errors, ms: Math.round(median(e.times)) };
  });
  const handOf = (h: "left" | "right") => {
    const fs = fingers.filter((f) => f.hand === h);
    return { hits: fs.reduce((a, f) => a + f.hits, 0), errors: fs.reduce((a, f) => a + f.errors, 0), ms: Math.round(median(fs.filter((f) => f.ms).map((f) => f.ms))) };
  };

  const minN = [...bigram.values()].filter((t) => t.length >= 2).length >= 4 ? 2 : 1; // short tests: single samples are fine
  const bigrams = [...bigram.entries()]
    .filter(([, t]) => t.length >= minN)
    .map(([pair, t]) => ({ pair, ms: Math.round(median(t)), n: t.length }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 12);

  const confusions = Object.entries(r.confusions)
    .map(([k, n]) => {
      const [from = "", to = ""] = k.split("→");
      return { from, to, n };
    })
    .filter((c) => c.from && c.to)
    .sort((a, b) => b.n - a.n)
    .slice(0, 14);

  // ── skills ──
  const mid = intervals.length ? median(intervals) : 0;
  const mad = intervals.length ? median(intervals.map((x) => Math.abs(x - mid))) : 0;
  const rhythm = mid ? clamp(100 - (mad / mid) * 100) : 0;
  const third = Math.max(1, Math.floor(seconds.length / 3));
  const firstAvg = seconds.slice(0, third).reduce((a, s) => a + s.wpm, 0) / third;
  const lastAvg = seconds.slice(-third).reduce((a, s) => a + s.wpm, 0) / third;
  const endurance = firstAvg > 0 ? Math.round((lastAvg / firstAvg) * 100) / 100 : 1;
  const correctionRate = r.totalKeystrokes ? r.backspaces / r.totalKeystrokes : 0;
  const skills = [
    { id: "speed", label: "Speed", value: clamp((r.wpm / 70) * 100), hint: `${Math.round(r.wpm)} WPM — 70 WPM fills this axis` },
    { id: "accuracy", label: "Accuracy", value: clamp((r.accuracy - 80) * 5), hint: `${r.accuracy}% — 80% is the centre, 100% the edge` },
    { id: "consistency", label: "Consistency", value: clamp(r.consistency), hint: `${r.consistency}% — how even your speed stayed` },
    { id: "rhythm", label: "Rhythm", value: Math.round(rhythm), hint: mid ? `Typical gap between keys ${Math.round(mid)} ms` : "Needs a longer test" },
    { id: "endurance", label: "Endurance", value: clamp(endurance * 80), hint: `End speed is ${Math.round(endurance * 100)}% of start speed` },
    { id: "clean", label: "Clean typing", value: clamp(100 - correctionRate * 400), hint: `${r.backspaces} corrections in ${r.totalKeystrokes} keys` },
  ].map((s) => ({ ...s, value: Math.round(s.value) }));

  const done = words.filter((w) => w.ms > 0 && w.target.length >= 3);
  const bestWord = done.length ? done.reduce((a, b) => (b.wpm > a.wpm && b.ok ? b : a), done[0]!) : null;
  const slowestWords = [...done].sort((a, b) => b.ms / b.target.length - a.ms / a.target.length).slice(0, 8);

  const minutes = totalMs / 60000;
  const gross = Math.round(r.rawWpm);
  const net = Math.round(r.wpm);
  return {
    seconds,
    words,
    mistakes,
    keys,
    fingers,
    hands: { left: handOf("left"), right: handOf("right") },
    intervals,
    bigrams,
    confusions,
    skills,
    flow: { gross, errorPenalty: Math.max(0, gross - net), net, raw: Math.round(r.totalKeystrokes / 5 / Math.max(minutes, 0.01)) },
    bestWord,
    slowestWords,
    endurance,
  };
}
