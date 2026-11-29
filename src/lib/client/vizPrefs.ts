"use client";

import { useSyncExternalStore } from "react";

/**
 * "Modern visuals" switch — interactive dashboards + modern animations.
 * ON by default. OFF = the classic layout (exactly as before v2.5).
 * Stored per browser; toggled from results, analytics and the accessibility panel.
 */
import { MODERN_KEY as KEY } from "./modernScript";
const EVT = "th:modern";

function read(): boolean {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
}

function apply(on: boolean) {
  document.documentElement.toggleAttribute("data-th-modern", on);
}

export function setModern(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
  apply(on);
  window.dispatchEvent(new Event(EVT));
}

if (typeof window !== "undefined") apply(read());

const subscribe = (cb: () => void) => {
  const onStorage = (e: StorageEvent) => e.key === KEY && (apply(read()), cb());
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", onStorage);
  };
};

/** [modern, setModern]. Server render assumes ON (no layout shift for most visitors). */
export function useModern(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => true);
  return [on, setModern];
}

