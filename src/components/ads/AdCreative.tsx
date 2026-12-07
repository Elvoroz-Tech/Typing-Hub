"use client";

import { useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import { ExternalLink } from "lucide-react";
import type { PublicAd } from "@/lib/shared/ads/schema";
import { adLink, mediaDisplaySize } from "@/lib/shared/ads/select";

/**
 * Renders one ad exactly as designed in Admin → Advertising (v2.10.0). Used by the public slots AND by the admin
 * editor's live preview, so what the admin sees is what visitors get. Pure: no data loading, no tracking.
 *
 * Variants: card (inline), compact, banner, sticky (slim bar), floating (small corner card), full (interstitial),
 * rail (tall card in the empty space beside the page on wide screens, v2.11.0).
 *
 * v2.11.0 — image / video size: `design.mediaSize` (fixed px or % of the file's real size) → --thv-mw / --thv-mh /
 * --thv-mar on the creative and the `-sized` class. Never wider than the space it has (keeps its shape).
 */
export type CreativeVariant = "card" | "compact" | "banner" | "sticky" | "floating" | "full" | "rail";
/** Variants whose picture is a small fixed thumbnail — the size setting doesn't apply there. */
const THUMB_VARIANTS: CreativeVariant[] = ["sticky", "compact"];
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
  classBase = "th-ad",
  onClick,
  onVideoEnd,
  onMediaError,
  onMediaSize,
}: {
  ad: CreativeAd;
  variant?: CreativeVariant;
  placement?: string;
  source?: string;
  /** Admin preview: the link doesn't navigate. */
  preview?: boolean;
  /**
   * Class-name base. Public site: "th-ad". The admin preview passes "tya-cv" (same styles, copied in admin.css) because
   * ad blockers / browser shields hide elements with ad-like class names — the preview would show only its label.
   */
  classBase?: string;
  onClick?: () => void;
  onVideoEnd?: () => void;
  /** The image or video failed to load (wrong address, or blocked). */
  onMediaError?: () => void;
  /** The file's real size once it has loaded (the editor stores it with the ad). */
  onMediaSize?: (width: number, height: number) => void;
}) {
  const d = ad.design;
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const natural = ad.media.width > 0 && ad.media.height > 0 ? { width: ad.media.width, height: ad.media.height } : measured || { width: 0, height: 0 };
  const box = THUMB_VARIANTS.includes(variant) ? null : mediaDisplaySize(d.mediaSize, natural);
  const loaded = (e: SyntheticEvent<HTMLImageElement | HTMLVideoElement>) => {
    const el = e.currentTarget;
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
    const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
    if (w > 0 && h > 0) {
      if (!measured || measured.width !== w || measured.height !== h) setMeasured({ width: w, height: h });
      onMediaSize?.(w, h);
    }
  };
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
    ...(box ? {
      "--thv-mw": box.w ? `${box.w}px` : "auto",
      "--thv-mh": box.h && !box.w ? `${box.h}px` : "auto",
      "--thv-mar": box.w && box.h ? `${box.w} / ${box.h}` : d.mediaRatio === "auto" ? "auto" : d.mediaRatio,
    } : {}),
  } as CSSProperties;

  const href = adLink({ _id: ad._id || "preview", name: ad.name, link: ad.link }, placement, source);
  const controls = ad.kind === "video" && ad.video.controls;
  const media =
    layout === "text-only" ? null : ad.kind === "video" ? (
      <span className={`${classBase}-media`}>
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
          onError={onMediaError}
          onLoadedMetadata={loaded}
        />
      </span>
    ) : (
      <span className={`${classBase}-media`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ad.media.url} alt={ad.media.alt || ""} loading="lazy" decoding="async" onError={onMediaError} onLoad={loaded} width={box?.w || undefined} height={box?.w && box?.h ? box.h : undefined} />
      </span>
    );

  // Where a click goes: the whole ad (default) or only the button. A video with its own player controls can't sit
  // inside a link (pressing play would open it), so then only the button links.
  const linked = !!ad.link.url;
  const wholeClick = linked && ad.link.clickArea !== "button" && !controls;
  const buttonLink = linked && !wholeClick;
  const target = ad.link.newTab ? "_blank" : undefined;
  const ctaLabel = ad.cta || (buttonLink ? "Learn more" : "");
  const ctaInner = (
    <>
      {ctaLabel} {linked && ad.link.newTab && <ExternalLink size={14} aria-hidden="true" />}
    </>
  );
  const cta = !ctaLabel ? null : buttonLink && !preview ? (
    <a className={`${classBase}-cta`} href={href} target={target} rel="sponsored noopener" onClick={onClick}>{ctaInner}</a>
  ) : (
    <span className={`${classBase}-cta`}>{ctaInner}</span>
  );
  const hasText = !!(ad.brand || ad.title || ad.body || cta);
  const copy = hasText ? (
    <span className={`${classBase}-copy`}>
      {ad.brand && <span className={`${classBase}-brand`}>{ad.brand}</span>}
      {ad.title && <strong className={`${classBase}-head`}>{ad.title}</strong>}
      {ad.body && <span className={`${classBase}-body`}>{ad.body}</span>}
      {cta}
    </span>
  ) : null;

  const b = classBase;
  const sized = box && layout !== "text-only" ? ` ${b}-sized ${b}-ma-${d.mediaSize?.align || "center"}` : "";
  const className = `${b} ${b}v-${variant} ${b}-l-${layout} ${b}-pos-${d.textPosition} ${b}-a-${d.textAlign}${sized}${wholeClick ? ` ${b}-click` : ""}`;
  const inner: ReactNode = (
    <>
      {media}
      {copy}
    </>
  );

  if (!wholeClick || preview) {
    return (
      <div className={className} style={vars} title={preview && linked ? `${wholeClick ? "Whole ad" : "Button"} opens ${ad.link.url}` : undefined}>
        {inner}
      </div>
    );
  }
  return (
    <a className={className} style={vars} href={href} target={target} rel="sponsored noopener" onClick={onClick} aria-label={[ad.brand, ad.title, ad.cta].filter(Boolean).join(" — ") || ad.media.alt || "Sponsored link"}>
      {inner}
    </a>
  );
}
