"use client";

import { features } from "@/config/site";
import { useAuth } from "@/components/providers/AuthProvider";
import { ReforixCard } from "./ReforixCreative";

/** Inline, skippable-by-nature ad card. Renders nothing while ads are disabled or for Pro members (v2.7.0). */
export function AdSlot({ placement }: { placement: "results" | "sidebar" | "games" | "exam-list" }) {
  const { user } = useAuth();
  if (!features.ads || user?.subscription?.pro || user?.perks?.adFree) return null;
  return (
    <aside className={`th-adslot th-adslot-${placement}`} aria-label="Sponsored">
      <span className="th-ad-tag">Sponsored</span>
      <ReforixCard variant={placement === "results" ? "wide" : "compact"} placement={placement} />
    </aside>
  );
}
