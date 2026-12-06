"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AdSlot } from "./AdSlot";
import { useAds } from "./AdsProvider";
import { useInterstitial } from "./Interstitial";

/**
 * Site-wide placements (v2.10.0), rendered on every public page by AppChrome. Each is off until an admin switches it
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
      <div className="th-adfix th-adfix-bottom"><AdSlot id="site.bottom-sticky" /></div>
      <div className="th-adfix th-adfix-corner"><AdSlot id="site.floating" /></div>
      {modal}
    </>
  );
}
