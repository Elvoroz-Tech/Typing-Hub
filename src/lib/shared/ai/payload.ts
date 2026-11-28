/**
 * Builds the EXACT request bodies the AI endpoints accept (strict schemas in
 * lib/server/ai/features.ts). Anything the server would reject — extra
 * fields, long strings, multi-character "keys" — is dropped here, so honest
 * users never send a body that counts as abuse.
 */
import type { CoachInput } from "@/lib/shared/coach/coach";

const KEY_RE = /^(?:[^\s<>{}`\\]{1,2}|␣)$/u;
const PAIR_RE = /^(?:[^\s<>{}`\\]{1,2}|␣)→(?:[^\s<>{}`\\]{1,2}|␣)$/u;
const WORD_RE = /^[^\s<>{}`\\]*$/u;

const clamp = (v: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
const int = (v: number, max: number) => Math.round(clamp(v, max));

function counts(o: Record<string, number>, re: RegExp, limit = 80): Record<string, number> {
  return Object.fromEntries(
    Object.entries(o || {})
      .filter(([k, v]) => k.length <= 7 && re.test(k) && Number.isFinite(v))
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([k, v]) => [k, int(v, 100_000)]),
  );
}

export const safeKeys = (keys: string[], max = 12) => keys.filter((k) => k.length <= 3 && KEY_RE.test(k)).slice(0, max);
export const safePairs = (pairs: string[], max = 12) => pairs.filter((p) => p.length <= 7 && PAIR_RE.test(p)).slice(0, max);
export const safeWord = (w: string) => {
  const s = [...(w || "")].slice(0, 40).join("");
  return WORD_RE.test(s) ? s : s.replace(/[\s<>{}`\\]/g, "");
};

export function coachPayload(i: CoachInput) {
  return {
    lang: i.lang,
    ...(i.hindiTyping !== undefined ? { hindiTyping: !!i.hindiTyping } : {}),
    wpm: clamp(i.wpm, 300),
    rawWpm: clamp(i.rawWpm, 400),
    accuracy: clamp(i.accuracy, 100),
    consistency: clamp(i.consistency, 100),
    backspaces: int(i.backspaces, 100_000),
    totalKeystrokes: int(i.totalKeystrokes, 200_000),
    errorKeystrokes: int(i.errorKeystrokes, 200_000),
    elapsedSec: clamp(i.elapsedSec, 7_200),
    samples: (i.samples || []).slice(-800).map((s) => ({ t: clamp(s.t, 7_200), wpm: clamp(s.wpm, 400), raw: clamp(s.raw, 500), ...(s.errors !== undefined ? { errors: clamp(s.errors, 100_000) } : {}) })),
    problemKeys: counts(i.problemKeys, KEY_RE),
    confusions: counts(i.confusions, PAIR_RE),
    doubleSpaces: Math.min(10_000, (i.typed?.match(/ {2,}/g) || []).length),
    ...(i.pauses !== undefined ? { pauses: int(i.pauses, 10_000) } : {}),
    ...(i.backspaceAllowed !== undefined ? { backspaceAllowed: !!i.backspaceAllowed } : {}),
    ...(i.realExamMode !== undefined ? { realExamMode: !!i.realExamMode } : {}),
    exam: i.exam
      ? {
          required: clamp(i.exam.required, 200),
          netWpm: clamp(i.exam.netWpm, 400),
          errorPct: clamp(i.exam.errorPct, 100),
          allowance: i.exam.allowance == null ? null : clamp(i.exam.allowance, 100),
          passed: !!i.exam.passed,
          official: !!i.exam.official,
          full: int(i.exam.full, 10_000),
          half: int(i.exam.half, 10_000),
          reasons: {
            omission: clamp(i.exam.reasons.omission, 1e4),
            substitution: clamp(i.exam.reasons.substitution, 1e4),
            addition: clamp(i.exam.reasons.addition, 1e4),
            punctuation: clamp(i.exam.reasons.punctuation, 1e4),
            capitalization: clamp(i.exam.reasons.capitalization, 1e4),
            spelling: clamp(i.exam.reasons.spelling, 1e4),
          },
        }
      : null,
  };
}
