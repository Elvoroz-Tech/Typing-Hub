import { REMINGTON_MAP } from "@/lib/shared/hindi/remington";

/**
 * Keyboard geometry + finger assignment, in "key units" (1u = one normal key).
 * Used by the hand guide (SVG), drills and the key heatmap.
 */
export type Finger = "lp" | "lr" | "lm" | "li" | "ri" | "rm" | "rr" | "rp" | "lt" | "rt";

export interface KeyDef {
  code: string; // logical id, e.g. "KeyA", "Space"
  label: string; // English legend
  shiftLabel?: string;
  x: number;
  y: number;
  w: number;
  finger: Finger;
  home?: boolean;
  bump?: boolean; // F / J tactile bumps
}

export const FINGER_NAMES: Record<Finger, string> = {
  lp: "Left little finger",
  lr: "Left ring finger",
  lm: "Left middle finger",
  li: "Left index finger",
  lt: "Left thumb",
  rt: "Right thumb",
  ri: "Right index finger",
  rm: "Right middle finger",
  rr: "Right ring finger",
  rp: "Right little finger",
};

/** Per-finger zone colours (colour-blind-safe-ish order, distinct in light + dark). */
export const FINGER_COLORS: Record<Finger, string> = {
  lp: "#a970ff",
  lr: "#4d8dff",
  lm: "#20b08a",
  li: "#f29a2e",
  lt: "#8a94ad",
  rt: "#8a94ad",
  ri: "#f2c12e",
  rm: "#20b0c8",
  rr: "#5f6bff",
  rp: "#e05cb0",
};

type Row = [string, string, string | undefined, Finger, number?][];

const R0: Row = [
  ["Backquote", "`", "~", "lp"], ["Digit1", "1", "!", "lp"], ["Digit2", "2", "@", "lr"], ["Digit3", "3", "#", "lm"],
  ["Digit4", "4", "$", "li"], ["Digit5", "5", "%", "li"], ["Digit6", "6", "^", "ri"], ["Digit7", "7", "&", "ri"],
  ["Digit8", "8", "*", "rm"], ["Digit9", "9", "(", "rr"], ["Digit0", "0", ")", "rp"], ["Minus", "-", "_", "rp"],
  ["Equal", "=", "+", "rp"], ["Backspace", "⌫", undefined, "rp", 2],
];
const R1: Row = [
  ["Tab", "Tab", undefined, "lp", 1.5], ["KeyQ", "q", "Q", "lp"], ["KeyW", "w", "W", "lr"], ["KeyE", "e", "E", "lm"],
  ["KeyR", "r", "R", "li"], ["KeyT", "t", "T", "li"], ["KeyY", "y", "Y", "ri"], ["KeyU", "u", "U", "ri"],
  ["KeyI", "i", "I", "rm"], ["KeyO", "o", "O", "rr"], ["KeyP", "p", "P", "rp"], ["BracketLeft", "[", "{", "rp"],
  ["BracketRight", "]", "}", "rp"], ["Backslash", "\\", "|", "rp", 1.5],
];
const R2: Row = [
  ["CapsLock", "Caps", undefined, "lp", 1.75], ["KeyA", "a", "A", "lp"], ["KeyS", "s", "S", "lr"], ["KeyD", "d", "D", "lm"],
  ["KeyF", "f", "F", "li"], ["KeyG", "g", "G", "li"], ["KeyH", "h", "H", "ri"], ["KeyJ", "j", "J", "ri"],
  ["KeyK", "k", "K", "rm"], ["KeyL", "l", "L", "rr"], ["Semicolon", ";", ":", "rp"], ["Quote", "'", '"', "rp"],
  ["Enter", "Enter", undefined, "rp", 2.25],
];
const R3: Row = [
  ["ShiftLeft", "Shift", undefined, "lp", 2.25], ["KeyZ", "z", "Z", "lp"], ["KeyX", "x", "X", "lr"], ["KeyC", "c", "C", "lm"],
  ["KeyV", "v", "V", "li"], ["KeyB", "b", "B", "li"], ["KeyN", "n", "N", "ri"], ["KeyM", "m", "M", "ri"],
  ["Comma", ",", "<", "rm"], ["Period", ".", ">", "rr"], ["Slash", "/", "?", "rp"], ["ShiftRight", "Shift", undefined, "rp", 2.75],
];

const HOME = new Set(["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"]);

function build(): KeyDef[] {
  const keys: KeyDef[] = [];
  [R0, R1, R2, R3].forEach((row, y) => {
    let x = 0;
    for (const [code, label, shiftLabel, finger, w = 1] of row) {
      keys.push({ code, label, shiftLabel, x, y, w, finger, home: HOME.has(code), bump: code === "KeyF" || code === "KeyJ" });
      x += w;
    }
  });
  keys.push({ code: "Space", label: "", x: 3.75, y: 4, w: 6.25, finger: "rt" });
  return keys;
}

export const KEYS = build();
export const KEYBOARD_WIDTH = 15;
export const KEYBOARD_ROWS = 5;
export const keyByCode = (c: string) => KEYS.find((k) => k.code === c);

/** Home key each finger rests on. */
export const FINGER_HOME: Record<Finger, string> = {
  lp: "KeyA", lr: "KeyS", lm: "KeyD", li: "KeyF", lt: "Space", rt: "Space", ri: "KeyJ", rm: "KeyK", rr: "KeyL", rp: "Semicolon",
};

// ── Character → key lookup ──────────────────────────────────────────────
export interface KeyHit {
  code: string;
  shift: boolean;
}

const EN_MAP = new Map<string, KeyHit>();
for (const k of KEYS) {
  if (k.code === "Space") continue;
  if (k.label.length === 1) EN_MAP.set(k.label, { code: k.code, shift: false });
  if (k.shiftLabel && k.shiftLabel.length === 1) EN_MAP.set(k.shiftLabel, { code: k.code, shift: true });
}
EN_MAP.set(" ", { code: "Space", shift: false });

/**
 * Hindi Inscript (Devanagari) layout — the layout used with Mangal/Unicode
 * fonts in SSC, Allahabad HC, BSSC and most computer-based Hindi tests.
 * Each Devanagari code point maps to the physical key that produces it.
 */
const INSCRIPT: [string, string, string?][] = [
  ["KeyQ", "ौ", "औ"], ["KeyW", "ै", "ऐ"], ["KeyE", "ा", "आ"], ["KeyR", "ी", "ई"], ["KeyT", "ू", "ऊ"],
  ["KeyY", "ब", "भ"], ["KeyU", "ह", "ङ"], ["KeyI", "ग", "घ"], ["KeyO", "द", "ध"], ["KeyP", "ज", "झ"],
  ["BracketLeft", "ड", "ढ"], ["BracketRight", "़", "ञ"], ["Backslash", "ॉ", "ऑ"],
  ["KeyA", "ो", "ओ"], ["KeyS", "े", "ए"], ["KeyD", "्", "अ"], ["KeyF", "ि", "इ"], ["KeyG", "ु", "उ"],
  ["KeyH", "प", "फ"], ["KeyJ", "र", "ऱ"], ["KeyK", "क", "ख"], ["KeyL", "त", "थ"], ["Semicolon", "च", "छ"], ["Quote", "ट", "ठ"],
  ["KeyZ", "ॆ", "ऎ"], ["KeyX", "ं", "ँ"], ["KeyC", "म", "ण"], ["KeyV", "न", "ऩ"], ["KeyB", "व", "ऴ"],
  ["KeyN", "ल", "ळ"], ["KeyM", "स", "श"], ["Comma", ",", "ष"], ["Period", ".", "।"], ["Slash", "य", "य़"],
  ["Minus", "-", "ः"], ["Equal", "ृ", "ऋ"], ["Backquote", "ॊ", "ऒ"],
];
const HI_MAP = new Map<string, KeyHit>();
for (const [code, n, s] of INSCRIPT) {
  if (!HI_MAP.has(n)) HI_MAP.set(n, { code, shift: false });
  if (s && !HI_MAP.has(s)) HI_MAP.set(s, { code, shift: true });
}
for (let d = 0; d <= 9; d++) {
  HI_MAP.set(String(d), { code: `Digit${d}`, shift: false });
  HI_MAP.set(String.fromCharCode(0x0966 + d), { code: `Digit${d}`, shift: false });
}
HI_MAP.set(" ", { code: "Space", shift: false });
// Precomposed nukta letters resolve to their base consonant key.
HI_MAP.set("क़", HI_MAP.get("क")!);
HI_MAP.set("ज़", HI_MAP.get("ज")!);
HI_MAP.set("फ़", HI_MAP.get("फ")!);

export const INSCRIPT_LEGENDS: Record<string, { n: string; s?: string }> = Object.fromEntries(INSCRIPT.map(([c, n, s]) => [c, { n, s }]));

export type GuideLayout = "qwerty" | "inscript" | "remington";

/**
 * Remington (GAIL) / Kruti Dev legends: physical key → glyph it types.
 * Built from the same table the on-page emulator uses.
 */
const REM_MAP = new Map<string, KeyHit>();
export const REMINGTON_LEGENDS: Record<string, { n: string; s?: string }> = {};
for (const k of KEYS) {
  if (k.code === "Space") continue;
  const n = k.label.length === 1 ? REMINGTON_MAP[k.label] : undefined;
  const sh = k.shiftLabel && k.shiftLabel.length === 1 ? REMINGTON_MAP[k.shiftLabel] : undefined;
  const clean = (g?: string) => (g ? g.replace("\uE001", "ि").replace("\uE002", "र्") : g);
  if (n || sh) REMINGTON_LEGENDS[k.code] = { n: clean(n) || "", s: clean(sh) };
  // Single-glyph keys can be looked up from the character (finger guide).
  if (n && [...clean(n)!].length <= 2 && !REM_MAP.has(clean(n)!)) REM_MAP.set(clean(n)!, { code: k.code, shift: false });
  if (sh && [...clean(sh)!].length <= 2 && !REM_MAP.has(clean(sh)!)) REM_MAP.set(clean(sh)!, { code: k.code, shift: true });
}
REM_MAP.set(" ", { code: "Space", shift: false });

export function keyForChar(ch: string, layout: GuideLayout): KeyHit | null {
  if (!ch) return null;
  if (layout === "remington") return REM_MAP.get(ch) || HI_MAP.get(ch) || EN_MAP.get(ch) || null;
  if (layout === "inscript" || /[ऀ-ॿ]/.test(ch)) return HI_MAP.get(ch) || null;
  return EN_MAP.get(ch) || null;
}

/** Shift is pressed with the little finger of the OPPOSITE hand. */
export function shiftFor(code: string): "ShiftLeft" | "ShiftRight" {
  const k = keyByCode(code);
  return k && k.finger.startsWith("l") ? "ShiftRight" : "ShiftLeft";
}

export function describeReach(code: string): string {
  const k = keyByCode(code);
  if (!k) return "";
  if (k.code === "Space") return "Tap the space bar with your thumb";
  const home = keyByCode(FINGER_HOME[k.finger]);
  if (k.home) return "Stay on the home row";
  if (!home) return "";
  const dy = k.y - home.y;
  const dx = k.x + k.w / 2 - (home.x + home.w / 2);
  const vertical = dy < 0 ? (dy <= -2 ? "reach up two rows" : "reach up") : dy > 0 ? "reach down" : "";
  const horizontal = Math.abs(dx) >= 0.75 ? (dx > 0 ? "stretch right" : "stretch left") : "";
  return [vertical, horizontal].filter(Boolean).join(" and ") || "stay on the home row";
}
