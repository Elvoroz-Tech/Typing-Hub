"use client";

import { useMemo } from "react";
import { ExternalLink } from "lucide-react";
import { REFORIX_CREATIVES, adHref, type Creative } from "@/data/ads";

export function pickCreative(seed?: number): Creative {
  const i = seed != null ? seed % REFORIX_CREATIVES.length : Math.floor(Math.random() * REFORIX_CREATIVES.length);
  return REFORIX_CREATIVES[i];
}

export function ReforixCard({ variant = "wide", placement, creative }: { variant?: "wide" | "compact" | "full"; placement: string; creative?: Creative }) {
  const c = useMemo(() => creative || pickCreative(), [creative]);
  return (
    <a className={`th-ad th-ad-${variant}`} href={adHref(c, placement)} target="_blank" rel="sponsored noopener">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={c.image} alt={c.imageAlt} className="th-ad-img" loading="lazy" width={520} height={500} />
      <span className="th-ad-copy">
        <span className="th-ad-brand">Reforix</span>
        <strong className="th-ad-head">{c.headline}</strong>
        <span className="th-ad-body">{c.body}</span>
        <span className="th-ad-cta">
          {c.cta} <ExternalLink size={14} aria-hidden="true" />
        </span>
      </span>
    </a>
  );
}
