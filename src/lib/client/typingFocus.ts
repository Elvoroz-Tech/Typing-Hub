"use client";

/**
 * Keeps the part of the page where typing happens on screen.
 *
 * Used by every typing surface (TypingStage, ExamView, the tool pages) and
 * by every game. Works the same on desktops, tablets and phones:
 *
 *  - the visible band is the *visual* viewport (so the on-screen keyboard on
 *    phones is taken into account) minus the sticky header and the bottom
 *    tab bar;
 *  - the "zone" is the nearest `[data-typing-zone]` (or `.th-test`) around
 *    the typing element. We show as much of it as fits, but the typing
 *    element itself is always fully visible;
 *  - while a test or game is running we set `html[data-th-typing]`, which on
 *    small screens slides the header away and hides the tab bar / floating
 *    buttons so the text gets the whole screen.
 */

let lastAt = 0;
let lastPath = "";
if (typeof window !== "undefined") {
  const mark = () => {
    lastAt = Date.now();
    lastPath = window.location.pathname;
  };
  window.addEventListener("pointerdown", mark, { capture: true, passive: true });
  window.addEventListener("keydown", mark, { capture: true });

  // `--th-vvh` = height of the part of the screen not covered by the on-screen
  // keyboard. CSS uses it to size typing boxes so they fit above the keyboard.
  const setVvh = () => {
    const h = window.visualViewport?.height ?? window.innerHeight;
    document.documentElement.style.setProperty("--th-vvh", `${Math.round(h)}px`);
  };
  setVvh();
  window.visualViewport?.addEventListener("resize", setVvh);
  window.addEventListener("resize", setVvh);
}

/**
 * True when the visitor just did something ON THIS PAGE (e.g. pressed "Start")
 * — as opposed to arriving from a link, where we must not jump past the page intro.
 */
export const justInteractedHere = (withinMs = 4000) => Date.now() - lastAt < withinMs && lastPath === window.location.pathname;

const SMALL = "(max-width: 860px)";
const GAP = 8;

function calm(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("th-calm");
  } catch {
    return false;
  }
}

function typingChromeHidden(): boolean {
  return document.documentElement.hasAttribute("data-th-typing") && window.matchMedia(SMALL).matches;
}

/** The part of the layout viewport that is really visible, in client coordinates. */
export function visibleBand(): { top: number; bottom: number } {
  const vv = window.visualViewport;
  const vTop = vv ? vv.offsetTop : 0;
  const vBottom = vTop + (vv ? vv.height : window.innerHeight);
  let top = vTop;
  let bottom = vBottom;
  if (!typingChromeHidden()) {
    const header = document.querySelector<HTMLElement>(".th-header");
    if (header) {
      const r = header.getBoundingClientRect();
      const pos = getComputedStyle(header).position;
      if ((pos === "sticky" || pos === "fixed") && r.bottom > top && r.height > 0) top = r.bottom;
    }
    const tab = document.querySelector<HTMLElement>(".th-tabbar");
    if (tab && getComputedStyle(tab).display !== "none") {
      const r = tab.getBoundingClientRect();
      if (r.height > 0 && r.top < bottom && r.top > top) bottom = r.top;
    }
  }
  return { top: top + GAP, bottom: bottom - GAP };
}

export interface BringOptions {
  /** Scroll even when the element is already fully visible (re-centre on the zone). */
  force?: boolean;
  smooth?: boolean;
  /** Extra element (e.g. live stats) we would like to keep visible above the target. */
  head?: HTMLElement | null;
}

/**
 * Scroll the window so `el` (the typing box / game stage) is fully visible,
 * showing as much of its zone as fits above it.
 */
export function bringIntoView(el: HTMLElement | null | undefined, opts: BringOptions = {}) {
  if (!el || typeof window === "undefined") return;
  // Full-screen OTG mode lays itself out; never scroll the page under it.
  if (document.querySelector("[data-otg='1']")) return;
  const { top, bottom } = visibleBand();
  const room = bottom - top;
  if (room < 40) return;
  const er = el.getBoundingClientRect();
  const zone = el.closest<HTMLElement>("[data-typing-zone], .th-test, .th-game");
  const head = opts.head ?? zone?.querySelector<HTMLElement>("[data-typing-head], .th-live, .th-tcs-bar, .th-game-hud") ?? null;

  // Candidate top edges, from "show the most" to "show just the typing box".
  const candidates: number[] = [];
  if (zone && zone !== el) candidates.push(zone.getBoundingClientRect().top);
  if (head && head.getBoundingClientRect().top <= er.top) candidates.push(head.getBoundingClientRect().top);
  candidates.push(er.top);

  let anchor = er.top;
  for (const c of candidates) {
    if (er.bottom - c <= room) {
      anchor = c;
      break;
    }
  }
  const fullyVisible = er.top >= top - 1 && er.bottom <= bottom + 1 && anchor >= top - 1;
  if (fullyVisible && !opts.force) return;

  // Pin the chosen edge just under the header. If the typing box is taller than
  // the band, its top goes there (the caret line is kept near the top inside it).
  const delta = anchor - top;
  if (Math.abs(delta) < 3) return;
  window.scrollBy({ top: delta, behavior: opts.smooth && !calm() ? "smooth" : "auto" });
}

/** Run `bringIntoView` after layout settles (two frames — new content has painted). */
export function bringIntoViewSoon(el: HTMLElement | null | undefined, opts: BringOptions = {}) {
  if (typeof window === "undefined") return;
  requestAnimationFrame(() => requestAnimationFrame(() => bringIntoView(el, opts)));
}

const holders = new Set<symbol>();
/** Mark the page as "typing in progress" (hides chrome on small screens). Returns a release fn. */
export function holdTypingChrome(): () => void {
  const id = Symbol("typing");
  holders.add(id);
  document.documentElement.setAttribute("data-th-typing", "1");
  return () => {
    holders.delete(id);
    if (!holders.size) document.documentElement.removeAttribute("data-th-typing");
  };
}

/** Focus an input without letting the browser jump to it (we position the page ourselves). */
export function focusNoScroll(el: HTMLElement | null | undefined) {
  if (!el) return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
}

/**
 * While `el` is focused, follow the visual viewport (phone keyboard opening /
 * closing, rotation, address bar) and keep the target visible.
 */
export function followViewport(target: () => HTMLElement | null, opts: BringOptions = {}): () => void {
  const vv = window.visualViewport;
  let t = 0;
  const run = () => {
    window.clearTimeout(t);
    t = window.setTimeout(() => bringIntoView(target(), opts), 120);
  };
  vv?.addEventListener("resize", run);
  window.addEventListener("orientationchange", run);
  window.addEventListener("resize", run);
  return () => {
    window.clearTimeout(t);
    vv?.removeEventListener("resize", run);
    window.removeEventListener("orientationchange", run);
    window.removeEventListener("resize", run);
  };
}
