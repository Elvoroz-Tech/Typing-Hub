"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minimize2, Download, Info, X } from "lucide-react";

/* ════════════════════════════════════════════════════════════════════
   Viz kit core — shared by every chart in components/viz.
   Interaction contract (every chart):
     • hover / touch  → highlight + rich tooltip, the rest dims
     • click / tap    → pin a selection (and tell the page via onSelect)
     • keyboard       → Tab into the chart, ← → ↑ ↓ move, Enter pins, Esc clears
     • card actions   → "What is this?", full-screen, download PNG
   Animations run once when the chart scrolls into view; calm mode and
   prefers-reduced-motion switch them off (styles in styles/viz.css).
   ════════════════════════════════════════════════════════════════════ */

export const PALETTE = ["var(--th-indigo)", "var(--th-marigold)", "var(--th-leaf)", "var(--th-ribbon)", "#8b5cf6", "#0ea5e9", "#ec4899", "#14b8a6", "#f97316", "#64748b"];
export const color = (i: number) => PALETTE[i % PALETTE.length]!;

export const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: 0 }) : "—");

export const scale = (d0: number, d1: number, r0: number, r1: number) => {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (v: number) => r0 + (v - d0) * k;
};

/** Nice rounded axis ticks. */
export function ticks(min: number, max: number, count = 5): number[] {
  if (!(max > min)) return [min];
  const step0 = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
  // always end on a tick at or above the data so nothing is drawn outside the chart
  if (!out.length || out[out.length - 1]! < max - 1e-9) out.push(Math.round(((out[out.length - 1] ?? Math.floor(min / step) * step) + step) * 1000) / 1000);
  return out;
}

/** Width of an element (ResizeObserver). */
export function useWidth<T extends HTMLElement>(initial = 600): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const nw = Math.round(e!.contentRect.width);
      if (nw > 0) setW(nw);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** True once the element has been on screen (entrance animations start then). */
export function useInView<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- no observer support: show at once
    if (typeof IntersectionObserver === "undefined") return setSeen(true);
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

/** Count-up number (eases out; instant in calm / reduced-motion). */
export function useCountUp(target: number, ms = 900, run = true) {
  const [v, setV] = useState(run ? 0 : target);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- jump straight to the value when not animating
    if (!run) return setV(target);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("th-calm");
    if (calm) return setV(target);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(target * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, run]);
  return v;
}

/* ── Tooltip ─────────────────────────────────────────────────────── */
export interface TipState {
  x: number;
  y: number;
  content: React.ReactNode;
}
const TipCtx = createContext<{ host: React.RefObject<HTMLDivElement | null> } | null>(null);

/** Tooltip state for one chart. `show` takes coordinates relative to the chart box. */
export function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const show = useCallback((x: number, y: number, content: React.ReactNode) => setTip({ x, y, content }), []);
  const hide = useCallback(() => setTip(null), []);
  return { tip, show, hide };
}

/** Pointer position relative to an element. */
export function rel(e: React.PointerEvent | React.MouseEvent, el: Element | null) {
  const r = el?.getBoundingClientRect();
  return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
}

export function Tip({ tip, width }: { tip: TipState | null; width: number }) {
  if (!tip) return null;
  const left = Math.max(6, Math.min(tip.x + 14, width - 220));
  const flip = tip.x + 14 + 220 > width && tip.x > 230;
  return (
    <div className="th-viz-tip" role="status" style={{ left: flip ? tip.x - 14 : left, top: Math.max(4, tip.y - 12), transform: flip ? "translateX(-100%)" : undefined }}>
      {tip.content}
    </div>
  );
}

export function TipRow({ c, label, value }: { c?: string; label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="th-viz-tip-row">
      {c && <i style={{ background: c }} />}
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/* ── Keyboard navigation over N items ────────────────────────────── */
export function useKeyNav(n: number, onPin?: (i: number | null) => void) {
  const [active, setActive] = useState<number | null>(null);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return;
    if (["ArrowRight", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      setActive((a) => (a == null ? 0 : (a + 1) % n));
    } else if (["ArrowLeft", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      setActive((a) => (a == null ? n - 1 : (a - 1 + n) % n));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPin?.(active);
    } else if (e.key === "Escape") {
      setActive(null);
      onPin?.(null);
    }
  };
  return { active, setActive, onKeyDown, onBlur: () => setActive(null) };
}

/* ── Card frame ───────────────────────────────────────────────────── */
interface CardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Plain-language "what does this chart tell me?" */
  info?: React.ReactNode;
  /** Extra controls (legend toggles, view switches …) */
  actions?: React.ReactNode;
  className?: string;
  /** grid span: 1 (default), 2, or "full" */
  span?: 1 | 2 | "full";
  children: (size: { width: number; expanded: boolean }) => React.ReactNode;
  /** File name for PNG export. */
  name?: string;
  icon?: React.ReactNode;
}

export function VizCard({ title, subtitle, info, actions, className, span = 1, children, name, icon }: CardProps) {
  const [box, width] = useWidth<HTMLDivElement>();
  const [ref, seen] = useInView<HTMLElement>();
  const [expanded, setExpanded] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const id = useId();

  useEffect(() => {
    if (!expanded) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [expanded]);

  const download = async () => {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    // inline computed colours so CSS variables survive export
    const cs = getComputedStyle(document.documentElement);
    let src = new XMLSerializer().serializeToString(clone).replace(/var\((--[\w-]+)\)/g, (_, v: string) => cs.getPropertyValue(v).trim() || "#888");
    if (!src.includes("xmlns=")) src = src.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    const { width: w, height: h } = svg.getBoundingClientRect();
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext("2d")!;
      g.fillStyle = cs.getPropertyValue("--th-bg-raised").trim() || "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.scale(2, 2);
      g.drawImage(img, 0, 0, w, h);
      const a = document.createElement("a");
      a.download = `${name || "typing-yatra-chart"}.png`;
      a.href = c.toDataURL("image/png");
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  };

  const body = (
    <section
      ref={ref}
      className={`th-viz-card${seen ? " is-in" : ""}${expanded ? " is-expanded" : ""}${span === 2 ? " is-span2" : span === "full" ? " is-full" : ""}${className ? ` ${className}` : ""}`}
      aria-labelledby={`${id}-t`}
    >
      <header className="th-viz-head">
        <div className="th-viz-titles">
          <h3 id={`${id}-t`} className="th-viz-title">
            {icon}
            {title}
          </h3>
          {subtitle && <p className="th-viz-sub">{subtitle}</p>}
        </div>
        <div className="th-viz-actions">
          {actions}
          {info && (
            <button type="button" className="th-viz-btn" aria-expanded={showInfo} aria-label="What does this chart show?" title="What does this chart show?" onClick={() => setShowInfo((v) => !v)}>
              <Info size={15} />
            </button>
          )}
          <button type="button" className="th-viz-btn" aria-label="Download as image" title="Download as image" onClick={download}>
            <Download size={15} />
          </button>
          <button type="button" className="th-viz-btn" aria-label={expanded ? "Exit full screen" : "Full screen"} title={expanded ? "Exit full screen (Esc)" : "Full screen"} onClick={() => setExpanded((v) => !v)}>
            {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </header>
      {showInfo && info && (
        <div className="th-viz-info">
          <p>{info}</p>
          <button type="button" className="th-viz-btn" aria-label="Close" onClick={() => setShowInfo(false)}>
            <X size={14} />
          </button>
        </div>
      )}
      <div className="th-viz-body" ref={box}>
        <TipCtx.Provider value={{ host: box }}>{children({ width, expanded })}</TipCtx.Provider>
      </div>
    </section>
  );

  if (expanded && typeof document !== "undefined")
    return (
      <>
        <section className="th-viz-card is-placeholder" aria-hidden="true" />
        {createPortal(
          <div className="th-viz-overlay" onMouseDown={(e) => e.target === e.currentTarget && setExpanded(false)}>
            {body}
          </div>,
          document.body,
        )}
      </>
    );
  return body;
}

export const useTipHost = () => useContext(TipCtx);

/** Legend that toggles series on/off. */
export function Legend({ items, hidden, onToggle }: { items: { id: string; label: string; c: string }[]; hidden: Set<string>; onToggle: (id: string) => void }) {
  return (
    <div className="th-viz-legend" role="group" aria-label="Show or hide series">
      {items.map((it) => (
        <button key={it.id} type="button" className="th-viz-leg" aria-pressed={!hidden.has(it.id)} onClick={() => onToggle(it.id)}>
          <i style={{ background: it.c }} />
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function useToggleSet(initial: string[] = []) {
  const [set, setSet] = useState(() => new Set(initial));
  const toggle = useCallback((id: string) => setSet((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  }), []);
  return [set, toggle] as const;
}

/** Segmented switch for chart views (e.g. Treemap ⇄ Sunburst). */
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="th-viz-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Empty state inside a chart body. */
export function VizEmpty({ children }: { children: React.ReactNode }) {
  return <p className="th-viz-empty">{children}</p>;
}
