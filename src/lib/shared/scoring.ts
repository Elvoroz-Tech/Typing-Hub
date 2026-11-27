/**
 * Typing scoring — pure functions used by the browser (live stats + results)
 * and the server (sanity-checking submitted results).
 *
 * Definitions
 *   gross WPM  = (all typed characters / 5) / minutes
 *   net WPM    = (correct characters / 5) / minutes   ← main "WPM" shown
 *   accuracy   = correct keystrokes / total keystrokes (incl. corrected errors)
 *
 * Exam models (approximate replicas — the UI always says "verify your notice"):
 *   ssc-word      Full mistake = 1 word, half mistake = 0.5 word.
 *                 Net words = gross words − full − half×0.5 (half already ×0.5 here).
 *   aiims-penalty 50 strokes deducted per total mistake.
 *   char-net      Character-level: net chars = typed chars − error chars.
 *   gross-only    Gross speed only (practice presets).
 */

import type { ErrorModel } from "@/data/exams";

export const wpmFrom = (chars: number, seconds: number) => (seconds > 0 ? chars / 5 / (seconds / 60) : 0);
export const round1 = (n: number) => Math.round(n * 10) / 10;

export interface CharStats {
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
}

/** Compare typed text with the target position-by-position. */
export function charStats(typed: string, target: string): CharStats {
  let correct = 0;
  let incorrect = 0;
  const n = Math.min(typed.length, target.length);
  for (let i = 0; i < n; i++) {
    if (typed[i] === target[i]) correct++;
    else incorrect++;
  }
  return {
    correct,
    incorrect,
    extra: Math.max(0, typed.length - target.length),
    missed: 0,
  };
}

/** Coefficient-of-variation based consistency (100 = perfectly even pace). */
export function consistency(samples: number[]): number {
  const s = samples.filter((x) => x > 0);
  if (s.length < 3) return 100;
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  if (mean === 0) return 0;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length);
  return Math.max(0, Math.min(100, Math.round(100 - (sd / mean) * 100)));
}

// ── Word-level exam mistake model ─────────────────────────────────────────
const PUNCT = /[.,;:!?'"()\-–—।]/g;

function isMinorSlip(a: string, b: string): boolean {
  if (a === b) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const diff: number[] = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
    if (diff.length === 1) return true;
    return diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]];
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < s.length && j < l.length) {
    if (s[i] === l[j]) {
      i++;
      j++;
    } else if (!skipped) {
      skipped = true;
      j++;
    } else return false;
  }
  return true;
}

export interface WordMistakes {
  full: number;
  half: number;
  units: number;
  grossWords: number;
  reasons: { omission: number; substitution: number; addition: number; punctuation: number; capitalization: number; spelling: number };
  /** Per-word verdicts for the result review screen. */
  review: ReviewItem[];
}

/** Why a word was marked — drives the transparency report and the mistake explainer. */
export type MistakeRule = "ok" | "omission" | "addition" | "substitution" | "punctuation" | "capitalization" | "spelling";
export interface ReviewItem {
  target: string;
  typed: string;
  verdict: "ok" | "half" | "full";
  rule: MistakeRule;
}

/**
 * Align typed words to target words with a small look-ahead so one skipped
 * or one extra word doesn't make every following word "wrong" (the naive
 * positional comparison used by the old app did exactly that).
 */
export function classifyWords(typedText: string, targetText: string): WordMistakes {
  const typed = typedText.trim().split(/\s+/).filter(Boolean);
  const target = targetText.trim().split(/\s+/).filter(Boolean);
  const reasons = { omission: 0, substitution: 0, addition: 0, punctuation: 0, capitalization: 0, spelling: 0 };
  const review: WordMistakes["review"] = [];
  let full = 0;
  let half = 0;
  let i = 0; // typed
  let j = 0; // target
  const LOOK = 3;
  const norm = (w: string) => w.replace(PUNCT, "").toLowerCase();

  while (i < typed.length && j < target.length) {
    const t = typed[i];
    const g = target[j];
    if (t === g) {
      review.push({ target: g, typed: t, verdict: "ok", rule: "ok" });
      i++;
      j++;
      continue;
    }
    // Omission: typed word matches a target word a little further ahead.
    let skip = -1;
    for (let k = 1; k <= LOOK && j + k < target.length; k++) if (typed[i] === target[j + k]) { skip = k; break; }
    // Addition: next typed word matches this target word.
    let extra = -1;
    for (let k = 1; k <= LOOK && i + k < typed.length; k++) if (typed[i + k] === target[j]) { extra = k; break; }
    if (skip > 0 && (extra < 0 || skip <= extra)) {
      for (let k = 0; k < skip; k++) {
        full++;
        reasons.omission++;
        review.push({ target: target[j + k]!, typed: "", verdict: "full", rule: "omission" });
      }
      j += skip;
      continue;
    }
    if (extra > 0) {
      for (let k = 0; k < extra; k++) {
        full++;
        reasons.addition++;
        review.push({ target: "", typed: typed[i + k]!, verdict: "full", rule: "addition" });
      }
      i += extra;
      continue;
    }
    // Same slot, different word → classify.
    const tn = t.replace(PUNCT, "");
    const gn = g.replace(PUNCT, "");
    if (tn === gn) {
      half += 0.5;
      reasons.punctuation++;
      review.push({ target: g, typed: t, verdict: "half", rule: "punctuation" });
    } else if (tn.toLowerCase() === gn.toLowerCase()) {
      half += 0.5;
      reasons.capitalization++;
      review.push({ target: g, typed: t, verdict: "half", rule: "capitalization" });
    } else if (isMinorSlip(norm(t), norm(g))) {
      half += 0.5;
      reasons.spelling++;
      review.push({ target: g, typed: t, verdict: "half", rule: "spelling" });
    } else {
      full++;
      reasons.substitution++;
      review.push({ target: g, typed: t, verdict: "full", rule: "substitution" });
    }
    i++;
    j++;
  }
  // Trailing extra typed words count as additions. Untyped remainder of the
  // passage is NOT a mistake (time simply ran out) — matches exam practice.
  while (i < typed.length) {
    full++;
    reasons.addition++;
    review.push({ target: "", typed: typed[i++]!, verdict: "full", rule: "addition" });
  }
  return { full, half, units: full + half, grossWords: typed.length, reasons, review };
}

export interface ExamScore {
  model: ErrorModel;
  grossWpm: number;
  netWpm: number;
  errorPct: number;
  full: number;
  half: number;
  passed: boolean;
  verdictReasons: string[];
  review: WordMistakes["review"];
  /** Everything needed to show the formula with the user's own numbers. */
  detail: {
    minutes: number;
    grossWords: number;
    typedChars: number;
    errorChars: number;
    units: number;
    reasons: WordMistakes["reasons"];
    requiredWpm: number;
    allowancePct: number | null;
    speedOk: boolean;
    errorsOk: boolean;
    accuracyOk: boolean;
    wordsOk: boolean;
  };
}

export function scoreExam(opts: {
  model: ErrorModel;
  typed: string;
  target: string;
  elapsedSec: number;
  requiredWpm: number;
  errorAllowancePct: number | null;
  minAccuracy?: number;
  charAccuracy: number;
  minWords?: number;
}): ExamScore {
  const minutes = Math.max(opts.elapsedSec, 1) / 60;
  const w = classifyWords(opts.typed, opts.target);
  let grossWpm = w.grossWords / minutes;
  let netWpm: number;
  let errorPct = w.grossWords ? (w.units / w.grossWords) * 100 : 0;

  switch (opts.model) {
    case "aiims-penalty": {
      const strokes = opts.typed.length;
      grossWpm = strokes / 5 / minutes;
      netWpm = Math.max(0, strokes - 50 * w.units) / 5 / minutes;
      break;
    }
    case "char-net": {
      const cs = charStats(opts.typed, opts.target);
      grossWpm = opts.typed.length / 5 / minutes;
      netWpm = Math.max(0, opts.typed.length - cs.incorrect - cs.extra) / 5 / minutes;
      errorPct = opts.typed.length ? ((cs.incorrect + cs.extra) / opts.typed.length) * 100 : 0;
      break;
    }
    case "gross-only":
      netWpm = grossWpm;
      break;
    default:
      netWpm = Math.max(0, w.grossWords - w.units) / minutes;
  }

  const cs0 = charStats(opts.typed, opts.target);
  const reasons: string[] = [];
  const speedOk = netWpm >= opts.requiredWpm;
  const errorsOk = opts.errorAllowancePct == null || errorPct <= opts.errorAllowancePct;
  if (netWpm < opts.requiredWpm) reasons.push(`Net speed ${round1(netWpm)} WPM is below the required ${opts.requiredWpm} WPM`);
  if (opts.errorAllowancePct != null && errorPct > opts.errorAllowancePct)
    reasons.push(`Mistakes ${round1(errorPct)}% exceed the ${opts.errorAllowancePct}% limit`);
  if (opts.minAccuracy != null && opts.charAccuracy < opts.minAccuracy)
    reasons.push(`Accuracy ${round1(opts.charAccuracy)}% is below the required ${opts.minAccuracy}%`);
  if (opts.minWords && w.grossWords < opts.minWords)
    reasons.push(`Only ${w.grossWords} words typed — at least ${opts.minWords} are needed to be evaluated`);

  return {
    model: opts.model,
    grossWpm: round1(grossWpm),
    netWpm: round1(netWpm),
    errorPct: round1(errorPct),
    full: w.full,
    half: w.half,
    passed: reasons.length === 0,
    verdictReasons: reasons,
    review: w.review,
    detail: {
      minutes: Math.round(minutes * 100) / 100,
      grossWords: w.grossWords,
      typedChars: opts.typed.length,
      errorChars: cs0.incorrect + cs0.extra,
      units: w.units,
      reasons: w.reasons,
      requiredWpm: opts.requiredWpm,
      allowancePct: opts.errorAllowancePct,
      speedOk,
      errorsOk,
      accuracyOk: opts.minAccuracy == null || opts.charAccuracy >= opts.minAccuracy,
      wordsOk: !opts.minWords || w.grossWords >= opts.minWords,
    },
  };
}

/**
 * Server-side plausibility check: the submitted WPM must match the character
 * counts and duration (±15% / ±3 WPM), so results can't be trivially forged.
 */
export function plausible(r: { wpm: number; correctChars: number; durationSec: number; accuracy: number; totalChars: number; errorChars: number }) {
  const expected = wpmFrom(r.correctChars, r.durationSec);
  if (Math.abs(expected - r.wpm) > Math.max(3, expected * 0.15)) return false;
  if (r.totalChars > 0) {
    const acc = ((r.totalChars - r.errorChars) / r.totalChars) * 100;
    if (Math.abs(acc - r.accuracy) > 5) return false;
  }
  // 250 WPM sustained for over 30 seconds is beyond any recorded human.
  if (r.wpm > 250 && r.durationSec > 30) return false;
  return true;
}

/** Re-judge an existing score against another category's mistake limit. */
export function verdictFor(score: ExamScore, allowancePct: number | null): boolean {
  const d = score.detail;
  return d.speedOk && d.accuracyOk && d.wordsOk && (allowancePct == null || score.errorPct <= allowancePct);
}
