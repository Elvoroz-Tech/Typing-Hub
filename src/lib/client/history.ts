"use client";

import { lsGet, lsSet } from "./storage";
import type { EngineResult } from "@/hooks/useTypingEngine";
import type { Analysis, MistakeType } from "@/lib/shared/analysis/deep";

/**
 * Compact summaries of the last 40 finished tests, kept in this browser.
 * Powers "vs last test" comparisons, KPI sparklines and the weak-key ranking
 * on the results dashboard — for guests and signed-in users alike.
 */
export interface HistoryItem {
  at: number;
  kind: string;
  wpm: number;
  raw: number;
  accuracy: number;
  consistency: number;
  seconds: number;
  backspaces: number;
  keys: Record<string, number>;
  mistakes: Partial<Record<MistakeType, number>>;
  skills: Record<string, number>;
}

const KEY = "th.history.v1";
const MAX = 40;

export const readHistory = (): HistoryItem[] => (typeof window === "undefined" ? [] : lsGet<HistoryItem[]>(KEY, []).filter((h) => h && typeof h.wpm === "number"));

/** Add a result once (same timestamp+wpm is ignored, so re-renders are safe). Returns history BEFORE this test. */
export function pushHistory(r: EngineResult, a: Analysis, kind: string, at: number): HistoryItem[] {
  const all = readHistory();
  const prev = all.filter((h) => h.at !== at);
  if (r.elapsedSec < 5) return prev;
  if (!all.some((h) => h.at === at)) {
    const item: HistoryItem = {
      at,
      kind,
      wpm: Math.round(r.wpm),
      raw: Math.round(r.rawWpm),
      accuracy: r.accuracy,
      consistency: r.consistency,
      seconds: Math.round(r.elapsedSec),
      backspaces: r.backspaces,
      keys: Object.fromEntries(Object.entries(r.problemKeys).sort((x, y) => y[1] - x[1]).slice(0, 12)),
      mistakes: Object.fromEntries(Object.entries(a.mistakes).filter(([, n]) => n > 0)),
      skills: Object.fromEntries(a.skills.map((s) => [s.id, s.value])),
    };
    lsSet(KEY, [...prev, item].slice(-MAX));
  }
  return prev;
}
