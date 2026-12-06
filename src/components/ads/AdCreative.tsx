"use client";

import type { CSSProperties, ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import type { PublicAd } from "@/lib/shared/ads/schema";
import { adLink } from "@/lib/shared/ads/select";

/**
 * Renders one ad exactly as designed in Admin → Advertising (v2.10.0). Used by the public slots AND by the admin
 * editor's live preview, so what the admin sees is what visitors get. Pure: no data loading, no tracking.
 *
 * Variants: card (inline), compact, banner, sticky (slim bar), floating (small corner card), full (interstitial).
 */
export type CreativeVariant = "card" | "compact" | "banner" | "sticky" | "floating" | "full";
export type CreativeAd = Omit<PublicAd, "_id" | "targeting" | "schedule" | "weight" | "priority" | "caps" | "timing"> & { _id?: string };

function rgba(hex: string, opacity: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
  const n = parseInt(full, 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${Math.max(0, Math.min(100, opacity))}%)`;
}

const FONT_VAR: Record<string, string> = {
  display: "var(--th-font-display)",
  ui: "var(--th-font-ui)",
  serif: "'Cormorant Garamond', Georgia, serif",
  mono: "var(--th-font-type)",
};

export function AdCreative({
  ad,
  variant = "card",
  placement = "preview",
  source = "site",
  preview = false,
  onClick,
  onVideoEnd,
}: {
  ad: CreativeAd;
  variant?: CreativeVariant;
  placement?: string;
  source?: string;
  /** Admin preview: the link doesn't navigate. */
  preview?: boolean;
  onClick?: () => void;
  onVideoEnd?: () => void;
}) {
  const d = ad.design;
  const layout = ad.kind === "text" || !ad.media.url ? "text-only" : d.layout;
  const vars = {
    "--thv-title": d.titleColor || "#fff",
    "--thv-title-size": `${d.titleSize}px`,
    "--thv-title-weight": d.titleWeight,
    "--thv-body": d.bodyColor || "#ccc",
    "--thv-body-size": `${d.bodySize}px`,
    "--thv-text-bg": d.textBgOpacity > 0 ? rgba(d.textBg || "#000", d.textBgOpacity) : "transparent",
    "--thv-text-pad": `${d.textPadding}px`,
    "--thv-bg": `linear-gradient(135deg, ${d.cardBg || "#222"} 0%, ${d.cardBg2 || d.cardBg || "#222"} 100%)`,
    "--thv-border": d.borderColor || "transparent",
    "--thv-radius": `${d.radius}px`,
    "--thv-cta-bg": d.ctaBg || "#7c8cff",
    "--thv-cta": d.ctaColor || "#fff",
    "--thv-cta-radius": d.ctaShape === "pill" ? "999px" : d.ctaShape === "rounded" ? "10px" : "2px",
    "--thv-ratio": d.mediaRatio === "auto" ? "auto" : d.mediaRatio,
    "--thv-fit": d.mediaFit,
    "--thv-focus": d.mediaFocus,
    "--thv-font": FONT_VAR[d.font] || FONT_VAR.display,
    "--thv-align": d.textAlign,
  } as CSSProperties;

  const href = adLink({ _id: ad._id || "preview", name: ad.name, link: ad.link }, placement, source);
  const controls = ad.kind === "video" && ad.video.controls;
  const media =
    layout === "text-only" ? null : ad.kind === "video" ? (
      <span className="th-ad-media">
        <video
          src={ad.media.url}
          poster={ad.media.posterUrl || undefined}
          autoPlay={ad.video.autoplay}
          muted={ad.video.muted}
          loop={ad.video.loop && !ad.video.mustFinish}
          controls={controls}
          playsInline
          preload="metadata"
          aria-label={ad.media.alt || ad.title || "Video"}
          onEnded={onVideoEnd}
        />
      </span>
    ) : (
      <span className="th-ad-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ad.media.url} alt={ad.media.alt || ""} loading="lazy" decoding="async" />
      </span>
    );

  const hasText = !!(ad.brand || ad.title || ad.body || ad.cta);
  const cta = ad.cta ? (
    <span className="th-ad-cta">
      {ad.cta} {ad.link.url && ad.link.newTab && <ExternalLink size={14} aria-hidden="true" />}
    </span>
  ) : null;
  const copy = hasText ? (
    <span className="th-ad-copy">
      {ad.brand && <span className="th-ad-brand">{ad.brand}</span>}
      {ad.title && <strong className="th-ad-head">{ad.title}</strong>}
      {ad.body && <span className="th-ad-body">{ad.body}</span>}
      {controls && ad.link.url && !preview ? (
        <a className="th-ad-cta" href={href} target={ad.link.newTab ? "_blank" : undefined} rel="sponsored noopener" onClick={onClick}>
          {ad.cta || "Learn more"} <ExternalLink size={14} aria-hidden="true" />
        </a>
      ) : cta}
    </span>
  ) : null;

  const className = `th-ad th-adv-${variant} th-ad-l-${layout} th-ad-pos-${d.textPosition} th-ad-a-${d.textAlign}`;
  const inner: ReactNode = (
    <>
      {media}
      {copy}
    </>
  );

  // A video with its own controls can't sit inside a link (pressing play would open the link).
  if (controls || !ad.link.url || preview) {
    return (
      <div className={className} style={vars} onClick={preview ? undefined : !ad.link.url ? undefined : onClick}>
        {inner}
      </div>
    );
  }
  return (
    <a className={className} style={vars} href={href} target={ad.link.newTab ? "_blank" : undefined} rel="sponsored noopener" onClick={onClick}>
      {inner}
    </a>
  );
}
