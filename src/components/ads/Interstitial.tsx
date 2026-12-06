"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlacementConfig, PublicAd } from "@/lib/shared/ads/schema";
import { resolveTiming } from "@/lib/shared/ads/select";
import { AdCreative } from "./AdCreative";
import { useAds } from "./AdsProvider";

/**
 * Timed full-screen ads (v2.10.0). Wrap an action: `const { gate, modal } = useInterstitial("exam.start")`, then
 * `gate(() => start())` and render `{modal}`. Seconds, skippable / unskippable, "skip after N s", the frequency cap
 * and which ad shows are set in Admin → Advertising (per placement, and an ad may bring its own timing).
 * When no ad applies (ads off, Pro, capped, nothing targeted) `gate(fn)` runs `fn` at once.
 */
export function useInterstitial(placement: string) {
  const ads = useAds();
  const [open, setOpen] = useState<{ ad: PublicAd; cfg: PlacementConfig } | null>(null);
  const pending = useRef<(() => void) | null>(null);

  const gate = useCallback(
    (fn: () => void) => {
      const cfg = ads.config(placement);
      // Never interrupt someone who is typing.
      if (!ads.active || ads.typing || !cfg || !ads.placementDue(placement, cfg.capMinutes) || !ads.interstitialAllowed()) return fn();
      const [ad] = ads.pick(placement);
      if (!ad) return fn();
      pending.current = fn;
      ads.markInterstitial(placement);
      ads.impression(ad, placement);
      setOpen({ ad, cfg });
    },
    [ads, placement],
  );

  const done = useCallback(
    (how: "s" | "f") => {
      if (open) ads.track(open.ad._id, placement, how);
      setOpen(null);
      const fn = pending.current;
      pending.current = null;
      fn?.();
    },
    [ads, open, placement],
  );

  const modal = open ? <InterstitialModal ad={open.ad} cfg={open.cfg} placement={placement} label={open.ad.label || ads.label} source={ads.source} onClick={() => ads.track(open.ad._id, placement, "c")} onDone={done} /> : null;
  return { gate, modal };
}

function InterstitialModal({
  ad, cfg, placement, label, source, onClick, onDone,
}: { ad: PublicAd; cfg: PlacementConfig; placement: string; label: string; source: string; onClick: () => void; onDone: (how: "s" | "f") => void }) {
  const t = resolveTiming(ad, cfg);
  const [left, setLeft] = useState<number>(t.seconds);
  const mustWatch = ad.kind === "video" && ad.video.mustFinish;
  const [videoDone, setVideoDone] = useState(!mustWatch);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Countdown only runs while the tab is visible (no "watching" a hidden tab).
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = t.seconds - left;
  const finished = left === 0 && videoDone;
  const canSkip = finished || (t.skipAfter !== null && elapsed >= t.skipAfter && videoDone);

  useEffect(() => {
    if (canSkip) btn.current?.focus();
  }, [canSkip]);

  const status = finished
    ? "Thanks for supporting free practice."
    : !videoDone && left === 0
      ? "Continue unlocks when the video ends."
      : t.skipAfter !== null && !canSkip
        ? `You can skip in ${Math.max(0, t.skipAfter - elapsed)}s`
        : t.skipAfter === null
          ? `Continues in ${left}s`
          : "";

  return (
    <div className="th-inter-backdrop" role="dialog" aria-modal="true" aria-label={label} data-placement={placement}>
      <div className="th-inter">
        <div className="th-inter-top">
          <span className="th-ad-tag">{label}</span>
          {t.showCountdown && (
            <div className="th-inter-ring" aria-hidden="true" style={{ ["--p" as string]: `${(elapsed / t.seconds) * 100}%` }}>
              {left}
            </div>
          )}
        </div>
        <AdCreative ad={ad} variant="full" placement={placement} source={source} onClick={onClick} onVideoEnd={() => setVideoDone(true)} />
        <div className="th-inter-foot">
          <span className="th-faint" aria-live="polite">{status}</span>
          <button ref={btn} className="th-btn th-btn-primary" disabled={!canSkip} onClick={() => onDone(finished ? "f" : "s")}>
            {finished ? "Continue" : canSkip ? "Skip ad" : `Wait ${left}s`}
          </button>
        </div>
      </div>
    </div>
  );
}
