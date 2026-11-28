"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { getTypingLang, onTypingLangChange, type PrefTypingLang } from "@/lib/client/typingLang";

/**
 * Calls `apply` once after mount with the saved typing-language preference,
 * and again whenever the "switch typing to Hindi?" dialog changes it.
 * `initial: false` skips the first call (page keeps its own saved setting).
 */
export function useTypingLangPref(apply: (lang: PrefTypingLang) => void, opts: { initial?: boolean } = {}) {
  const fn = useRef(apply);
  useLayoutEffect(() => {
    fn.current = apply;
  });
  const initial = opts.initial ?? true;
  useEffect(() => {
    if (initial) fn.current(getTypingLang());
    return onTypingLangChange((l) => fn.current(l));
  }, [initial]);
}
