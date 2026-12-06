"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Our own visitor counting (v2.10.0), separate from Cloudflare / Google. On every page:
 *  - a random visitor id (localStorage `th.v.id`) tells unique from repeat visitors in this browser;
 *  - a visit (session) id that renews after 30 minutes without activity (localStorage `th.v.s`, shared by tabs);
 *  - the page, its title, the referrer and UTM tags of the first page, screen size, language, time zone;
 *  - when the visitor leaves the page, the time spent on it (sendBeacon).
 * No cookies, no IP stored, nothing sent to anyone else. Admin pages are never counted.
 */
const VID = "th.v.id";
const SES = "th.v.s";
const IDLE_MS = 30 * 60_000;

const rid = () => {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24);
};
function store<T>(k: string, make: () => T): T {
  try {
    const raw = localStorage.getItem(k);
    if (raw) return JSON.parse(raw) as T;
    const v = make();
    localStorage.setItem(k, JSON.stringify(v));
    return v;
  } catch {
    return make();
  }
}

export function VisitTracker() {
  const path = usePathname() || "/";
  const current = useRef<{ pv: string; sid: string; at: number; visibleMs: number; shownAt: number } | null>(null);

  // Send "leave" for the page being left (route change, tab hidden, page closed).
  useEffect(() => {
    const leave = () => {
      const c = current.current;
      if (!c) return;
      const ms = c.visibleMs + (document.visibilityState === "visible" ? Date.now() - c.shownAt : 0);
      current.current = null;
      try {
        const body = JSON.stringify({ t: "leave", pv: c.pv, sid: c.sid, ms: Math.min(ms, 6 * 3600 * 1000) });
        if (navigator.sendBeacon) navigator.sendBeacon("/api/presence", new Blob([body], { type: "application/json" }));
        else fetch("/api/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      } catch {
        /* best effort */
      }
    };
    const vis = () => {
      const c = current.current;
      if (!c) return;
      if (document.visibilityState === "hidden") {
        c.visibleMs += Date.now() - c.shownAt;
        c.shownAt = Date.now();
      } else c.shownAt = Date.now();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", vis);
    (window as unknown as { __thLeave?: () => void }).__thLeave = leave;
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  useEffect(() => {
    if (path.startsWith("/admin")) return;
    (window as unknown as { __thLeave?: () => void }).__thLeave?.();
    const vid = store(VID, rid);
    let ses = store<{ id: string; last: number; first?: string }>(SES, () => ({ id: rid(), last: 0 }));
    const now = Date.now();
    const fresh = !ses.last || now - ses.last > IDLE_MS;
    if (fresh) ses = { id: rid(), last: now };
    ses.last = now;
    try {
      localStorage.setItem(SES, JSON.stringify(ses));
    } catch {
      /* private mode */
    }
    const q = new URLSearchParams(window.location.search);
    const utm = q.get("utm_source") ? { source: q.get("utm_source")!.slice(0, 80), medium: (q.get("utm_medium") || "").slice(0, 80), campaign: (q.get("utm_campaign") || "").slice(0, 120) } : undefined;
    const ref = fresh && document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer.slice(0, 500) : "";
    const body = {
      t: "view",
      vid,
      sid: ses.id,
      path: path.slice(0, 300),
      title: document.title.slice(0, 200),
      ref,
      w: window.screen?.width || window.innerWidth,
      h: window.screen?.height || window.innerHeight,
      lang: (navigator.language || "").slice(0, 20),
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || "").slice(0, 60),
      utm: fresh ? utm : undefined,
      wd: !!navigator.webdriver,
    };
    let stop = false;
    // Wait a moment so the page title is the new one.
    const t = window.setTimeout(() => {
      body.title = document.title.slice(0, 200);
      fetch("/api/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((r: { pv?: string } | null) => {
          if (!stop && r?.pv) current.current = { pv: r.pv, sid: ses.id, at: Date.now(), visibleMs: 0, shownAt: Date.now() };
        })
        .catch(() => {});
    }, 300);
    return () => {
      stop = true;
      window.clearTimeout(t);
    };
  }, [path]);

  return null;
}
