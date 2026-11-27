"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { A11Y_DEFAULTS, A11Y_EVENT, A11Y_KEY, applyA11y, normalizeA11y, type A11ySettings } from "@/lib/client/a11y";

interface Ctx {
  settings: A11ySettings;
  update: (patch: Partial<A11ySettings>) => void;
  reset: () => void;
}

const A11yCtx = createContext<Ctx>({ settings: A11Y_DEFAULTS, update: () => {}, reset: () => {} });

export function A11yProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<A11ySettings>(A11Y_DEFAULTS);
  const current = useRef<A11ySettings>(A11Y_DEFAULTS);

  useEffect(() => {
    let saved: unknown = null;
    try {
      saved = JSON.parse(localStorage.getItem(A11Y_KEY) || "null");
    } catch {}
    const s = normalizeA11y(saved);
    current.current = s;
    setSettings(s);
    applyA11y(s);
    // keep tabs in sync
    const onStorage = (e: StorageEvent) => {
      if (e.key !== A11Y_KEY) return;
      try {
        const next = normalizeA11y(JSON.parse(e.newValue || "null"));
        current.current = next;
        setSettings(next);
        applyA11y(next);
        window.dispatchEvent(new CustomEvent(A11Y_EVENT, { detail: next }));
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: A11ySettings) => {
    current.current = next;
    setSettings(next);
    applyA11y(next);
    try {
      localStorage.setItem(A11Y_KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new CustomEvent(A11Y_EVENT, { detail: next }));
  }, []);

  const update = useCallback((patch: Partial<A11ySettings>) => commit(normalizeA11y({ ...current.current, ...patch })), [commit]);

  const reset = useCallback(() => commit(A11Y_DEFAULTS), [commit]);

  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);
  return <A11yCtx.Provider value={value}>{children}</A11yCtx.Provider>;
}

export const useA11y = () => useContext(A11yCtx);
