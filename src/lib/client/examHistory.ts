"use client";

import { lsGet, lsSet, LS } from "@/lib/client/storage";
import type { ExamAttempt } from "@/lib/shared/readiness";

const MAX = 300;

/** Every exam attempt is kept in this browser (works for guests too; synced profiles keep their own history). */
export function recordAttempt(a: ExamAttempt) {
  const list = lsGet<ExamAttempt[]>(LS.examHistory, []);
  list.push(a);
  lsSet(LS.examHistory, list.slice(-MAX));
}

export const getAttempts = (): ExamAttempt[] => lsGet<ExamAttempt[]>(LS.examHistory, []);
