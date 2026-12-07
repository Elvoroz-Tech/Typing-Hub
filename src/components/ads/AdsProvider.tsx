"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { features } from "@/config/site";
import { useAuth } from "@/components/providers/AuthProvider";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import type { AdFeed, PlacementConfig, PublicAd } from "@/lib/shared/ads/schema";
import { deviceFor, matchAny, pickAds } from "@/lib/shared/ads/select";
import { placementById, placementRank } from "@/data/adPlacements";

/**
 * Loads the ad feed once per visit and decides, in the browser, which ad each placement shows (v2.10.0).
 * Nothing is loaded on admin pages, while ads are off in the build, or for Pro / Ad-free members.
 *
 * Per-visitor memory (localStorage, this browser only): when each ad was last seen (24 h, for per-visitor caps),
 * the round-robin position of "sequence" placements, when each placement last showed (frequency caps) and when
 * interstitials were shown (hourly limit). Counters go to the server in small batches (no visitor id).
 *
 * v2.11.0 — calmer pages: at most `maxPerPage` ad slots are filled on one page (first come, top of the page first;
 * full-screen ads don't count) and, with `oncePerPage`, the same ad never shows twice on one page.
 */
interface Memory { seen: Record<string, number[]>; seq: Record<string, number>; place: Record<string, number>; inter: number[] }
type TrackType = "i" | "c" | "s" | "f";

interface AdsCtx {
  /** Ads may show on this page for this visitor. */
  active: boolean;
  /** The visitor is typing (a test / game / drill is running, or keys were pressed in a text box in the last seconds). */
  typing: boolean;
  label: string;
  source: string;
  config: (placement: string) => PlacementConfig | null;
  /** Choose ads for a placement now (respects caps, pages, device, schedule, and the per-page limits). */
  pick: (placement: string) => PublicAd[];
  /** A slot was closed or removed — its share of the page limit is free again. */
  release: (placement: string) => void;
  /**
   * Ask for ads for a slot. Requests made at about the same moment (a page opening) are answered together in
   * placement-rank order (side rails and "below the test" first), so the most useful slots get ads first.
   * Returns a cancel function.
   */
  request: (placement: string, done: (ads: PublicAd[]) => void) => () => void;
  impression: (ad: PublicAd, placement: string) => void;
  track: (adId: string, placement: string, t: TrackType) => void;
  placementDue: (placement: string, capMinutes: number) => boolean;
  interstitialAllowed: () => boolean;
  markInterstitial: (placement: string) => void;
}

const Ctx = createContext<AdsCtx | null>(null);
const DAY = 86_400_000;

const readMem = (): Memory => {
  const m = lsGet<Partial<Memory>>(LS.ads, {});
  const now = Date.now();
  const seen: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(m.seen || {})) {
    const keep = (Array.isArray(v) ? v : []).filter((t) => now - t < DAY);
    if (keep.length) seen[k] = keep.slice(-200);
  }
  return { seen, seq: m.seq || {}, place: m.place || {}, inter: (m.inter || []).filter((t) => now - t < DAY) };
};

export function AdsProvider({ children }: { children: ReactNode }) {
  const path = usePathname() || "/";
  const { user, loading } = useAuth();
  const [feed, setFeed] = useState<AdFeed | null>(null);
  const queue = useRef<{ a: string; p: string; t: TrackType }[]>([]);
  /** Which ads each slot shows on the current page (per-page limit and "once per page"). */
  const onPage = useRef<{ path: string; slots: Map<string, string[]> }>({ path, slots: new Map() });
  const pending = useRef<{ p: string; done: (ads: PublicAd[]) => void; off: boolean }[]>([]);
  const timer = useRef(0);
  const isAdmin = path.startsWith("/admin");
  const typing = useTypingNow();

  useEffect(() => {
    if (!features.ads || isAdmin || feed) return;
    let stop = false;
    fetch("/api/campaigns/live", { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .then((f: AdFeed | null) => !stop && f && setFeed(f))
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [isAdmin, feed]);

  const flush = useCallback((beacon = false) => {
    while (queue.current.length) {
      const events = queue.current.splice(0, 30);
      const body = JSON.stringify({ events });
      try {
        if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/campaigns/event", new Blob([body], { type: "application/json" }));
        else fetch("/api/campaigns/event", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      } catch {
        /* counters are best-effort */
      }
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => flush(), 4000);
    const hide = () => document.visibilityState === "hidden" && flush(true);
    const leave = () => flush(true);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, [flush]);

  const adFree = !!(user?.subscription?.pro || user?.perks?.adFree);
  const s = feed?.settings;
  const active =
    features.ads && !isAdmin && !loading && !!feed?.enabled && !!s && !adFree && (s.showToMembers || !user) && !matchAny(s.hidePaths, path);

  const value = useMemo<AdsCtx>(() => {
    const config = (p: string) => feed?.placements?.[p] || null;
    let pick: AdsCtx["pick"] = () => [];
    const track = (a: string, p: string, t: TrackType) => {
      if (!s?.trackStats || !/^[a-f0-9]{24}$/.test(a)) return;
      queue.current.push({ a, p, t });
      if (queue.current.length >= 20) flush();
    };
    return {
      active,
      typing,
      label: s?.label || "Sponsored",
      source: s?.utmSource || "site",
      config,
      pick: (pick = (p) => {
        const cfg = config(p);
        if (!active || !cfg || !feed?.ads?.length) return [];
        const page = onPage.current;
        if (page.path !== path) onPage.current = { path, slots: new Map() };
        const slots = onPage.current.slots;
        const counts = placementById(p)?.type !== "interstitial";
        let pool = feed.ads;
        if (counts) {
          slots.delete(p);
          if ((s?.maxPerPage ?? 0) > 0 && slots.size >= (s?.maxPerPage ?? 0)) return [];
          if (s?.oncePerPage !== false) {
            const used = new Set([...slots.values()].flat());
            pool = feed.ads.filter((a) => !used.has(a._id));
          }
        }
        const mem = readMem();
        const chosen = pickAds(pool, cfg, { placement: p, path, device: deviceFor(window.innerWidth), signedIn: !!user, now: new Date(), seen: mem.seen }, Math.random, mem.seq[p] || 0);
        if (cfg.rotation === "sequence" && chosen.length) {
          mem.seq[p] = (mem.seq[p] || 0) + 1;
          lsSet(LS.ads, mem);
        }
        if (counts && chosen.length) slots.set(p, chosen.map((a) => a._id));
        return chosen;
      }),
      request: (p, done) => {
        const job = { p, done, off: false };
        pending.current.push(job);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          const jobs = pending.current.splice(0).filter((j) => !j.off);
          jobs.sort((a, b) => placementRank(a.p) - placementRank(b.p));
          for (const j of jobs) j.done(pick(j.p));
        }, 120);
        return () => {
          job.off = true;
        };
      },
      release: (p) => {
        onPage.current.slots.delete(p);
      },
      impression: (ad, p) => {
        const mem = readMem();
        (mem.seen[ad._id] ||= []).push(Date.now());
        lsSet(LS.ads, mem);
        track(ad._id, p, "i");
      },
      track,
      placementDue: (p, capMinutes) => {
        if (capMinutes <= 0) return true;
        const last = readMem().place[p];
        return !last || Date.now() - last >= capMinutes * 60_000;
      },
      interstitialAllowed: () => {
        if (!s) return false;
        const inter = readMem().inter;
        const now = Date.now();
        if (s.maxInterstitialsPerHour > 0 && inter.filter((t) => now - t < 3_600_000).length >= s.maxInterstitialsPerHour) return false;
        if (s.interstitialGapSeconds > 0 && inter.length && now - Math.max(...inter) < s.interstitialGapSeconds * 1000) return false;
        return true;
      },
      markInterstitial: (p) => {
        const mem = readMem();
        mem.place[p] = Date.now();
        mem.inter.push(Date.now());
        lsSet(LS.ads, mem);
      },
    };
  }, [active, typing, feed, s, path, user, flush]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const OFF: AdsCtx = {
  active: false, typing: false, label: "Sponsored", source: "site", config: () => null, pick: () => [], release: () => {}, request: () => () => {}, impression: () => {}, track: () => {},
  placementDue: () => false, interstitialAllowed: () => false, markInterstitial: () => {},
};

export const useAds = () => useContext(Ctx) || OFF;

/**
 * True while the visitor is typing — no ad shows anywhere until the typing is finished (v2.10.1):
 *  - every typing surface (home test, exams, drills, daily, games, tools) sets `html[data-th-typing]` from the first
 *    key until the test / game ends (src/lib/client/typingFocus.ts → holdTypingChrome);
 *  - other text boxes: any key pressed in an input, textarea or typing zone counts for 8 seconds after the last key.
 */
const IDLE_AFTER_KEY_MS = 8000;
function useTypingNow(): boolean {
  const [held, setHeld] = useState(false);
  const [keys, setKeys] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const read = () => setHeld(html.hasAttribute("data-th-typing"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(html, { attributes: true, attributeFilter: ["data-th-typing"] });
    let timer = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key.length > 1 && e.key !== "Backspace" && e.key !== "Enter" && e.key !== "Process")) return;
      const t = e.target as HTMLElement | null;
      const editable = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName) || !!t.closest("[data-typing-zone], .th-test, .th-game, .th-examview"));
      if (!editable || t.closest("[role=search], .th-cmd, .th-header")) return;
      setKeys(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setKeys(false), IDLE_AFTER_KEY_MS);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      mo.disconnect();
      window.removeEventListener("keydown", onKey, { capture: true });
      window.clearTimeout(timer);
    };
  }, []);
  return held || keys;
}
