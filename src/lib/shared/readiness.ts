/**
 * Exam readiness — "you passed 8 of your last 10 official-duration attempts".
 * More honest than a best score: exam day is one attempt, so consistency
 * is what matters. Real Exam Mode attempts are preferred when available.
 */

export interface ExamAttempt {
  examId: string;
  lang: string;
  at: number;
  official: boolean;
  realExam: boolean;
  passed: boolean;
  netWpm: number;
  required: number;
  errorPct: number;
  allowance: number | null;
}

export type ReadinessLevel = "ready" | "almost" | "notYet" | "noData";

export interface Readiness {
  level: ReadinessLevel;
  attempts: number;
  passes: number;
  /** Average WPM still missing over failed attempts (0 when speed isn't the problem). */
  speedGap: number;
  /** True when mistakes (not speed) are the main reason for failing. */
  errorsMain: boolean;
  trend: "up" | "down" | "flat";
  usedRealExam: boolean;
}

export function readiness(history: ExamAttempt[], examId: string, lang: string, window = 10): Readiness {
  const all = history.filter((h) => h.examId === examId && h.lang === lang && h.official).sort((a, b) => b.at - a.at);
  const real = all.filter((h) => h.realExam);
  const pool = (real.length >= 3 ? real : all).slice(0, window);
  if (pool.length < 3) return { level: "noData", attempts: pool.length, passes: pool.filter((p) => p.passed).length, speedGap: 0, errorsMain: false, trend: "flat", usedRealExam: false };
  const passes = pool.filter((p) => p.passed).length;
  const rate = passes / pool.length;
  const fails = pool.filter((p) => !p.passed);
  const slow = fails.filter((p) => p.netWpm < p.required);
  const speedGap = slow.length ? Math.round((slow.reduce((a, p) => a + (p.required - p.netWpm), 0) / slow.length) * 10) / 10 : 0;
  const errFails = fails.filter((p) => p.allowance != null && p.errorPct > p.allowance).length;
  const half = Math.floor(pool.length / 2);
  const recent = pool.slice(0, half).reduce((a, p) => a + p.netWpm, 0) / Math.max(1, half);
  const older = pool.slice(half).reduce((a, p) => a + p.netWpm, 0) / Math.max(1, pool.length - half);
  const trend = recent - older > 1.5 ? "up" : older - recent > 1.5 ? "down" : "flat";
  return {
    level: rate >= 0.8 && pool.length >= 5 ? "ready" : rate >= 0.5 ? "almost" : "notYet",
    attempts: pool.length,
    passes,
    speedGap,
    errorsMain: errFails > slow.length,
    trend,
    usedRealExam: real.length >= 3,
  };
}
