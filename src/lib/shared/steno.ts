/**
 * Steno transcription scoring.
 * Unlike a typing test, the WHOLE dictated passage must be transcribed, so
 * words left untyped at the end are omissions (full mistakes). Mistake % is
 * taken over the number of dictated words.
 */
import { classifyWords, round1, type WordMistakes } from "@/lib/shared/scoring";

export interface StenoScore {
  totalWords: number;
  full: number;
  half: number;
  untyped: number;
  errorPct: number;
  passed: boolean;
  allowance: number | null;
  review: WordMistakes["review"];
  reasons: WordMistakes["reasons"];
}

export function scoreSteno(typed: string, passage: string, allowance: number | null): StenoScore {
  const w = classifyWords(typed, passage);
  const totalWords = passage.trim().split(/\s+/).filter(Boolean).length;
  const aligned = w.review.filter((r) => r.target).length;
  const untyped = Math.max(0, totalWords - aligned);
  const review = [...w.review];
  if (untyped) {
    const rest = passage.trim().split(/\s+/).slice(totalWords - untyped);
    for (const t of rest) review.push({ target: t, typed: "", verdict: "full", rule: "omission" });
  }
  const full = w.full + untyped;
  const units = full + w.half;
  const errorPct = totalWords ? round1((units / totalWords) * 100) : 0;
  return {
    totalWords,
    full,
    half: w.half,
    untyped,
    errorPct,
    passed: allowance == null ? errorPct <= 5 : errorPct <= allowance,
    allowance,
    review,
    reasons: { ...w.reasons, omission: w.reasons.omission + untyped },
  };
}
