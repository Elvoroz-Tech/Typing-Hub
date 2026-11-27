"use client";

import { setSeenStore, type SeenStore } from "@/lib/shared/content/generator";

/**
 * Remembers which sentences this browser has already been shown so the
 * generator avoids them. Stored as a compact ring buffer of 32-bit hashes
 * (≈4,000 sentences ≈ 40 KB) in localStorage; oldest entries roll off.
 */
const KEY = "th.seen.v1";
const MAX = 4000;

let set: Set<number> | null = null;
let order: number[] = [];
let dirty = false;
let timer: number | null = null;

function load() {
  if (set) return;
  set = new Set();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      order = raw.split(",").map((x) => parseInt(x, 36)).filter((n) => Number.isFinite(n));
      for (const h of order) set.add(h);
    }
  } catch {
    /* ignore */
  }
}

function persist() {
  if (timer != null) return;
  timer = window.setTimeout(() => {
    timer = null;
    if (!dirty) return;
    dirty = false;
    try {
      window.localStorage.setItem(KEY, order.map((n) => n.toString(36)).join(","));
    } catch {
      /* quota — drop history silently */
    }
  }, 800);
}

const store: SeenStore = {
  has(h) {
    load();
    return set!.has(h);
  },
  add(h) {
    load();
    if (set!.has(h)) return;
    set!.add(h);
    order.push(h);
    if (order.length > MAX) for (const old of order.splice(0, order.length - MAX)) set!.delete(old);
    dirty = true;
    persist();
  },
};

let installed = false;
export function installSeenStore() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  setSeenStore(store);
}

export function clearSeen() {
  set = new Set();
  order = [];
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
