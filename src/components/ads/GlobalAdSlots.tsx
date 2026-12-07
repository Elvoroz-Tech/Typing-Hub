"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { AdSlot } from "./AdSlot";
import { useAds } from "./AdsProvider";
import { useInterstitial } from "./Interstitial";

/**
 * Site-wide placements (v2.10.0; side rails v2.11.0), rendered on every public page by AppChrome. Each is off until an admin switches it
 * on in Advertising → Placements, and can be limited to chosen pages there.
 */
export function TopBannerSlot() {
  return <AdSlot id="site.top-banner" className="th-adslot-global" />;
}

export function FloatingAdSlots() {
  const ads = useAds();
  const path = usePathname() || "/";
  const { gate, modal } = useInterstitial("site.page-entry");
  const last = useRef<string | null>(null);

  // Page-open interstitial: at most once per page view, after the feed has loaded.
  useEffect(() => {
    if (!ads.active || ads.typing || last.current === path) return;
    const t = window.setTimeout(() => {
      last.current = path;
      gate(() => {});
    }, 600);
    return () => window.clearTimeout(t);
  }, [ads.active, ads.typing, path, gate]);

  return (
    <>
      <AdRails />
      <div className="th-adfix th-adfix-bottom"><AdSlot id="site.bottom-sticky" /></div>
      <div className="th-adfix th-adfix-corner"><AdSlot id="site.floating" /></div>
      {modal}
    </>
  );
}

const RAIL_MIN = 120;
const RAIL_MAX = 300;
const RAIL_GAP = 12;

/**
 * Side rails (v2.11.0): one tall ad in the empty space left and right of the page content — only when that space is
 * at least 120 px wide (≈ 1540 px wide screens and up), so they never cover or squeeze the page. Not mounted at all on
 * smaller screens (no ad is picked or counted there). Fade out near the footer and while the visitor types.
 */
function AdRails() {
  const ads = useAds();
  const path = usePathname() || "/";
  const [w, setW] = useState(0);
  const [nearFooter, setNearFooter] = useState(false);
  const left = ads.config("site.rail-left");
  const right = ads.config("site.rail-right");
  const wanted = ads.active && (!!left || !!right);

  useEffect(() => {
    if (!wanted) return;
    const measure = () => {
      const box = document.querySelector<HTMLElement>("#main .th-container") || document.getElementById("main");
      const vw = document.documentElement.clientWidth;
      if (!box) return setW(0);
      const r = box.getBoundingClientRect();
      const gutter = Math.min(r.left, vw - r.right);
      const room = Math.floor(gutter - RAIL_GAP * 2);
      setW(room >= RAIL_MIN ? Math.min(RAIL_MAX, room) : 0);
    };
    measure();
    const t = window.setTimeout(measure, 400); // after the page's layout has settled
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [wanted, path]);

  useEffect(() => {
    if (!wanted || !w) return;
    const foot = document.querySelector("footer.th-footer");
    if (!foot || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => setNearFooter(e.some((x) => x.isIntersecting)), { rootMargin: "0px 0px -10% 0px" });
    io.observe(foot);
    return () => io.disconnect();
  }, [wanted, w, path]);

  if (!wanted || !w) return null;
  const style = { "--th-rail-w": `${w}px`, "--th-rail-gap": `${RAIL_GAP}px` } as CSSProperties;
  const hide = nearFooter || ads.typing || undefined;
  return (
    <>
      {left && <div className="th-adrail th-adrail-left" style={style} data-hide={hide}><AdSlot id="site.rail-left" /></div>}
      {right && <div className="th-adrail th-adrail-right" style={style} data-hide={hide}><AdSlot id="site.rail-right" /></div>}
    </>
  );
}
