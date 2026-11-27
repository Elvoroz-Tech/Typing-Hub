/**
 * Typing languages. English + Indian languages typed with InScript (and
 * Remington for Hindi/Marathi Devanagari). Add a language here, give it word
 * and sentence banks in src/data/content/regional.ts, and it works across
 * tests, exams, the emulator and leaderboards.
 */
import type { IndicScript } from "@/lib/shared/hindi/inscript";

export const TYPING_LANGS = ["english", "hindi", "marathi", "punjabi", "gujarati", "bengali"] as const;
export type TypingLang = (typeof TYPING_LANGS)[number];

export interface LangInfo {
  label: string;
  native: string;
  script: IndicScript | "latin";
  bcp47: string;
  /** Remington (typewriter) layout available on the on-page keyboard. */
  remington: boolean;
}

export const LANG_INFO: Record<TypingLang, LangInfo> = {
  english: { label: "English", native: "English", script: "latin", bcp47: "en-IN", remington: false },
  hindi: { label: "Hindi", native: "हिंदी", script: "devanagari", bcp47: "hi-IN", remington: true },
  marathi: { label: "Marathi", native: "मराठी", script: "devanagari", bcp47: "mr-IN", remington: true },
  punjabi: { label: "Punjabi", native: "ਪੰਜਾਬੀ", script: "gurmukhi", bcp47: "pa-IN", remington: false },
  gujarati: { label: "Gujarati", native: "ગુજરાતી", script: "gujarati", bcp47: "gu-IN", remington: false },
  bengali: { label: "Bengali", native: "বাংলা", script: "bengali", bcp47: "bn-IN", remington: false },
};

export const isIndic = (l: string) => l !== "english" && l in LANG_INFO;
export const isTypingLang = (l: string): l is TypingLang => (TYPING_LANGS as readonly string[]).includes(l);
export const langLabel = (l: string) => (isTypingLang(l) ? (l === "english" ? "English" : LANG_INFO[l].native) : l);
