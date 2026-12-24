"use client";

import { track } from "@/lib/client/analytics";

import { useCallback } from "react";
import { api } from "@/lib/client/api";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { useAuth, type ClientUser } from "@/components/providers/AuthProvider";
import type { EngineResult } from "./useTypingEngine";
import type { TestResultInput } from "@/lib/shared/validators";
import { ACHIEVEMENTS } from "@/lib/shared/progress";
import { toast } from "@/lib/client/alerts";

export type SaveOutcome = { saved: "account" | "local" | "skipped" | "queued"; xp?: number; resultId?: string };

export interface SaveMeta {
  kind: TestResultInput["kind"];
  examId?: string | null;
  mode?: string;
  language: string;
  netWpm?: number | null;
  passed?: boolean | null;
  mistakes?: { full: number; half: number } | null;
}

const PENDING_KEY = "th.pending.results.v1";

/** Send results that were saved while offline. Called when the browser comes back online. */
export async function syncPendingResults(): Promise<number> {
  const q = lsGet<TestResultInput[]>(PENDING_KEY, []);
  if (!q.length) return 0;
  let sent = 0;
  const keep: TestResultInput[] = [];
  for (const p of q) {
    const res = await api("/api/user/profile/results", { body: p });
    if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401)) sent++;
    else keep.push(p);
  }
  lsSet(PENDING_KEY, keep);
  return sent;
}

export interface GuestStats {
  tests: number;
  bestWpm: number;
  totalSec: number;
  last: { wpm: number; acc: number; at: number }[];
}

/** Saves to the account when signed in, otherwise to this browser (imported on sign-in). */
export function useSaveResult() {
  const { user, setUser } = useAuth();

  return useCallback(
    async (r: EngineResult, meta: SaveMeta): Promise<{ saved: "account" | "local" | "skipped" | "queued"; xp?: number; resultId?: string }> => {
      // Games send no typed text, only counters: judge by correct characters (before v2.12 every game result was dropped here).
      if (r.elapsedSec < 5 || Math.max(r.typed.length, meta.kind === "game" ? r.correctChars : 0) < 5) return { saved: "skipped" };
      track(meta.kind === "game" ? "game_complete" : "test_complete", {
        kind: meta.kind,
        mode: meta.mode?.slice(0, 40),
        exam: meta.examId ?? undefined,
        language: meta.language,
        wpm: Math.round(r.wpm),
        accuracy: Math.round(r.accuracy),
        seconds: Math.round(r.elapsedSec),
        signed_in: !!user,
      });
      const keys = Object.fromEntries(Object.entries(r.problemKeys).filter(([k]) => k.length <= 4).slice(0, 40));
      const payload: TestResultInput = {
        kind: meta.kind,
        examId: meta.examId ?? null,
        mode: meta.mode?.slice(0, 40),
        language: meta.language,
        durationSec: Math.max(1, Math.round(r.elapsedSec)),
        wpm: Math.min(300, r.wpm),
        rawWpm: Math.min(400, r.rawWpm),
        netWpm: meta.netWpm ?? null,
        accuracy: r.accuracy,
        consistency: r.consistency,
        correctChars: r.correctChars,
        errorChars: r.errorKeystrokes,
        totalChars: r.totalKeystrokes,
        passed: meta.passed ?? null,
        mistakes: meta.mistakes ?? null,
        problemKeys: keys,
      };
      // durationSec is rounded — recompute wpm against it so the server's plausibility check matches.
      payload.wpm = Math.round((r.correctChars / 5 / (payload.durationSec / 60)) * 10) / 10;
      payload.accuracy = r.totalKeystrokes ? Math.round(((r.totalKeystrokes - r.errorKeystrokes) / r.totalKeystrokes) * 1000) / 10 : 100;

      if (user) {
        const res = await api<{ user: ClientUser; xpGained: number; unlocked: string[]; resultId: string }>("/api/user/profile/results", { body: payload });
        if (!res.ok && res.status === 0) {
          // Offline: keep it and send it when the connection is back (see syncPendingResults).
          const q = lsGet<TestResultInput[]>(PENDING_KEY, []);
          q.push(payload);
          lsSet(PENDING_KEY, q.slice(-100));
          return { saved: "queued" };
        }
        if (res.ok) {
          setUser(res.data.user);
          for (const id of res.data.unlocked || []) {
            const a = ACHIEVEMENTS.find((x) => x.id === id);
            if (a) toast(`Achievement unlocked: ${a.title}`, "success");
          }
          return { saved: "account", xp: res.data.xpGained, resultId: res.data.resultId };
        }
      }
      const list = lsGet<TestResultInput[]>(LS.guestResults, []);
      list.push(payload);
      lsSet(LS.guestResults, list.slice(-50));
      const g = lsGet<GuestStats>(LS.guestStats, { tests: 0, bestWpm: 0, totalSec: 0, last: [] });
      g.tests++;
      g.bestWpm = Math.max(g.bestWpm, Math.round(payload.wpm));
      g.totalSec += payload.durationSec;
      g.last = [...g.last, { wpm: Math.round(payload.wpm), acc: Math.round(payload.accuracy), at: Date.now() }].slice(-30);
      lsSet(LS.guestStats, g);
      return { saved: "local" };
    },
    [user, setUser],
  );
}
