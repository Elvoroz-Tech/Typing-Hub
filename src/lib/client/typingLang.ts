"use client";

import { lsGet, lsSet, LS } from "./storage";

/**
 * The visitor's preferred TYPING language (separate from the interface
 * language in I18nProvider). Every typing page reads it as its default:
 * home test, exam tests, daily challenge, drills, steno, games, professions.
 *
 * `applyTypingLanguage("hindi")` is what the "also switch typing to Hindi?"
 * dialog calls: it updates the preference AND every saved per-page setting,
 * and tells open pages to switch right away.
 */
export type PrefTypingLang = "english" | "hindi";

const KEY = "th.typing.lang.v1";
export const TYPING_LANG_EVENT = "th:typing-lang";
/** Remington GAIL is the layout most Hindi government typing tests use. */
export const DEFAULT_HINDI_LAYOUT = "remington" as const;

export function getTypingLang(): PrefTypingLang {
  if (typeof window === "undefined") return "english";
  return lsGet<PrefTypingLang>(KEY, "english") === "hindi" ? "hindi" : "english";
}

export const hasTypingLangPref = () => {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
};

const PRACTICE_KEY = "th.practice.options.v1";
const SCOPES = ["exam", "home", "steno"] as const;
/** Content modes of the home test that have Hindi text (others fall back to common words). */
const HINDI_MODES = new Set(["words", "sentences", "official", "legal", "gk", "medical"]);

export function applyTypingLanguage(lang: PrefTypingLang) {
  lsSet(KEY, lang);

  // Home typing test settings.
  const st = lsGet<Record<string, unknown>>(LS.settings, {});
  const mode = typeof st.mode === "string" ? st.mode : "words";
  lsSet(LS.settings, { ...st, language: lang, mode: lang === "hindi" && !HINDI_MODES.has(mode) ? "words" : mode });

  // Exam / steno practice options: Hindi uses Remington GAIL through the
  // on-page keyboard, so it works without installing anything.
  for (const scope of SCOPES) {
    const k = `${PRACTICE_KEY}.${scope}`;
    const o = lsGet<Record<string, unknown>>(k, {});
    lsSet(k, lang === "hindi" ? { ...o, hindiLayout: DEFAULT_HINDI_LAYOUT, emulator: true } : { ...o, emulator: o.emulator ?? false });
  }

  try {
    window.dispatchEvent(new CustomEvent<PrefTypingLang>(TYPING_LANG_EVENT, { detail: lang }));
  } catch {
    /* old browsers */
  }
}

/** Subscribe to changes made by the dialog (pages already open switch immediately). */
export function onTypingLangChange(fn: (lang: PrefTypingLang) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent<PrefTypingLang>).detail);
  window.addEventListener(TYPING_LANG_EVENT, h);
  return () => window.removeEventListener(TYPING_LANG_EVENT, h);
}
