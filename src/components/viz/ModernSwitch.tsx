"use client";

import { Sparkles } from "lucide-react";
import { useModern } from "@/lib/client/vizPrefs";

/** "Modern visuals" on/off — interactive dashboards + animations vs the classic layout. */
export function ModernSwitch({ label = "Modern visuals & animations" }: { label?: string }) {
  const [on, set] = useModern();
  return (
    <label className="th-mswitch" title="Interactive charts and modern animations. Turn off for the classic, simpler layout.">
      <Sparkles size={14} aria-hidden="true" />
      {label}
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} />
      <span className="th-mswitch-track" aria-hidden="true" />
    </label>
  );
}
