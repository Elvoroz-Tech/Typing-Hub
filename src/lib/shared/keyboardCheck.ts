/**
 * Keyboard fault detector — pure logic, fed with keydown/keyup events.
 *
 * Exam-centre keyboards are old membrane boards. Typical faults:
 *  - "chatter": one press registers twice (two keydowns, no keyup between,
 *    within a few ms) → a loose Space gives double spaces (half mistakes)
 *  - stuck key: auto-repeats although the candidate pressed once
 *  - dead key: never fires
 * Plus setup problems: Caps Lock on, OS input language not English.
 */

export interface KeyEventLite {
  type: "down" | "up";
  code: string;
  key: string;
  t: number;
  repeat: boolean;
  caps?: boolean;
}

export interface KeyStat {
  downs: number;
  ups: number;
  chatter: number;
  repeats: number;
  lastDown: number;
  isDown: boolean;
}

export interface CheckState {
  keys: Record<string, KeyStat>;
  caps: boolean;
  wrongLang: boolean;
  doubleSpaces: number;
  lastSpaceUp: number;
}

export const CHATTER_MS = 35;
export const STUCK_REPEATS = 25;

export const REQUIRED_CODES = [
  ..."QWERTYUIOPASDFGHJKLZXCVBNM".split("").map((c) => `Key${c}`),
  ..."1234567890".split("").map((d) => `Digit${d}`),
  "Space", "ShiftLeft", "ShiftRight", "Backspace", "Enter", "Comma", "Period", "Semicolon", "Quote", "Slash", "Minus",
];

export const emptyCheck = (): CheckState => ({ keys: {}, caps: false, wrongLang: false, doubleSpaces: 0, lastSpaceUp: 0 });

export function feed(s: CheckState, e: KeyEventLite): CheckState {
  const k = (s.keys[e.code] ||= { downs: 0, ups: 0, chatter: 0, repeats: 0, lastDown: 0, isDown: false });
  if (e.caps !== undefined) s.caps = e.caps;
  if (e.type === "down") {
    if (e.repeat) k.repeats++;
    else {
      // Second "down" for the same key with no "up" in between, a few ms apart → chatter.
      if (k.isDown && e.t - k.lastDown < CHATTER_MS) k.chatter++;
      else if (!k.isDown && e.t - k.lastDown < CHATTER_MS) k.chatter++;
      k.downs++;
      k.lastDown = e.t;
      k.isDown = true;
    }
    if (/^Key[A-Z]$/.test(e.code) && e.key.length === 1 && /[^\x20-\x7e]/.test(e.key)) s.wrongLang = true;
  } else {
    k.ups++;
    k.isDown = false;
    if (e.code === "Space") s.lastSpaceUp = e.t;
  }
  return s;
}

/** Double spaces in typed text (what actually costs marks in SSC). */
export const countDoubleSpaces = (text: string) => (text.match(/ {2,}/g) || []).length;

export interface CheckReport {
  ok: boolean;
  chatter: string[];
  stuck: string[];
  missing: string[];
  caps: boolean;
  wrongLang: boolean;
  doubleSpaces: number;
  pressed: number;
}

export function report(s: CheckState, typedSample = ""): CheckReport {
  const chatter = Object.entries(s.keys).filter(([, v]) => v.chatter > 0).map(([c]) => c);
  const stuck = Object.entries(s.keys).filter(([, v]) => v.repeats >= STUCK_REPEATS).map(([c]) => c);
  const missing = REQUIRED_CODES.filter((c) => !s.keys[c]?.downs);
  const doubleSpaces = countDoubleSpaces(typedSample);
  const ok = !chatter.length && !stuck.length && !missing.length && !s.caps && !s.wrongLang && doubleSpaces === 0;
  return { ok, chatter, stuck, missing, caps: s.caps, wrongLang: s.wrongLang, doubleSpaces, pressed: REQUIRED_CODES.length - missing.length };
}

export const codeLabel = (code: string) =>
  code.startsWith("Key") ? code.slice(3) : code.startsWith("Digit") ? code.slice(5) : ({ Space: "Space", ShiftLeft: "Left Shift", ShiftRight: "Right Shift", Comma: ",", Period: ".", Semicolon: ";", Quote: "'", Slash: "/", Minus: "-" } as Record<string, string>)[code] || code;
