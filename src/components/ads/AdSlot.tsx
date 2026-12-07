"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { placementById } from "@/data/adPlacements";
import type { PublicAd } from "@/lib/shared/ads/schema";
import { AdCreative, type CreativeVariant } from "./AdCreative";
import { useAds } from "./AdsProvider";

/**
 * An inline ad position (v2.10.0): `<AdSlot id="exam.results" />`. The id must be listed in src/data/adPlacements.ts.
 * What shows here — one ad, several side by side (stack), a rotating carousel, or nothing — is decided in
 * Admin → Advertising → Placements. Renders nothing while ads are off, for Pro / Ad-free members, or when no ad fits.
 * An impression is counted once, when at least half of the ad has been on screen.
 */
const closedKey = "th.ads.closed";
const isClosed = (id: string) => {
  try {
    return (JSON.parse(sessionStorage.getItem(closedKey) || "[]") as string[]).includes(id);
  } catch {
    return false;
  }
};
const close = (id: string) => {
  try {
    const list = JSON.parse(sessionStorage.getItem(closedKey) || "[]") as string[];
    sessionStorage.setItem(closedKey, JSON.stringify([...new Set([...list, id])]));
  } catch {
    /* private mode */
  }
};

export function AdSlot({ id, variant, className = "" }: { id: string; variant?: CreativeVariant; className?: string }) {
  const ads = useAds();
  const path = usePathname() || "/";
  const def = placementById(id);
  const cfg = ads.config(id);
  const [chosen, setChosen] = useState<PublicAd[]>([]);
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [ready, setReady] = useState(false);

  // Choose after mount and again on every page change (never during server rendering).
  useEffect(() => {
    if (!ads.active || !cfg || isClosed(id)) {
      setChosen([]);
      return;
    }
    // v2.11.0: answered together with the page's other slots, most useful places first.
    const cancel = ads.request(id, (list) => {
      setChosen(list);
      setIndex(0);
      setHidden(false);
    });
    return cancel;
  }, [ads.active, cfg, id, path]); // eslint-disable-line react-hooks/exhaustive-deps
  // Free this slot's share of the page limit when it goes away (v2.11.0).
  useEffect(() => () => ads.release(id), [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Delay (sticky / floating).
  useEffect(() => {
    setReady(false);
    const t = window.setTimeout(() => setReady(true), (cfg?.delaySeconds || 0) * 1000);
    return () => window.clearTimeout(t);
  }, [cfg?.delaySeconds, path]);

  // Carousel (paused while the visitor types).
  useEffect(() => {
    if (cfg?.rotation !== "carousel" || chosen.length < 2 || ads.typing) return;
    const t = window.setInterval(() => document.visibilityState === "visible" && setIndex((i) => (i + 1) % chosen.length), (cfg.carouselSeconds || 8) * 1000);
    return () => window.clearInterval(t);
  }, [cfg?.rotation, cfg?.carouselSeconds, chosen.length, ads.typing]);

  if (!def || !cfg || !chosen.length || hidden || !ready) return null;
  const type = def.type;
  // While typing no ad is visible anywhere: fixed ones are removed, inline ones keep their space (no page jump) but
  // are invisible and not counted.
  if (ads.typing && (type === "sticky" || type === "floating")) return null;
  const v: CreativeVariant = variant || (type === "sticky" ? "sticky" : type === "floating" ? "floating" : type === "banner" ? "banner" : type === "rail" ? "rail" : "card");
  const shown = cfg.rotation === "stack" ? chosen : [chosen[Math.min(index, chosen.length - 1)]];
  const closeBtn = cfg.closable && (type === "sticky" || type === "floating" || type === "banner" || type === "rail") && (
    <button className="th-adslot-close" aria-label="Close" onClick={() => { close(id); setHidden(true); ads.release(id); }}>
      <X size={14} />
    </button>
  );

  return (
    <aside
      className={`th-adslot th-adslot-${type} ${cfg.rotation === "stack" && shown.length > 1 ? "th-adslot-stack" : ""} ${className}`}
      aria-label={ads.label}
      style={{ maxWidth: type === "inline" || type === "banner" ? cfg.maxWidth : undefined, textAlign: cfg.align }}
      data-placement={id}
      data-paused={ads.typing || undefined}
      aria-hidden={ads.typing || undefined}
    >
      <div className="th-adslot-top">
        <span className="th-ad-tag">{shown[0].label || ads.label}</span>
        {closeBtn}
      </div>
      <div className="th-adslot-items">
        {shown.map((ad) => (
          <Seen key={ad._id} paused={ads.typing} onSeen={() => ads.impression(ad, id)}>
            <AdCreative ad={ad} variant={v} placement={id} source={ads.source} onClick={() => ads.track(ad._id, id, "c")} />
          </Seen>
        ))}
      </div>
      {cfg.rotation === "carousel" && chosen.length > 1 && (
        <div className="th-adslot-dots" role="tablist" aria-label="Ads">
          {chosen.map((a, i) => (
            <button key={a._id} role="tab" aria-selected={i === index} aria-label={`Ad ${i + 1}`} onClick={() => setIndex(i)} />
          ))}
        </div>
      )}
    </aside>
  );
}

/** Calls onSeen once when at least half of the child has been visible. */
function Seen({ children, onSeen, paused }: { children: React.ReactNode; onSeen: () => void; paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || done.current || paused) return;
    if (typeof IntersectionObserver === "undefined") {
      done.current = true;
      onSeen();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!done.current && entries.some((e) => e.intersectionRatio >= 0.5)) {
          done.current = true;
          onSeen();
          io.disconnect();
        }
      },
      { threshold: [0.5] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className="th-adslot-item">{children}</div>;
}
