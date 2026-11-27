/**
 * InScript (Windows "Hindi Traditional" / Devanagari INSCRIPT, BIS standard).
 *
 * InScript is typed in LOGICAL (Unicode) order, so each key maps straight to
 * one or more code points — no reordering. Keys are identified by
 * KeyboardEvent.code so the mapping works whatever the OS layout is set to.
 *
 * Because Indian scripts in Unicode are laid out in parallel blocks (ISCII
 * heritage), the same InScript key map gives Bengali, Gurmukhi and Gujarati
 * by shifting the code point (see `toScript`).
 */

type Pair = [normal: string, shift: string];

export const INSCRIPT_MAP: Record<string, Pair> = {
  Backquote: ["ॊ", "ऒ"],
  Digit1: ["1", "ऍ"],
  Digit2: ["2", "ॅ"],
  Digit3: ["3", "्र"],
  Digit4: ["4", "र्"],
  Digit5: ["5", "ज्ञ"],
  Digit6: ["6", "त्र"],
  Digit7: ["7", "क्ष"],
  Digit8: ["8", "श्र"],
  Digit9: ["9", "("],
  Digit0: ["0", ")"],
  Minus: ["-", "ः"],
  Equal: ["ृ", "ऋ"],
  KeyQ: ["ौ", "औ"],
  KeyW: ["ै", "ऐ"],
  KeyE: ["ा", "आ"],
  KeyR: ["ी", "ई"],
  KeyT: ["ू", "ऊ"],
  KeyY: ["ब", "भ"],
  KeyU: ["ह", "ङ"],
  KeyI: ["ग", "घ"],
  KeyO: ["द", "ध"],
  KeyP: ["ज", "झ"],
  BracketLeft: ["ड", "ढ"],
  BracketRight: ["़", "ञ"],
  Backslash: ["ॉ", "ऑ"],
  KeyA: ["ो", "ओ"],
  KeyS: ["े", "ए"],
  KeyD: ["्", "अ"],
  KeyF: ["ि", "इ"],
  KeyG: ["ु", "उ"],
  KeyH: ["प", "फ"],
  KeyJ: ["र", "ऱ"],
  KeyK: ["क", "ख"],
  KeyL: ["त", "थ"],
  Semicolon: ["च", "छ"],
  Quote: ["ट", "ठ"],
  KeyZ: ["ॆ", "ऎ"],
  KeyX: ["ं", "ँ"],
  KeyC: ["म", "ण"],
  KeyV: ["न", "ऩ"],
  KeyB: ["व", "ऴ"],
  KeyN: ["ल", "ळ"],
  KeyM: ["स", "श"],
  Comma: [",", "ष"],
  Period: [".", "।"],
  Slash: ["य", "य़"],
  Space: [" ", " "],
};

export function inscriptChar(code: string, shift: boolean): string | null {
  const p = INSCRIPT_MAP[code];
  return p ? p[shift ? 1 : 0] : null;
}

/** Devanagari → other Indic block by code-point offset (InScript keys are shared). */
export const SCRIPT_OFFSET = { devanagari: 0, bengali: 0x80, gurmukhi: 0x100, gujarati: 0x180 } as const;
export type IndicScript = keyof typeof SCRIPT_OFFSET;

export function toScript(s: string, script: IndicScript): string {
  const off = SCRIPT_OFFSET[script];
  if (!off) return s;
  let out = "";
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    // Keep danda (।) — shared by all scripts. Shift the rest of the Devanagari block.
    if (cp >= 0x0900 && cp <= 0x097f && cp !== 0x0964 && cp !== 0x0965) out += String.fromCodePoint(cp + off);
    else out += ch;
  }
  return out;
}
