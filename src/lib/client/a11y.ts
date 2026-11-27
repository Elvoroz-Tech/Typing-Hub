/**
 * Accessibility preferences. Stored per browser (localStorage) and applied to
 * <html> as data attributes + one CSS variable, so every page, the typing
 * stage and the canvas games read the same settings.
 *
 * The inline `a11yScript` runs in <head> before first paint (no flash of the
 * wrong text size). Keep its key/attribute names in sync with `applyA11y`.
 */

export type LineSpacing = "normal" | "relaxed" | "loose";
export type LetterSpacing = "normal" | "wide";
export type ReadFont = "default" | "lexend" | "dyslexic";
export type Contrast = "normal" | "high";
export type Motion = "system" | "reduce" | "full";

export interface A11ySettings {
  /** Text size multiplier, 0.9 – 1.6. */
  scale: number;
  lineSpacing: LineSpacing;
  letterSpacing: LetterSpacing;
  font: ReadFont;
  contrast: Contrast;
  motion: Motion;
  underlineLinks: boolean;
  strongFocus: boolean;
  /** Blue/orange instead of green/red for right/wrong characters. */
  colorSafe: boolean;
  readingGuide: boolean;
  /** Bigger click targets for buttons and chips. */
  bigTargets: boolean;
}

export const A11Y_KEY = "th.a11y.v1";
export const SCALE_MIN = 0.9;
export const SCALE_MAX = 1.6;
export const SCALE_STEP = 0.1;

export const A11Y_DEFAULTS: A11ySettings = {
  scale: 1,
  lineSpacing: "normal",
  letterSpacing: "normal",
  font: "default",
  contrast: "normal",
  motion: "system",
  underlineLinks: false,
  strongFocus: false,
  colorSafe: false,
  readingGuide: false,
  bigTargets: false,
};

export function clampScale(n: number) {
  if (!Number.isFinite(n)) return 1;
  return Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, n)) * 100) / 100;
}

/** Merge stored JSON with defaults, dropping anything unknown or malformed. */
export function normalizeA11y(raw: unknown): A11ySettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof A11ySettings, unknown>>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
  return {
    scale: clampScale(typeof r.scale === "number" ? r.scale : 1),
    lineSpacing: pick(r.lineSpacing, ["normal", "relaxed", "loose"] as const, "normal"),
    letterSpacing: pick(r.letterSpacing, ["normal", "wide"] as const, "normal"),
    font: pick(r.font, ["default", "lexend", "dyslexic"] as const, "default"),
    contrast: pick(r.contrast, ["normal", "high"] as const, "normal"),
    motion: pick(r.motion, ["system", "reduce", "full"] as const, "system"),
    underlineLinks: r.underlineLinks === true,
    strongFocus: r.strongFocus === true,
    colorSafe: r.colorSafe === true,
    readingGuide: r.readingGuide === true,
    bigTargets: r.bigTargets === true,
  };
}

export function isDefaultA11y(s: A11ySettings) {
  return (Object.keys(A11Y_DEFAULTS) as (keyof A11ySettings)[]).every((k) => s[k] === A11Y_DEFAULTS[k]);
}

/** Apply settings to the document root. */
export function applyA11y(s: A11ySettings) {
  const el = document.documentElement;
  el.style.setProperty("--th-a11y-scale", String(s.scale));
  const set = (name: string, on: boolean, value = "1") => (on ? el.setAttribute(name, value) : el.removeAttribute(name));
  set("data-a11y-lh", s.lineSpacing !== "normal", s.lineSpacing);
  set("data-a11y-ls", s.letterSpacing !== "normal", s.letterSpacing);
  set("data-a11y-font", s.font !== "default", s.font);
  set("data-a11y-contrast", s.contrast === "high", "high");
  set("data-a11y-motion", s.motion !== "system", s.motion);
  set("data-a11y-links", s.underlineLinks);
  set("data-a11y-focus", s.strongFocus);
  set("data-a11y-colorsafe", s.colorSafe);
  set("data-a11y-targets", s.bigTargets);
  // large text needs a more compact header
  set("data-a11y-big", s.scale >= 1.25);
}

/** True when animations should be calm: user choice first, then the OS setting. */
export function prefersCalm(): boolean {
  if (typeof document === "undefined") return false;
  const m = document.documentElement.getAttribute("data-a11y-motion");
  if (m === "reduce") return true;
  if (m === "full") return false;
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Current text multiplier (for canvas games that draw their own text). */
export function textScale(): number {
  if (typeof document === "undefined") return 1;
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--th-a11y-scale"));
  return Number.isFinite(v) && v > 0 ? v : 1;
}

/** Runs before paint. Mirrors applyA11y without importing anything. */
export const a11yScript = `(function(){try{var s=JSON.parse(localStorage.getItem("${A11Y_KEY}")||"{}");var e=document.documentElement;var n=typeof s.scale==="number"?Math.min(${SCALE_MAX},Math.max(${SCALE_MIN},s.scale)):1;e.style.setProperty("--th-a11y-scale",String(n));if(n>=1.25)e.setAttribute("data-a11y-big","1");var m={lineSpacing:["data-a11y-lh",["relaxed","loose"]],letterSpacing:["data-a11y-ls",["wide"]],font:["data-a11y-font",["lexend","dyslexic"]],contrast:["data-a11y-contrast",["high"]],motion:["data-a11y-motion",["reduce","full"]]};for(var k in m){if(m[k][1].indexOf(s[k])>-1)e.setAttribute(m[k][0],s[k]);}var b={underlineLinks:"data-a11y-links",strongFocus:"data-a11y-focus",colorSafe:"data-a11y-colorsafe",bigTargets:"data-a11y-targets"};for(var j in b){if(s[j]===true)e.setAttribute(b[j],"1");}}catch(x){}})();`;

/** Custom event so non-React code (games) can react to changes. */
export const A11Y_EVENT = "th:a11y-change";
export const A11Y_OPEN_EVENT = "th:a11y-open";

/** Open the accessibility panel from anywhere (buttons, command palette). */
export function openA11yPanel() {
  window.dispatchEvent(new CustomEvent(A11Y_OPEN_EVENT));
}
