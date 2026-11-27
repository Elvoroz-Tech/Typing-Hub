"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { translate, type DictKey, type UiLang } from "@/i18n/dict";

/**
 * Interface language (English / हिंदी) — separate from the TYPING language.
 *
 * Pages stay statically rendered (fast + good SEO): the server always renders
 * English, and the browser switches to the saved language right after
 * hydration. The choice is kept in localStorage + a cookie (`th_ui`).
 */

const KEY = "th.ui.lang";
const listeners = new Set<() => void>();
let current: UiLang | null = null;

function read(): UiLang {
  if (current) return current;
  try {
    const v = window.localStorage.getItem(KEY);
    current = v === "hi" ? "hi" : "en";
  } catch {
    current = "en";
  }
  return current;
}

export function setUiLang(l: UiLang) {
  current = l;
  try {
    window.localStorage.setItem(KEY, l);
    document.cookie = `th_ui=${l}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* ignore */
  }
  document.documentElement.lang = l === "hi" ? "hi" : "en-IN";
  document.documentElement.dataset.ui = l;
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function hasChosenUiLang(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
}

interface Ctx {
  lang: UiLang;
  setLang: (l: UiLang) => void;
  /** Dictionary lookup with {vars}. */
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  /** Inline bilingual text for page-specific copy: L("English", "हिंदी"). */
  L: (en: string, hi: string) => string;
  hi: boolean;
}

const I18nCtx = createContext<Ctx>({
  lang: "en",
  setLang: () => undefined,
  t: (k, v) => translate("en", k, v),
  L: (en) => en,
  hi: false,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, read, () => "en" as UiLang);
  useEffect(() => {
    document.documentElement.lang = lang === "hi" ? "hi" : "en-IN";
    document.documentElement.dataset.ui = lang;
  }, [lang]);
  const t = useCallback((key: DictKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const L = useCallback((en: string, hi: string) => (lang === "hi" ? hi : en), [lang]);
  const value = useMemo(() => ({ lang, setLang: setUiLang, t, L, hi: lang === "hi" }), [lang, t, L]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);
