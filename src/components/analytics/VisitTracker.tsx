"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { visitScript } from "@/lib/client/visitScript";

/**
 * Visitor counting, part 2 (v2.11.0). The counting itself lives in the inline script `visitScript`
 * (src/lib/client/visitScript.ts, in the <head> of every page), which counts the page as soon as the HTML loads —
 * also on slow phones where visitors leave before the app has started, and in browsers that can't run the app.
 *
 * This component only:
 *  - reports client-side page changes (Next.js navigation doesn't reload the page) → `window.__thv.view(path)`;
 *  - marks that the app started (`__thv.app = true`, sent with the leave beacon for the Counting check);
 *  - starts the script itself if it is missing (e.g. a cached old page without it).
 * Admin pages are never counted (path.startsWith("/admin") here and in the script). No cookies are used; the only
 * address called is /api/presence.
 */
type Thv = { app: boolean; path: string | null; view: (p: string) => void; leave: () => void };

function counter(): Thv | null {
  const w = window as unknown as { __thv?: Thv };
  if (!w.__thv) {
    try {
      const s = document.createElement("script");
      s.text = visitScript;
      document.head.appendChild(s);
    } catch {
      /* best effort */
    }
  }
  return w.__thv || null;
}

export function VisitTracker() {
  const path = usePathname() || "/";

  useEffect(() => {
    const c = counter();
    if (c) c.app = true;
  }, []);

  useEffect(() => {
    const c = counter();
    if (!c) return;
    if (path.startsWith("/admin")) {
      c.leave();
      return;
    }
    // The first page was already counted by the inline script; later pages are client-side changes.
    if (c.path !== path) c.view(path);
  }, [path]);

  return null;
}
