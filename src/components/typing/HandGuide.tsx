"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  KEYS, KEYBOARD_WIDTH, FINGER_COLORS, FINGER_HOME, FINGER_NAMES, INSCRIPT_LEGENDS, REMINGTON_LEGENDS,
  keyByCode, keyForChar, shiftFor, describeReach, type Finger, type GuideLayout, type KeyDef,
} from "@/data/keyboard";

/**
 * Hand guide v2
 * ─────────────
 * One SVG: a full keyboard (finger-zone tinted) with translucent hands
 * resting on the home row. For the next character:
 *   • the correct finger lights up in its zone colour and physically
 *     stretches from its home key to the target key (animated reach),
 *   • the target key pulses; the key after it is shown as a dashed "ghost",
 *   • Shift is shown on the opposite hand's little finger,
 *   • a wrong keystroke flashes the key that was expected,
 *   • physical key presses depress the matching key cap,
 *   • Hindi uses the Inscript layout with Devanagari legends.
 * Everything is CSS-themed and honours prefers-reduced-motion.
 */

const U = 10; // svg units per key
const KB_H = 5 * U;
const VIEW_H = 76;

const center = (k: KeyDef) => ({ x: (k.x + k.w / 2) * U, y: (k.y + 0.5) * U });

const LEFT: Finger[] = ["lp", "lr", "lm", "li"];
const RIGHT: Finger[] = ["ri", "rm", "rr", "rp"];

// Knuckle anchors (fixed) — derived from home keys, pulled toward each palm.
function knuckles() {
  const out = {} as Record<Finger, { x: number; y: number }>;
  const drop: Record<string, number> = { lp: 52, lr: 49, lm: 48, li: 50, ri: 50, rm: 48, rr: 49, rp: 52 };
  const lc = LEFT.map((f) => center(keyByCode(FINGER_HOME[f])!).x);
  const rc = RIGHT.map((f) => center(keyByCode(FINGER_HOME[f])!).x);
  const lMid = lc.reduce((a, b) => a + b) / 4;
  const rMid = rc.reduce((a, b) => a + b) / 4;
  LEFT.forEach((f, i) => (out[f] = { x: lc[i] + (lMid - lc[i]) * 0.22, y: drop[f] }));
  RIGHT.forEach((f, i) => (out[f] = { x: rc[i] + (rMid - rc[i]) * 0.22, y: drop[f] }));
  out.lt = { x: lMid + 15, y: 60 };
  out.rt = { x: rMid - 15, y: 60 };
  return out;
}
const KNUCKLE = knuckles();

function restTip(f: Finger) {
  if (f === "lt") return { x: KNUCKLE.lt.x + 6, y: 45 };
  if (f === "rt") return { x: KNUCKLE.rt.x - 6, y: 45 };
  return center(keyByCode(FINGER_HOME[f])!);
}

const FINGERS: Finger[] = ["lp", "lr", "lm", "li", "lt", "rt", "ri", "rm", "rr", "rp"];
const FINGER_W: Record<Finger, number> = { lp: 5.6, lr: 6.4, lm: 6.8, li: 6.8, lt: 7.4, rt: 7.4, ri: 6.8, rm: 6.8, rr: 6.4, rp: 5.6 };

export interface HandGuideProps {
  nextChar: string;
  afterChar?: string;
  layout?: GuideLayout;
  showHands?: boolean;
  showZones?: boolean;
  /** Increment `id` to flash a wrong-key hint for `code`. */
  flash?: { code: string; id: number } | null;
  heat?: Record<string, number>;
  className?: string;
}

function HandGuideImpl({ nextChar, afterChar, layout = "qwerty", showHands = true, showZones = true, flash, heat, className }: HandGuideProps) {
  const hit = useMemo(() => keyForChar(nextChar, layout), [nextChar, layout]);
  const ghost = useMemo(() => (afterChar ? keyForChar(afterChar, layout) : null), [afterChar, layout]);
  const target = hit ? keyByCode(hit.code) : null;
  const shiftCode = hit?.shift ? shiftFor(hit.code) : null;
  const activeFinger: Finger | null = target ? (target.code === "Space" ? "rt" : target.finger) : null;
  const shiftFinger: Finger | null = shiftCode ? (shiftCode === "ShiftLeft" ? "lp" : "rp") : null;

  // Animated fingertip positions (rAF lerp — CSS can't transition SVG line endpoints).
  const goals = useMemo(() => {
    const g = {} as Record<Finger, { x: number; y: number }>;
    for (const f of FINGERS) g[f] = restTip(f);
    if (target && activeFinger) {
      const c = center(target);
      g[activeFinger] = target.code === "Space" ? { x: restTip("rt").x, y: c.y } : c;
    }
    if (shiftCode && shiftFinger) g[shiftFinger] = center(keyByCode(shiftCode)!);
    return g;
  }, [target, activeFinger, shiftCode, shiftFinger]);

  const [tips, setTips] = useState(goals);
  const tipsRef = useRef(tips);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      tipsRef.current = goals;
      setTips(goals);
      return;
    }
    let raf = 0;
    const step = () => {
      let moving = false;
      const next = { ...tipsRef.current };
      for (const f of FINGERS) {
        const cur = next[f];
        const goal = goals[f];
        const nx = cur.x + (goal.x - cur.x) * 0.32;
        const ny = cur.y + (goal.y - cur.y) * 0.32;
        if (Math.abs(nx - goal.x) > 0.05 || Math.abs(ny - goal.y) > 0.05) moving = true;
        next[f] = moving ? { x: nx, y: ny } : goal;
      }
      tipsRef.current = next;
      setTips(next);
      if (moving) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [goals]);

  // Physical key-press feedback.
  const [pressed, setPressed] = useState<string | null>(null);
  useEffect(() => {
    let t = 0;
    const down = (e: KeyboardEvent) => {
      setPressed(e.code);
      window.clearTimeout(t);
      t = window.setTimeout(() => setPressed(null), 120);
    };
    window.addEventListener("keydown", down, { passive: true });
    return () => {
      window.removeEventListener("keydown", down);
      window.clearTimeout(t);
    };
  }, []);

  const [flashCode, setFlashCode] = useState<string | null>(null);
  useEffect(() => {
    if (!flash) return;
    setFlashCode(flash.code);
    const t = window.setTimeout(() => setFlashCode(null), 380);
    return () => window.clearTimeout(t);
  }, [flash]);

  const maxHeat = heat ? Math.max(1, ...Object.values(heat)) : 1;

  const hint = target
    ? `${FINGER_NAMES[activeFinger!]} — ${describeReach(target.code)}${shiftCode ? `, hold ${shiftCode === "ShiftLeft" ? "left" : "right"} Shift with the other little finger` : ""}`
    : nextChar
      ? "This character isn't on the guide keyboard — type it with your system's input method."
      : "Ready when you are.";

  return (
    <figure className={`th-hands ${className || ""}`} aria-label="Finger guide">
      <svg viewBox={`0 0 ${KEYBOARD_WIDTH * U} ${showHands ? VIEW_H : KB_H + 1}`} className="th-hands-svg" role="img" aria-label={hint}>
        <defs>
          <linearGradient id="th-palm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--th-hand-fill)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--th-hand-fill)" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* keyboard */}
        <g className="th-hands-keys">
          {KEYS.map((k) => {
            const isTarget = target?.code === k.code;
            const isShift = shiftCode === k.code;
            const isGhost = !isTarget && ghost?.code === k.code;
            const h = heat?.[k.label] ? heat[k.label] / maxHeat : 0;
            const legend = layout === "inscript" ? INSCRIPT_LEGENDS[k.code] : layout === "remington" ? REMINGTON_LEGENDS[k.code] : undefined;
            const cls = [
              "th-key",
              isTarget && "is-target",
              isShift && "is-shift",
              isGhost && "is-ghost",
              k.home && "is-home",
              pressed === k.code && "is-pressed",
              flashCode === k.code && "is-wrong",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <g key={k.code} className={cls} style={{ ["--zone" as string]: FINGER_COLORS[k.finger] }}>
                <rect
                  x={k.x * U + 0.55}
                  y={k.y * U + 0.55}
                  width={k.w * U - 1.1}
                  height={U - 1.1}
                  rx={1.8}
                  className="th-key-cap"
                  style={{ fillOpacity: undefined }}
                />
                {showZones && k.code !== "Space" && <rect x={k.x * U + 0.55} y={k.y * U + 0.55} width={k.w * U - 1.1} height={U - 1.1} rx={1.8} className="th-key-zone" />}
                {h > 0 && <rect x={k.x * U + 0.55} y={k.y * U + 0.55} width={k.w * U - 1.1} height={U - 1.1} rx={1.8} className="th-key-heat" style={{ opacity: 0.15 + h * 0.6 }} />}
                {legend ? (
                  <>
                    <text x={(k.x + k.w / 2) * U} y={k.y * U + 6.6} className="th-key-label th-key-hi">{legend.n}</text>
                    {legend.s && <text x={k.x * U + 2} y={k.y * U + 3.2} className="th-key-sub th-key-hi">{legend.s}</text>}
                    <text x={k.x * U + k.w * U - 2} y={k.y * U + 9} className="th-key-en">{k.label}</text>
                  </>
                ) : (
                  <text x={(k.x + k.w / 2) * U} y={k.y * U + 6.3} className={`th-key-label ${k.w > 1.2 ? "th-key-mod" : ""}`}>
                    {k.label.length === 1 ? k.label.toUpperCase() : k.label}
                  </text>
                )}
                {k.bump && <rect x={(k.x + 0.5) * U - 1.6} y={k.y * U + 7.8} width={3.2} height={0.7} rx={0.35} className="th-key-bump" />}
              </g>
            );
          })}
        </g>

        {/* reach path from home key to target */}
        {target && activeFinger && !target.home && target.code !== "Space" && (
          <line
            className="th-reach"
            x1={restTip(activeFinger).x}
            y1={restTip(activeFinger).y}
            x2={center(target).x}
            y2={center(target).y}
            style={{ stroke: FINGER_COLORS[activeFinger] }}
          />
        )}

        {/* hands */}
        {showHands && (
          <g className="th-hands-hands" aria-hidden="true">
            {(["l", "r"] as const).map((side) => {
              const fs = side === "l" ? LEFT : RIGHT;
              const thumb: Finger = side === "l" ? "lt" : "rt";
              const ks = fs.map((f) => KNUCKLE[f]);
              const xs = ks.map((p) => p.x);
              const minX = Math.min(...xs) - 3.5;
              const maxX = Math.max(...xs) + 3.5;
              const top = Math.min(...ks.map((p) => p.y));
              const wristY = VIEW_H - 1;
              const palm = `M ${minX} ${top + 4} Q ${minX - 1} ${wristY - 6} ${minX + 6} ${wristY} L ${maxX - 6} ${wristY} Q ${maxX + 1} ${wristY - 6} ${maxX} ${top + 4} Q ${(minX + maxX) / 2} ${top - 3} ${minX} ${top + 4} Z`;
              return (
                <g key={side} className="th-hand">
                  <path d={palm} className="th-palm" fill="url(#th-palm)" />
                  {[...fs, thumb].map((f) => {
                    const k = KNUCKLE[f];
                    const t = tips[f];
                    const active = f === activeFinger || f === shiftFinger;
                    return (
                      <g key={f} className={`th-finger ${active ? "is-active" : ""}`} style={{ ["--finger" as string]: FINGER_COLORS[f] }}>
                        <line x1={k.x} y1={k.y} x2={t.x} y2={t.y} strokeWidth={FINGER_W[f]} className="th-finger-body" />
                        <circle cx={t.x} cy={t.y} r={FINGER_W[f] / 2 - 0.4} className="th-finger-tip" />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        )}
      </svg>
      <figcaption className="th-hands-hint" aria-live="polite">
        {activeFinger && <span className="th-hands-dot" style={{ background: FINGER_COLORS[activeFinger] }} />}
        {hint}
      </figcaption>
    </figure>
  );
}

export const HandGuide = memo(HandGuideImpl);
