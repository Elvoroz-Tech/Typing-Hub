"use client";

import { features } from "@/config/site";
import { ReforixCard } from "./ReforixCreative";

/** Inline, skippable-by-nature ad card. Renders nothing while ads are disabled. */
export function AdSlot({ placement }: { placement: "results" | "sidebar" | "games" | "exam-list" }) {
  if (!features.ads) return null;
  return (
    <aside className={`th-adslot th-adslot-${placement}`} aria-label="Sponsored">
      <span className="th-ad-tag">Sponsored</span>
      <ReforixCard variant={placement === "results" ? "wide" : "compact"} placement={placement} />
    </aside>
  );
}
