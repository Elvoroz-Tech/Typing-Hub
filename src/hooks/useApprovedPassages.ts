"use client";

import { useEffect, useRef } from "react";
import { hashText } from "@/lib/shared/content/generator";

const SEEN = "th.dbpass.seen.v1";

/**
 * Approved admin / AI-batch passages for an exam style. Optional extra
 * variety: if the request fails (offline, no DB) the generator alone is used.
 */
export function useApprovedPassages(style: string, language: string, enabled = true) {
  const list = useRef<string[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch(`/api/passages?kind=exam&style=${encodeURIComponent(style)}&language=${encodeURIComponent(language)}&limit=30`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: { text: string }[] } | null) => {
        if (alive && j?.items) list.current = j.items.map((x) => x.text);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [style, language, enabled]);

  /** Next unseen approved passage (or null). */
  return () => {
    let seen: number[] = [];
    try {
      seen = JSON.parse(window.localStorage.getItem(SEEN) || "[]");
    } catch {
      /* ignore */
    }
    const next = list.current.find((t) => !seen.includes(hashText(t)));
    if (!next) return null;
    try {
      window.localStorage.setItem(SEEN, JSON.stringify([...seen, hashText(next)].slice(-500)));
    } catch {
      /* ignore */
    }
    return next;
  };
}
