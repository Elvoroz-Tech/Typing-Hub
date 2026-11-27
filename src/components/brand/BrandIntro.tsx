"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { siteConfig, features } from "@/config/site";
import { BRAND_INTRO_ATTR } from "@/lib/client/brandIntro";
import { useI18n } from "@/components/providers/I18nProvider";

type Stage = "closed" | "open" | "leaving";

/**
 * Door intro: two doors with the Elvoroz mark on the seam swing open and
 * reveal "Welcome to the Elvoroz family". The markup is server-rendered but
 * hidden by CSS unless the head script set html[data-th-intro], so it appears
 * on the very first paint when due and costs nothing otherwise.
 */
export function BrandIntro() {
  const { L } = useI18n();
  const [stage, setStage] = useState<Stage>("closed");
  const timers = useRef<number[]>([]);
  const skipRef = useRef<HTMLButtonElement>(null);

  const finish = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setStage("leaving");
    timers.current.push(window.setTimeout(() => document.documentElement.removeAttribute(BRAND_INTRO_ATTR), 550));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute(BRAND_INTRO_ATTR)) return;
    const reduce =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches || root.getAttribute("data-a11y-motion") === "reduce";
    const t = timers.current;
    t.push(window.setTimeout(() => setStage("open"), reduce ? 50 : 650));
    t.push(window.setTimeout(finish, reduce ? 2200 : 3700));
    skipRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (!root.hasAttribute(BRAND_INTRO_ATTR)) return;
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      t.forEach((id) => window.clearTimeout(id));
    };
  }, [finish]);

  if (!features.brandIntro) return null;
  const { logos, name: brand } = siteConfig.publisher;

  return (
    <div
      className="th-intro"
      data-stage={stage}
      role="dialog"
      aria-modal="true"
      aria-label={L(`Welcome to the ${brand} family`, `${brand} परिवार में आपका स्वागत है`)}
      onClick={finish}
    >
      <div className="th-intro-room" aria-hidden="true">
        <span className="th-intro-glow" />
      </div>

      <div className="th-intro-welcome">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="th-intro-logo" src={logos.wordmark} alt={brand} width={270} height={194} decoding="async" />
        <p className="th-intro-eyebrow">{L("Welcome to the", "आपका स्वागत है")}</p>
        <h2 className="th-intro-title">{L(`${brand} family`, `${brand} परिवार में`)}</h2>
        <p className="th-intro-sub">
          <strong>{siteConfig.name}</strong>{" "}
          {L(`— crafted with care by ${brand}`, `— ${brand} द्वारा प्यार से बनाया गया`)}
        </p>
        <span className="th-intro-line" aria-hidden="true" />
      </div>

      <div className="th-intro-doors" aria-hidden="true">
        <div className="th-intro-door th-intro-door-left">
          <span className="th-intro-panel" />
          <span className="th-intro-panel" />
          <span className="th-intro-handle" />
        </div>
        <div className="th-intro-door th-intro-door-right">
          <span className="th-intro-panel" />
          <span className="th-intro-panel" />
          <span className="th-intro-handle" />
        </div>
        <span className="th-intro-seal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logos.mark} alt="" width={84} height={50} decoding="async" />
        </span>
      </div>

      <button
        ref={skipRef}
        type="button"
        className="th-intro-skip"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
      >
        {L("Skip", "छोड़ें")} <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
