"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { features } from "@/config/site";
import { INTERSTITIALS, type InterstitialPlacement } from "@/data/ads";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { useAuth } from "@/components/providers/AuthProvider";
import { ReforixCard, pickCreative } from "./ReforixCreative";

/**
 * Timed interstitial ads (15 s / 5 s unskippable, or skippable after N s).
 * Frequency-capped per placement so nobody sees the same break twice in a row.
 * When ads are disabled, `gate(fn)` simply runs `fn` immediately.
 */
export function useInterstitial(placement: InterstitialPlacement) {
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const { user } = useAuth();
  const adFree = !!(user?.subscription?.pro || user?.perks?.adFree); // Pro / Ad-free members never see interstitials

  const gate = useCallback(
    (fn: () => void) => {
      if (!features.ads || adFree) return fn();
      const cfg = INTERSTITIALS[placement];
      const seen = lsGet<Record<string, number>>(LS.adsSeen, {});
      if (seen[placement] && Date.now() - seen[placement] < cfg.capMinutes * 60000) return fn();
      pending.current = fn;
      setOpen(true);
    },
    [placement, adFree],
  );

  const done = useCallback(() => {
    const seen = lsGet<Record<string, number>>(LS.adsSeen, {});
    seen[placement] = Date.now();
    lsSet(LS.adsSeen, seen);
    setOpen(false);
    const fn = pending.current;
    pending.current = null;
    fn?.();
  }, [placement]);

  const modal = open ? <InterstitialModal placement={placement} onDone={done} /> : null;
  return { gate, modal };
}

function InterstitialModal({ placement, onDone }: { placement: InterstitialPlacement; onDone: () => void }) {
  const cfg = INTERSTITIALS[placement];
  const [left, setLeft] = useState<number>(cfg.seconds);
  const [creative] = useState(() => pickCreative());
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Countdown only runs while the tab is visible (no "watching" a hidden tab).
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = cfg.seconds - left;
  const canSkip = left === 0 || (cfg.skipAfter !== null && elapsed >= cfg.skipAfter);

  useEffect(() => {
    if (canSkip) btn.current?.focus();
  }, [canSkip]);

  return (
    <div className="th-inter-backdrop" role="dialog" aria-modal="true" aria-label="Sponsored message">
      <div className="th-inter">
        <div className="th-inter-top">
          <span className="th-ad-tag">Sponsored</span>
          <div className="th-inter-ring" aria-hidden="true" style={{ ["--p" as string]: `${(elapsed / cfg.seconds) * 100}%` }}>
            {left}
          </div>
        </div>
        <ReforixCard variant="full" placement={placement} creative={creative} />
        <div className="th-inter-foot">
          <span className="th-faint" aria-live="polite">
            {canSkip ? "Thanks for supporting free practice." : cfg.skipAfter !== null ? `You can skip in ${cfg.skipAfter - elapsed}s` : `Your test starts in ${left}s`}
          </span>
          <button ref={btn} className="th-btn th-btn-primary" disabled={!canSkip} onClick={onDone}>
            {left === 0 ? "Continue" : canSkip ? "Skip ad" : `Wait ${left}s`}
          </button>
        </div>
      </div>
    </div>
  );
}
