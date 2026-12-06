"use client";

/** Safe localStorage helpers (private mode / storage disabled never crash the app). */
export function lsGet<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function lsSet(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or disabled — ignore */
  }
}
export function lsDel(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const LS = {
  settings: "th.settings.v2",
  guestResults: "th.guest.results.v2",
  guestStats: "th.guest.stats.v2",
  examHistory: "th.exam.history.v2",
  games: "th.games.v2",
  drills: "th.drills.v2",
  daily: "th.daily.v2",
  /** Ad memory (v2.10.0): last seen per ad, placement caps, interstitial times. */
  ads: "th.ads.v2",
} as const;
