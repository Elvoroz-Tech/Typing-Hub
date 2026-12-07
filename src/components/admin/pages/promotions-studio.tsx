"use client";

/**
 * Ad editor ("studio", v2.10.1 — redesigned in v2.11.0). Opens as a large window over the admin: six steps on the
 * left (each with a short summary), the form in the middle in clear sections, and a realistic preview on the right
 * that shows the ad inside a mock page of this site at the real device width — in every kind of place it uses
 * (page, side rails, banner, sticky bar, floating card, full-screen with a playable countdown).
 *
 * v2.11.0: image / video size — automatic, an exact width × height in px, or a % of the file's real size (measured
 * here when the file loads and saved with the ad). Neutral class names (tya-st-*, tya-pv-*, preview tya-cv-*) so ad
 * blockers can't hide the editor.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  X, Save, Image as ImageIcon, Film, Type, Upload, Link2, Palette, Timer, MapPin, CalendarClock, MousePointerClick,
  Monitor, Tablet, Smartphone, ExternalLink, AlertTriangle, Check, LayoutTemplate, Info, Lock, Unlock, Maximize2,
  Ruler, Percent, AlignLeft, AlignCenter, AlignRight,
} from "lucide-react";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL } from "@/data/adPlacements";
import {
  adCampaignSchema, TEXT_POSITIONS, MEDIA_RATIOS, DEVICES, DURATION_PRESETS,
  type AdCampaignInput, type PlacementConfig,
} from "@/lib/shared/ads/schema";
import { adLink, mediaDisplaySize } from "@/lib/shared/ads/select";
import { AdPreview, type FullTiming } from "./promotions-preview";
import { useLoad } from "../ui";

export type Draft = Omit<AdCampaignInput, "schedule"> & { _id?: string; schedule: Omit<AdCampaignInput["schedule"], "startAt" | "endAt"> & { startAt: string | null; endAt: string | null } };

const STEPS = [
  { id: "content", label: "Content", icon: LayoutTemplate },
  { id: "link", label: "Link & clicks", icon: Link2 },
  { id: "design", label: "Design & size", icon: Palette },
  { id: "timing", label: "Timing & skip", icon: Timer },
  { id: "where", label: "Where it shows", icon: MapPin },
  { id: "when", label: "When & limits", icon: CalendarClock },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const THEMES: { name: string; design: Partial<AdCampaignInput["design"]> }[] = [
  { name: "Midnight", design: { cardBg: "#2a2f6b", cardBg2: "#0c0e1a", borderColor: "#2c3260", titleColor: "#ffffff", bodyColor: "#b9bfe3", ctaBg: "#7c8cff", ctaColor: "#ffffff", textBg: "#0c0e1a" } },
  { name: "Clean white", design: { cardBg: "#ffffff", cardBg2: "#f3f5fb", borderColor: "#e2e6f0", titleColor: "#141a33", bodyColor: "#4a5270", ctaBg: "#2f4bff", ctaColor: "#ffffff", textBg: "#ffffff" } },
  { name: "Festive", design: { cardBg: "#7a1f3d", cardBg2: "#f08a24", borderColor: "#f08a24", titleColor: "#ffffff", bodyColor: "#ffe9d6", ctaBg: "#ffffff", ctaColor: "#7a1f3d", textBg: "#3d0f1f" } },
  { name: "Fresh green", design: { cardBg: "#0f5132", cardBg2: "#1f9d55", borderColor: "#2fbf71", titleColor: "#ffffff", bodyColor: "#d6f5e3", ctaBg: "#ffd43b", ctaColor: "#13241a", textBg: "#0b3b24" } },
  { name: "Sunrise", design: { cardBg: "#fff4e0", cardBg2: "#ffd6a5", borderColor: "#ffb870", titleColor: "#3b2410", bodyColor: "#6b4a2a", ctaBg: "#e8590c", ctaColor: "#ffffff", textBg: "#fff4e0" } },
  { name: "Slate", design: { cardBg: "#1f2937", cardBg2: "#111827", borderColor: "#374151", titleColor: "#f9fafb", bodyColor: "#d1d5db", ctaBg: "#22d3ee", ctaColor: "#0b1220", textBg: "#111827" } },
];

/** Common ad sizes (IAB) for the "Exact size" option. */
const SIZE_PRESETS: [number, number, string][] = [
  [300, 250, "Medium rectangle"], [336, 280, "Large rectangle"], [728, 90, "Leaderboard"], [970, 250, "Billboard"],
  [160, 600, "Skyscraper"], [300, 600, "Half page"], [320, 100, "Large mobile"], [468, 60, "Banner"],
];

const lines = (v: string) => v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

// ── controls ──────────────────────────────────────────────────────────────────────────────────────────
function StepHead({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="tya-st-head">
      <h2>{title}</h2>
      {lead && <p>{lead}</p>}
    </header>
  );
}
/** A titled section of the form. */
function Card({ title, sub, children, aside }: { title?: ReactNode; sub?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="tya-st-card">
      {(title || aside) && (
        <div className="tya-st-cardhead">
          <span>{title && <h3>{title}</h3>}{sub && <small>{sub}</small>}</span>
          {aside}
        </div>
      )}
      <div className="tya-st-cardbody">{children}</div>
    </section>
  );
}
function Field({ label, hint, children, wide }: { label: ReactNode; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`tya-st-field${wide ? " tya-st-wide" : ""}`}>
      <span className="tya-st-label">{label}</span>
      {children}
      {hint && <span className="tya-st-hint">{hint}</span>}
    </label>
  );
}
function Group({ label, hint, children, wide }: { label: ReactNode; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`tya-st-field${wide ? " tya-st-wide" : ""}`} role="group">
      <span className="tya-st-label">{label}</span>
      {children}
      {hint && <span className="tya-st-hint">{hint}</span>}
    </div>
  );
}
function Seg<T extends string>({ value, onChange, options, full }: { value: T; onChange: (v: T) => void; options: { v: T; label: ReactNode; icon?: ReactNode; title?: string }[]; full?: boolean }) {
  return (
    <div className={`tya-st-seg${full ? " is-full" : ""}`}>
      {options.map((o) => (
        <button type="button" key={o.v} aria-pressed={value === o.v} title={o.title} onClick={() => onChange(o.v)}>{o.icon}{o.label}</button>
      ))}
    </div>
  );
}
function Tiles<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; title: string; text: string; icon: ReactNode }[] }) {
  return (
    <div className="tya-st-tiles">
      {options.map((o) => (
        <button type="button" key={o.v} className="tya-st-tile" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
          <span className="tya-st-tile-icon">{o.icon}</span>
          <span className="tya-st-tile-text"><strong>{o.title}</strong><small>{o.text}</small></span>
          <span className="tya-st-tile-radio" aria-hidden="true">{value === o.v && <Check size={12} strokeWidth={3} />}</span>
        </button>
      ))}
    </div>
  );
}
function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="tya-st-switchrow">
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
      <button type="button" className={`tya-st-toggle${on ? " is-on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><span aria-hidden="true" /></button>
    </div>
  );
}
/** Number box with its unit inside the field. */
function NumBox({ value, min, max, step = 1, unit, onChange, label, width }: { value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void; label: string; width?: number }) {
  return (
    <span className="tya-st-num" style={width ? { width } : undefined}>
      <input type="number" inputMode="numeric" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(clamp(Number(e.target.value) || 0, min, max))} />
      {unit && <em>{unit}</em>}
    </span>
  );
}
/** Slider with the exact value in a small box on the label row (never side by side with the slider). */
function Range({ label, value, min, max, step = 1, unit = "", onChange, hint }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void; hint?: string }) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="tya-st-field" role="group" aria-label={label}>
      <span className="tya-st-label">{label}<NumBox value={value} min={min} max={max} step={step} unit={unit.trim()} label={label} onChange={onChange} /></span>
      <input className="tya-st-slider" type="range" min={min} max={max} step={step} value={value} style={{ ["--pct" as string]: `${pct}%` }} onChange={(e) => onChange(Number(e.target.value))} aria-label={`${label} slider`} />
      {hint && <span className="tya-st-hint">{hint}</span>}
    </div>
  );
}
/** Colour swatch + hex in one field. */
function Color({ label, value, onChange, allowEmpty }: { label: string; value: string; onChange: (v: string) => void; allowEmpty?: boolean }) {
  const valid = /^#[0-9a-f]{6}$/i.test(value) || /^#[0-9a-f]{3}$/i.test(value);
  return (
    <div className="tya-st-field" role="group" aria-label={label}>
      <span className="tya-st-label">{label}</span>
      <span className={`tya-st-colorbox${!valid && value ? " is-bad" : ""}`}>
        <span className={`tya-st-swatch${!value ? " is-none" : ""}`} style={{ background: valid ? value : undefined }}>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`} />
        </span>
        <input value={value} maxLength={7} spellCheck={false} onChange={(e) => onChange(e.target.value.trim())} placeholder={allowEmpty ? "none" : "#rrggbb"} aria-label={`${label} hex`} />
        {allowEmpty && value && <button type="button" className="tya-st-clear" onClick={() => onChange("")} title="No colour">None</button>}
      </span>
    </div>
  );
}
function Count({ v, max }: { v: string; max: number }) {
  return <span className={`tya-st-count${v.length > max * 0.9 ? " is-near" : ""}`}>{v.length}/{max}</span>;
}

/** Real size of an image / video file (null when it can't be loaded). */
function measureMedia(url: string, kind: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const done = (w: number, h: number) => resolve(w > 0 && h > 0 ? { w, h } : null);
    if (kind === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
      v.onerror = () => resolve(null);
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => done(img.naturalWidth, img.naturalHeight);
      img.onerror = () => resolve(null);
      img.src = url;
    }
    window.setTimeout(() => resolve(null), 15000);
  });
}

// ── the studio ────────────────────────────────────────────────────────────────────────────────────────
interface PlacementInfo { id: string; type: string; label: string; page: string; config: PlacementConfig }

export function AdStudio({ draft, uploads, source, label, onClose, onSaved }: { draft: Draft; uploads: boolean; source: string; label: string; onClose: () => void; onSaved: () => void }) {
  const [a, setA] = useState<Draft>(() => JSON.parse(JSON.stringify(draft)));
  /** What "unsaved changes" compares with (the measured real size of the file is not a change of yours). */
  const [base, setBase] = useState<Draft>(() => JSON.parse(JSON.stringify(draft)));
  const [step, setStep] = useState<StepId>("content");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
  const [mediaFailed, setMediaFailed] = useState("");
  const [measuring, setMeasuring] = useState(false);
  const [hidden, setHidden] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pl = useLoad<{ placements: PlacementInfo[] }>("/api/admin/campaigns/placements");
  const placements = pl.data?.placements || [];

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((x) => ({ ...x, [k]: v }));
  const sub = <K extends "media" | "video" | "link" | "design" | "timing" | "targeting" | "schedule" | "caps">(k: K, patch: Partial<Draft[K]>) => setA((x) => ({ ...x, [k]: { ...x[k], ...patch } }));
  const d = a.design;
  const size = d.mediaSize;
  const setSize = (patch: Partial<Draft["design"]["mediaSize"]>) => setA((x) => ({ ...x, design: { ...x.design, mediaSize: { ...x.design.mediaSize, ...patch } } }));
  const parsed = useMemo(() => adCampaignSchema.safeParse(a), [a]);
  const problem = parsed.success ? "" : `${parsed.error.issues[0]?.path.join(" › ")}: ${parsed.error.issues[0]?.message}`;
  const dirty = JSON.stringify(a) !== JSON.stringify(base);

  // Esc closes (asks first when there are unsaved changes); Ctrl/⌘+S saves.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  });
  // Something in the browser (ad blocker / shield) may still hide the preview: say so instead of a blank box.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const el = frame.current?.querySelector<HTMLElement>(".tya-cv");
      setHidden(!!el && (el.offsetHeight === 0 || getComputedStyle(el).display === "none" || getComputedStyle(el).visibility === "hidden"));
    }, 600);
    return () => window.clearTimeout(t);
  });
  // The file's real size (for "% of the real size" and to fill the other side of an exact size).
  const storeRealSize = (w: number, h: number) => {
    const fix = (x: Draft) => (x.media.url === a.media.url && (x.media.width !== w || x.media.height !== h) ? { ...x, media: { ...x.media, width: w, height: h } } : x);
    setA(fix);
    setBase(fix);
  };
  useEffect(() => {
    if (a.kind === "text" || !a.media.url) return;
    if (a.media.width > 0 && a.media.height > 0) return;
    let stop = false;
    setMeasuring(true);
    measureMedia(a.media.url, a.kind).then((r) => {
      if (stop) return;
      setMeasuring(false);
      if (r) storeRealSize(r.w, r.h);
    });
    return () => { stop = true; };
  }, [a.media.url, a.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  function close() {
    if (dirty && !window.confirm("Close without saving your changes?")) return;
    onClose();
  }
  async function save() {
    if (!parsed.success) { toast(problem, "error"); return; }
    setSaving(true);
    const { _id, ...body } = a;
    const r = _id ? await api(`/api/admin/campaigns/${_id}`, { method: "PUT", body }) : await api("/api/admin/campaigns", { body });
    setSaving(false);
    if (r.ok) { toast("Ad saved"); onSaved(); } else toast(r.data.message || "Couldn't save", "error");
  }
  async function upload(f: File) {
    const form = new FormData();
    form.set("file", f);
    setUploading(true);
    const r = await api<{ url: string; kind: "image" | "video" }>("/api/admin/campaigns/upload", { form });
    setUploading(false);
    if (r.ok) { setA((x) => ({ ...x, kind: r.data.kind, media: { ...x.media, url: r.data.url, width: 0, height: 0 } })); toast("Uploaded"); }
    else toast(r.data.message || "Upload failed", "error");
  }
  const setMediaUrl = (url: string) => sub("media", { url, width: 0, height: 0 });

  // ── summaries for the step list and the behaviour card ──
  const chosen = a.targeting.placements.includes("*") ? AD_PLACEMENTS : AD_PLACEMENTS.filter((p) => a.targeting.placements.includes(p.id));
  const fullScreen = chosen.filter((p) => p.type === "interstitial");
  const ownTiming = a.timing.mode === "custom";
  const timingText = (secs: number, skippable: boolean, after: number) => (skippable ? `${secs}s · skip after ${Math.min(after, secs)}s` : `${secs}s · can't skip`);
  const linkText = !a.link.url ? "Not clickable" : `${a.link.clickArea === "button" ? "Button" : "Whole ad"} → ${a.link.url.replace(/^https?:\/\//, "").slice(0, 28)}`;
  const whenText = a.schedule.startAt || a.schedule.endAt || a.schedule.days.length || a.schedule.hourFrom > 0 || a.schedule.hourTo < 24 ? "Scheduled" : "Always";
  const limitsText = [a.caps.perVisitorPerDay ? `${a.caps.perVisitorPerDay}/day per visitor` : "", a.caps.maxImpressions ? `stop at ${a.caps.maxImpressions} views` : ""].filter(Boolean).join(" · ");
  const real = { width: a.media.width, height: a.media.height };
  const shownSize = mediaDisplaySize(size, real);
  const sizeText = a.kind === "text" ? "" : size.mode === "auto" ? " · size automatic" : shownSize ? ` · ${shownSize.w ?? "auto"}×${shownSize.h ?? "auto"} px` : size.mode === "percent" ? ` · ${size.widthPct}% of real size` : "";
  const summary: Record<StepId, string> = {
    content: `${a.kind === "text" ? "Text only" : a.kind === "video" ? "Video" : "Image"}${a.title ? ` · “${a.title.slice(0, 22)}${a.title.length > 22 ? "…" : ""}”` : ""}`,
    link: linkText,
    design: `${{ beside: "Media beside text", stacked: "Media above text", overlay: "Text over media", "text-only": "Text only" }[d.layout]}${sizeText}`,
    timing: ownTiming ? timingText(a.timing.seconds, a.timing.skippable, a.timing.skipAfter) : "Each placement's timing",
    where: a.targeting.placements.includes("*") ? "Every placement" : chosen.length ? `${chosen.length} placement${chosen.length === 1 ? "" : "s"}` : "No placement yet!",
    when: `${whenText}${limitsText ? ` · ${limitsText}` : " · no limits"}`,
  };
  const stepWarn: Partial<Record<StepId, boolean>> = { where: !chosen.length, link: a.link.clickArea === "button" && !!a.link.url && !a.cta, content: a.kind !== "text" && !a.media.url };
  const offPlacements = chosen.filter((p) => placements.find((x) => x.id === p.id)?.config.enabled === false);
  const idx = STEPS.findIndex((s) => s.id === step);

  const previewAd = { ...a, _id: a._id, label: a.label || label };
  const finalLink = a.link.url ? adLink({ _id: a._id || "new", name: a.name, link: a.link }, chosen[0]?.id || "home.results", source) : "";
  const fullTiming: FullTiming = ownTiming
    ? { seconds: a.timing.seconds, skipAfter: a.timing.skippable ? Math.min(a.timing.skipAfter, a.timing.seconds) : null, ring: a.timing.showCountdown }
    : (() => {
        const c = fullScreen.map((p) => placements.find((x) => x.id === p.id)?.config).find(Boolean);
        return c ? { seconds: c.seconds, skipAfter: c.skippable ? Math.min(c.skipAfter, c.seconds) : null, ring: true } : { seconds: 5, skipAfter: 3, ring: true };
      })();

  return (
    <div className="tya-st" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="tya-st-win" role="dialog" aria-modal="true" aria-label={a._id ? "Edit ad" : "New ad"}>
      {/* top bar */}
      <header className="tya-st-top">
        <div className="tya-st-title">
          <small>{a._id ? "Edit ad" : "New ad"} · the name is only for admins</small>
          <input value={a.name} maxLength={80} onChange={(e) => set("name", e.target.value)} aria-label="Ad name" placeholder="Name this ad" />
        </div>
        <div className="tya-st-status">
          <Seg value={a.status} onChange={(v) => set("status", v)} options={[{ v: "active", label: <><i className="is-active" />Active</> }, { v: "paused", label: <><i className="is-paused" />Paused</> }, { v: "draft", label: <><i />Draft</> }]} />
        </div>
        <div className="tya-st-top-right">
          {problem ? <span className="tya-st-problem" title={problem}><AlertTriangle size={14} /> {problem}</span> : dirty ? <span className="tya-st-dirty"><i />Unsaved changes</span> : <span className="tya-st-saved"><Check size={14} /> All saved</span>}
          <button className="th-btn" onClick={close}>Cancel</button>
          <button className="th-btn th-btn-primary" disabled={saving || !parsed.success} onClick={save} title="Ctrl/⌘ + S"><Save size={15} /> {saving ? "Saving…" : "Save ad"}</button>
          <button className="tya-st-x" aria-label="Close" title="Close (Esc)" onClick={close}><X size={18} /></button>
        </div>
      </header>

      <div className="tya-st-body">
        {/* steps */}
        <nav className="tya-st-steps" aria-label="Ad settings">
          {STEPS.map((s, i) => (
            <button key={s.id} aria-current={step === s.id ? "step" : undefined} onClick={() => setStep(s.id)} className={stepWarn[s.id] ? "is-warn" : undefined}>
              <span className="tya-st-stepnum">{stepWarn[s.id] ? <AlertTriangle size={13} /> : <s.icon size={15} />}</span>
              <span><strong><em>{i + 1}</em> {s.label}</strong><small>{summary[s.id]}</small></span>
            </button>
          ))}
        </nav>

        {/* form */}
        <section className="tya-st-form">
          {step === "content" && (
            <>
              <StepHead title="What the ad shows" lead="Pick the kind of ad, add the picture or video, then write the words people read." />
              <Card title="Type of ad">
                <Tiles value={a.kind} onChange={(v) => set("kind", v)} options={[
                  { v: "image", title: "Image", text: "Photo, banner or graphic with text", icon: <ImageIcon size={20} /> },
                  { v: "video", title: "Video", text: "MP4 / WebM, autoplay or with controls", icon: <Film size={20} /> },
                  { v: "text", title: "Text only", text: "Headline, text and a button on a colour", icon: <Type size={20} /> },
                ]} />
              </Card>
              {a.kind !== "text" && (
                <Card title={a.kind === "video" ? "Video file" : "Image file"} sub={uploads ? "Drop a file, press Upload, or paste an address." : "Paste an https:// address (uploading needs Cloudinary — CLOUDINARY_* in .env)."}>
                  <div
                    className={`tya-st-drop${drag ? " is-drag" : ""}`}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f && uploads) upload(f); else if (f) toast("Uploads need Cloudinary — paste an address instead", "info"); }}
                  >
                    <div className="tya-st-drop-thumb">
                      {a.media.url ? (a.kind === "video" ? <Film size={26} /> : <img src={a.media.url} alt="" />) /* eslint-disable-line @next/next/no-img-element */ : <Upload size={26} />}
                    </div>
                    <div className="tya-st-drop-body">
                      <span className="tya-st-inline">
                        <input className="tya-st-input" value={a.media.url} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://… or /images/file.webp" aria-label={a.kind === "video" ? "Video address" : "Image address"} />
                        <input ref={file} type="file" hidden accept={a.kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/gif"} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
                        <button type="button" className="th-btn" disabled={!uploads || uploading} onClick={() => file.current?.click()}><Upload size={15} /> {uploading ? "Uploading…" : "Upload"}</button>
                      </span>
                      <span className="tya-st-hint">
                        {a.media.url && a.media.width > 0 ? <>Real size <b>{a.media.width} × {a.media.height} px</b>{uploads ? " · images ≤ 5 MB, videos ≤ 40 MB" : ""}</> : a.media.url && measuring ? "Measuring the file…" : uploads ? "Images ≤ 5 MB (JPG, PNG, WebP, GIF), videos ≤ 40 MB (MP4, WebM)." : "Addresses containing “/ads/” are often blocked by ad blockers."}
                      </span>
                    </div>
                  </div>
                  <div className="tya-st-grid">
                    <Field label="Describe the image (for screen readers)"><input value={a.media.alt} maxLength={160} onChange={(e) => sub("media", { alt: e.target.value })} placeholder="e.g. Student typing on a laptop" /></Field>
                    {a.kind === "video" && <Field label="Poster image (before the video plays)"><input value={a.media.posterUrl} onChange={(e) => sub("media", { posterUrl: e.target.value })} placeholder="https://…" /></Field>}
                  </div>
                  {a.kind === "video" && (
                    <div className="tya-st-switches">
                      <Switch label="Autoplay" on={a.video.autoplay} onChange={(v) => sub("video", { autoplay: v })} hint="Browsers only autoplay muted videos" />
                      <Switch label="Muted" on={a.video.muted} onChange={(v) => sub("video", { muted: v })} />
                      <Switch label="Loop" on={a.video.loop} onChange={(v) => sub("video", { loop: v })} />
                      <Switch label="Player controls" on={a.video.controls} onChange={(v) => sub("video", { controls: v })} hint="Then only the button opens the link" />
                    </div>
                  )}
                </Card>
              )}
              <Card title="Words">
                <div className="tya-st-grid">
                  <Field label={<>Headline <Count v={a.title} max={140} /></>} wide><input className="tya-st-big" value={a.title} maxLength={140} onChange={(e) => set("title", e.target.value)} placeholder="The main line people read first" /></Field>
                  <Field label={<>Text <Count v={a.body} max={500} /></>} wide><textarea rows={3} value={a.body} maxLength={500} onChange={(e) => set("body", e.target.value)} placeholder="One or two short sentences" /></Field>
                  <Field label="Button text" hint="Empty = no button (then make the whole ad clickable)."><input value={a.cta} maxLength={40} onChange={(e) => set("cta", e.target.value)} placeholder="Learn more" /></Field>
                  <Field label="Brand (small line above the headline)"><input value={a.brand} maxLength={40} onChange={(e) => set("brand", e.target.value)} placeholder="Optional" /></Field>
                  <Field label="Label above the ad" hint={`Empty = the site default (“${label}”).`}><input value={a.label} maxLength={30} onChange={(e) => set("label", e.target.value)} placeholder={label} /></Field>
                  <Field label="Internal note (admins only)"><input value={a.notes} maxLength={300} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. Partner deal until March" /></Field>
                </div>
              </Card>
            </>
          )}

          {step === "link" && (
            <>
              <StepHead title="Where a click goes" />
              <Card>
              <Field label="Link address" hint="Any https:// address, or a page on this site like /exams. Empty = the ad isn't clickable." wide>
                <span className="tya-st-inline">
                  <input className="tya-st-big" value={a.link.url} onChange={(e) => sub("link", { url: e.target.value })} placeholder="https://example.com/offer" />
                  {a.link.url && <a className="th-btn" href={a.link.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Test link</a>}
                </span>
              </Field>
              <Group label="What can be clicked" wide>
                <Tiles value={a.link.clickArea} onChange={(v) => sub("link", { clickArea: v })} options={[
                  { v: "whole", title: "The whole ad", text: "A click anywhere — image, text or button — opens the link", icon: <MousePointerClick size={20} /> },
                  { v: "button", title: "Only the button", text: "The image and text are not clickable; only the button is", icon: <span className="tya-st-btnicon">Btn</span> },
                ]} />
              </Group>
              {a.link.clickArea === "button" && a.link.url && !a.cta && <p className="tya-st-warn"><AlertTriangle size={14} /> There’s no button text — a “Learn more” button will be shown. Set the button text in Content.</p>}
              {a.kind === "video" && a.video.controls && a.link.clickArea === "whole" && <p className="tya-st-note"><Info size={14} /> With video player controls on, only the button opens the link (pressing play must not leave the page).</p>}
              <div className="tya-st-switches">
                <Switch label="Open in a new tab" on={a.link.newTab} onChange={(v) => sub("link", { newTab: v })} hint="Visitors keep their typing practice open" />
                <Switch label="Add UTM tags" on={a.link.utm} onChange={(v) => sub("link", { utm: v })} hint="So the advertiser's analytics see visits from this site" />
              </div>
              {finalLink && (
                <Group label="The exact link visitors open" hint="utm_campaign = the placement the click came from (example shown for the first chosen placement)." wide>
                  <code className="tya-st-code">{finalLink}</code>
                </Group>
              )}
              <p className="tya-st-note"><Info size={14} /> Ad links are always marked <code>rel=&quot;sponsored&quot;</code> (required by Google for paid links).</p>
              </Card>
            </>
          )}

          {step === "design" && (
            <>
              <StepHead title="How it looks" lead="Colours, layout and the size of the picture. The preview on the right follows every change." />
              <Card title="Quick themes" sub="Sets all colours at once — fine-tune them below.">
                <div className="tya-st-themes">
                  {THEMES.map((t) => (
                    <button type="button" key={t.name} onClick={() => sub("design", t.design)} style={{ background: `linear-gradient(135deg, ${t.design.cardBg}, ${t.design.cardBg2})`, color: t.design.titleColor, borderColor: t.design.borderColor }}>
                      {t.name}<span style={{ background: t.design.ctaBg }} />
                    </button>
                  ))}
                </div>
              </Card>
              <Card title="Layout">
                <div className="tya-st-layouts">
                  {([["beside", "Beside"], ["stacked", "Above"], ["overlay", "Over the media"], ["text-only", "Text only"]] as const).map(([v, l]) => (
                    <button type="button" key={v} aria-pressed={d.layout === v} onClick={() => sub("design", { layout: v })} disabled={a.kind === "text" && v !== "text-only"}>
                      <span className={`tya-st-lay tya-st-lay-${v}`}><i /><b /></span>{l}
                    </button>
                  ))}
                </div>
                <div className="tya-st-grid">
                  <Group label={d.layout === "overlay" ? "Text position on the media" : d.layout === "beside" ? "Text side & height" : d.layout === "stacked" ? "Text above or below" : "Text position"}>
                    <div className="tya-st-pos">
                      {TEXT_POSITIONS.map((p) => <button type="button" key={p} aria-pressed={d.textPosition === p} title={p} aria-label={p} onClick={() => sub("design", { textPosition: p })}><span /></button>)}
                    </div>
                  </Group>
                  <div className="tya-st-stack">
                    <Group label="Alignment"><Seg value={d.textAlign} onChange={(v) => sub("design", { textAlign: v })} options={[{ v: "left", label: "Left" }, { v: "center", label: "Centre" }, { v: "right", label: "Right" }]} /></Group>
                    <Group label="Font"><Seg value={d.font} onChange={(v) => sub("design", { font: v })} options={[{ v: "display", label: "Bold" }, { v: "ui", label: "Plain" }, { v: "serif", label: "Serif" }, { v: "mono", label: "Mono" }]} /></Group>
                    <Group label="Button shape"><Seg value={d.ctaShape} onChange={(v) => sub("design", { ctaShape: v })} options={[{ v: "pill", label: "Pill" }, { v: "rounded", label: "Rounded" }, { v: "square", label: "Square" }]} /></Group>
                  </div>
                </div>
              </Card>

              {a.kind !== "text" && (
                <Card
                  title={<><Maximize2 size={15} /> Image / video size</>}
                  sub="How big the picture is shown. It always shrinks to fit smaller screens, keeping its shape."
                  aside={a.media.width > 0 ? <span className="tya-st-realsize">Real size {a.media.width} × {a.media.height} px</span> : a.media.url ? <span className="tya-st-realsize is-wait">{measuring ? "Measuring…" : "Real size unknown"}</span> : null}
                >
                  <Seg full value={size.mode} onChange={(v) => setSize({ mode: v })} options={[
                    { v: "auto", label: "Automatic", icon: <Maximize2 size={14} />, title: "Fills its part of the ad" },
                    { v: "fixed", label: "Width × height (px)", icon: <Ruler size={14} /> },
                    { v: "percent", label: "% of real size", icon: <Percent size={14} /> },
                  ]} />
                  {size.mode === "auto" && <p className="tya-st-note"><Info size={14} /> The picture fills its part of the ad and follows the shape below. Choose an exact size or a percentage to control it.</p>}

                  {size.mode === "fixed" && (
                    <>
                      <div className="tya-st-dims">
                        <Field label="Width"><NumBox value={size.width} min={0} max={4000} unit="px" label="Width in px" width={140} onChange={(n) => {
                          const h = size.lockRatio && a.media.width > 0 && n > 0 ? Math.round((n * a.media.height) / a.media.width) : size.height;
                          setSize({ width: n, height: size.lockRatio && a.media.width > 0 ? h : size.height });
                        }} /></Field>
                        <button type="button" className={`tya-st-lock${size.lockRatio ? " is-on" : ""}`} aria-pressed={size.lockRatio} title={size.lockRatio ? "Keeping the real shape — click to set both sides freely" : "Sides are free — click to keep the real shape"} onClick={() => setSize({ lockRatio: !size.lockRatio })}>
                          {size.lockRatio ? <Lock size={15} /> : <Unlock size={15} />}
                        </button>
                        <Field label="Height"><NumBox value={size.height} min={0} max={4000} unit="px" label="Height in px" width={140} onChange={(n) => {
                          const w = size.lockRatio && a.media.height > 0 && n > 0 ? Math.round((n * a.media.width) / a.media.height) : size.width;
                          setSize({ height: n, width: size.lockRatio && a.media.height > 0 ? w : size.width });
                        }} /></Field>
                      </div>
                      <span className="tya-st-hint">0 = automatic for that side. {size.lockRatio ? "The lock keeps the file's real shape." : "Unlocked: with both sides set, “Fit” below decides whether it is cropped or shown whole."}</span>
                      <Group label="Common sizes">
                        <div className="tya-st-presets">
                          {SIZE_PRESETS.map(([w, h, n]) => (
                            <button type="button" key={`${w}x${h}`} aria-pressed={size.width === w && size.height === h} onClick={() => setSize({ width: w, height: h, lockRatio: false })} title={n}>
                              <span className="tya-st-preset-box" style={{ aspectRatio: `${w} / ${h}` }} />
                              {w}×{h}
                            </button>
                          ))}
                          {a.media.width > 0 && <button type="button" onClick={() => setSize({ width: a.media.width, height: a.media.height, lockRatio: true })}>Real size</button>}
                        </div>
                      </Group>
                    </>
                  )}

                  {size.mode === "percent" && (
                    <>
                      <div className="tya-st-grid">
                        <Range label={size.lockRatio ? "Size (width and height)" : "Width"} unit="%" value={size.widthPct} min={1} max={400} onChange={(n) => setSize({ widthPct: n })} />
                        {!size.lockRatio && <Range label="Height" unit="%" value={size.heightPct} min={1} max={400} onChange={(n) => setSize({ heightPct: n })} />}
                      </div>
                      <div className="tya-st-chips">
                        {[25, 50, 75, 100, 150, 200].map((n) => <button type="button" key={n} aria-pressed={size.widthPct === n && (size.lockRatio || size.heightPct === n)} onClick={() => setSize({ widthPct: n, heightPct: n })}>{n}%</button>)}
                        <Switch label="Keep the real shape" on={size.lockRatio} onChange={(v) => setSize({ lockRatio: v, heightPct: v ? size.widthPct : size.heightPct })} />
                      </div>
                      {!a.media.width && <p className="tya-st-warn"><AlertTriangle size={14} /> {measuring ? "Measuring the file…" : "The file's real size isn't known yet — it is measured as soon as the image or video loads (check the address in Content)."}</p>}
                    </>
                  )}

                  {size.mode !== "auto" && (
                    <div className="tya-st-sizeout">
                      <span>Shown at <b>{shownSize ? `${shownSize.w ?? "auto"} × ${shownSize.h ?? "auto"} px` : "—"}</b>{a.media.width > 0 && shownSize?.w ? <> · {Math.round((shownSize.w / a.media.width) * 100)}% of the real width</> : null}</span>
                      <Seg value={size.align} onChange={(v) => setSize({ align: v })} options={[
                        { v: "left", label: "", icon: <AlignLeft size={14} />, title: "Left" },
                        { v: "center", label: "", icon: <AlignCenter size={14} />, title: "Centre" },
                        { v: "right", label: "", icon: <AlignRight size={14} />, title: "Right" },
                      ]} />
                    </div>
                  )}
                  {size.mode !== "auto" && <p className="tya-st-note"><Info size={14} /> Never wider than the space it has on a visitor&apos;s screen. The sticky-bar and compact thumbnails keep their small size.</p>}

                  <div className="tya-st-grid">
                    <Group label="Shape"><Seg value={d.mediaRatio} onChange={(v) => sub("design", { mediaRatio: v })} options={MEDIA_RATIOS.map((r) => ({ v: r, label: r === "auto" ? "Original" : r.replace("/", ":") }))} /></Group>
                    <div className="tya-st-stack">
                      <Group label="Fit"><Seg value={d.mediaFit} onChange={(v) => sub("design", { mediaFit: v })} options={[{ v: "cover", label: "Fill (crop)" }, { v: "contain", label: "Whole image" }]} /></Group>
                      <Group label="Keep in view"><Seg value={d.mediaFocus} onChange={(v) => sub("design", { mediaFocus: v })} options={[{ v: "top", label: "Top" }, { v: "center", label: "Centre" }, { v: "bottom", label: "Bottom" }]} /></Group>
                    </div>
                  </div>
                </Card>
              )}

              <Card title="Text">
                <div className="tya-st-grid">
                  <Color label="Headline colour" value={d.titleColor} onChange={(v) => sub("design", { titleColor: v })} />
                  <Color label="Text colour" value={d.bodyColor} onChange={(v) => sub("design", { bodyColor: v })} />
                  <Range label="Headline size" unit="px" value={d.titleSize} min={10} max={56} onChange={(n) => sub("design", { titleSize: n })} />
                  <Range label="Text size" unit="px" value={d.bodySize} min={10} max={28} onChange={(n) => sub("design", { bodySize: n })} />
                  <Range label="Headline weight" value={d.titleWeight} min={300} max={900} step={50} onChange={(n) => sub("design", { titleWeight: n })} />
                </div>
              </Card>
              <Card title="Box behind the text">
                <div className="tya-st-grid">
                  <Color label="Colour" value={d.textBg} onChange={(v) => sub("design", { textBg: v })} />
                  <Range label="Opacity" unit="%" value={d.textBgOpacity} min={0} max={100} onChange={(n) => sub("design", { textBgOpacity: n })} hint="0 = no box behind the text" />
                  <Range label="Padding" unit="px" value={d.textPadding} min={0} max={48} onChange={(n) => sub("design", { textPadding: n })} />
                </div>
              </Card>
              <Card title="Card & button">
                <div className="tya-st-grid">
                  <Color label="Background" value={d.cardBg} onChange={(v) => sub("design", { cardBg: v })} />
                  <Color label="Gradient to" value={d.cardBg2} onChange={(v) => sub("design", { cardBg2: v })} allowEmpty />
                  <Color label="Border" value={d.borderColor} onChange={(v) => sub("design", { borderColor: v })} allowEmpty />
                  <Range label="Corner radius" unit="px" value={d.radius} min={0} max={40} onChange={(n) => sub("design", { radius: n })} />
                  <Color label="Button colour" value={d.ctaBg} onChange={(v) => sub("design", { ctaBg: v })} />
                  <Color label="Button text" value={d.ctaColor} onChange={(v) => sub("design", { ctaColor: v })} />
                </div>
              </Card>
            </>
          )}

          {step === "timing" && (
            <>
              <StepHead title="Timing & skip — full-screen ads" />
              <Card>
              <p className="tya-st-lead">Full-screen ads appear before an exam, a game, a drill, the daily challenge or when a page opens. Here you decide how long they last and whether visitors can skip. Inline cards and banners have no timer.</p>
              <Tiles value={a.timing.mode} onChange={(v) => sub("timing", { mode: v })} options={[
                { v: "custom", title: "This ad's own timing", text: "Same length and skip rule everywhere this ad shows", icon: <Timer size={20} /> },
                { v: "placement", title: "Each placement's timing", text: "Use what's set per placement (Advertising → Placements)", icon: <MapPin size={20} /> },
              ]} />
              {ownTiming ? (
                <>
                  <Group label="How long the ad shows" wide>
                    <div className="tya-st-chips">
                      {DURATION_PRESETS.map((n) => <button type="button" key={n} aria-pressed={a.timing.seconds === n} onClick={() => sub("timing", { seconds: n, skipAfter: Math.min(a.timing.skipAfter, n) })}>{n} s</button>)}
                      <label className="tya-st-custom">Custom <input type="number" min={1} max={120} value={a.timing.seconds} onChange={(e) => { const n = Math.max(1, Math.min(120, Number(e.target.value) || 1)); sub("timing", { seconds: n, skipAfter: Math.min(a.timing.skipAfter, n) }); }} /> s</label>
                    </div>
                  </Group>
                  <Group label="Can visitors skip it?" wide>
                    <Tiles value={a.timing.skippable ? "yes" : "no"} onChange={(v) => sub("timing", { skippable: v === "yes" })} options={[
                      { v: "yes", title: "Skippable", text: "A Skip button unlocks after the time below", icon: <span className="tya-st-btnicon">Skip</span> },
                      { v: "no", title: "Not skippable", text: `Visitors must watch all ${a.timing.seconds} seconds`, icon: <span className="tya-st-btnicon">{a.timing.seconds}s</span> },
                    ]} />
                  </Group>
                  {a.timing.skippable && <Range label="Skip button unlocks after" unit=" s" value={Math.min(a.timing.skipAfter, a.timing.seconds)} min={0} max={a.timing.seconds} onChange={(n) => sub("timing", { skipAfter: n })} hint="0 = can skip at once" />}
                  <Timeline seconds={a.timing.seconds} skipAfter={a.timing.skippable ? Math.min(a.timing.skipAfter, a.timing.seconds) : null} mustWatch={a.kind === "video" && a.video.mustFinish} />
                  <div className="tya-st-switches">
                    <Switch label="Show the countdown ring" on={a.timing.showCountdown} onChange={(v) => sub("timing", { showCountdown: v })} />
                    {a.kind === "video" && <Switch label="Must watch the whole video" on={a.video.mustFinish} onChange={(v) => sub("video", { mustFinish: v })} hint="Continue waits until the video ends, even if longer" />}
                  </div>
                </>
              ) : (
                <Group label="Timing in the full-screen placements this ad uses" wide>
                  {fullScreen.length === 0 ? <p className="tya-st-note"><Info size={14} /> This ad isn’t in any full-screen placement yet (see “Where it shows”).</p> : (
                    <ul className="tya-st-plist">
                      {fullScreen.map((p) => {
                        const c = placements.find((x) => x.id === p.id)?.config;
                        return <li key={p.id}><span><strong>{p.label}</strong><small>{p.page}</small></span><span className="tya-st-pill">{c ? timingText(c.seconds, c.skippable, c.skipAfter) : "…"}</span>{c && !c.enabled && <span className="tya-st-pill is-off">placement off</span>}</li>;
                      })}
                    </ul>
                  )}
                  <span className="tya-st-hint">Change these in Advertising → Placements (each full-screen placement has length, skippable and skip-after right on its row).</span>
                </Group>
              )}
              </Card>
            </>
          )}

          {step === "where" && (
            <>
              <StepHead title="Where it shows" />
              <Card>
              <label className="tya-st-all"><input type="checkbox" checked={a.targeting.placements.includes("*")} onChange={(e) => sub("targeting", { placements: e.target.checked ? ["*"] : [] })} /> <span><strong>Every placement</strong><small>All current places on the site, and new ones added later</small></span></label>
              {!a.targeting.placements.includes("*") && (
                <div className="tya-st-places">
                  {[...new Set(AD_PLACEMENTS.map((p) => p.page))].map((g) => {
                    const ids = AD_PLACEMENTS.filter((p) => p.page === g).map((p) => p.id);
                    const all = ids.every((id) => a.targeting.placements.includes(id));
                    return (
                      <fieldset key={g}>
                        <legend>{g}<button type="button" onClick={() => sub("targeting", { placements: all ? a.targeting.placements.filter((x) => !ids.includes(x)) : [...new Set([...a.targeting.placements, ...ids])] })}>{all ? "None" : "All"}</button></legend>
                        {AD_PLACEMENTS.filter((p) => p.page === g).map((p) => {
                          const on = a.targeting.placements.includes(p.id);
                          const cfg = placements.find((x) => x.id === p.id)?.config;
                          return (
                            <label key={p.id} className={`tya-st-place${on ? " is-on" : ""}`}>
                              <input type="checkbox" checked={on} onChange={() => sub("targeting", { placements: on ? a.targeting.placements.filter((x) => x !== p.id) : [...a.targeting.placements, p.id] })} />
                              <span><strong>{p.label}</strong><small>{p.position}</small></span>
                              <span className="tya-st-pill">{PLACEMENT_TYPE_LABEL[p.type]}</span>
                              {cfg && !cfg.enabled && <span className="tya-st-pill is-off" title="Switch it on in Advertising → Placements">off</span>}
                            </label>
                          );
                        })}
                      </fieldset>
                    );
                  })}
                </div>
              )}
              {offPlacements.length > 0 && <p className="tya-st-warn"><AlertTriangle size={14} /> {offPlacements.length} chosen placement{offPlacements.length === 1 ? " is" : "s are"} switched off ({offPlacements.map((p) => p.label).join(", ")}) — the ad won’t show there until it’s switched on in Placements.</p>}
              </Card>
              <Card title="Pages, devices & visitors">
              <div className="tya-st-grid">
                <Field label="Only on these pages" hint="One per line. Empty = all pages. /exams = that page · /exams/* = one level below · /exams/** = everything below."><textarea rows={3} value={a.targeting.pagesInclude.join("\n")} onChange={(e) => sub("targeting", { pagesInclude: lines(e.target.value) })} placeholder={"/exams/**\n/games"} /></Field>
                <Field label="Never on these pages" hint="One per line."><textarea rows={3} value={a.targeting.pagesExclude.join("\n")} onChange={(e) => sub("targeting", { pagesExclude: lines(e.target.value) })} placeholder="/user/**" /></Field>
                <Group label="Devices" hint="None selected = all devices.">
                  <div className="tya-st-seg">
                    {DEVICES.map((dv) => {
                      const I = dv === "desktop" ? Monitor : dv === "tablet" ? Tablet : Smartphone;
                      const on = a.targeting.devices.includes(dv);
                      return <button type="button" key={dv} aria-pressed={on} onClick={() => sub("targeting", { devices: on ? a.targeting.devices.filter((x) => x !== dv) : [...a.targeting.devices, dv] })}><I size={14} /> {dv}</button>;
                    })}
                  </div>
                </Group>
                <Group label="Who sees it" hint="Pro and Ad-free members never see ads.">
                  <Seg value={a.targeting.audience} onChange={(v) => sub("targeting", { audience: v })} options={[{ v: "everyone", label: "Everyone" }, { v: "guests", label: "Guests only" }, { v: "members", label: "Members only" }]} />
                </Group>
              </div>
              </Card>
            </>
          )}

          {step === "when" && (
            <>
              <StepHead title="When & how often" />
              <Card>
              <div className="tya-st-grid">
                <Field label="Starts" hint="Empty = now."><input type="datetime-local" value={toLocalInput(a.schedule.startAt)} onChange={(e) => sub("schedule", { startAt: e.target.value ? new Date(e.target.value).toISOString() : null })} /></Field>
                <Field label="Ends" hint="Empty = never."><input type="datetime-local" value={toLocalInput(a.schedule.endAt)} onChange={(e) => sub("schedule", { endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} /></Field>
                <Group label="Days" hint="Visitor's local time. None = every day." wide>
                  <div className="tya-st-chips">
                    {DAY_NAMES.map((n, i) => {
                      const on = a.schedule.days.includes(i);
                      return <button type="button" key={n} aria-pressed={on} onClick={() => sub("schedule", { days: on ? a.schedule.days.filter((x) => x !== i) : [...a.schedule.days, i].sort() })}>{n}</button>;
                    })}
                  </div>
                </Group>
                <Range label="From hour" value={a.schedule.hourFrom} min={0} max={23} unit=":00" onChange={(n) => sub("schedule", { hourFrom: n })} />
                <Range label="Until hour" value={a.schedule.hourTo} min={1} max={24} unit=":00" onChange={(n) => sub("schedule", { hourTo: n })} hint="A window like 22:00 → 06:00 works overnight." />
              </div>
              </Card>
              <Card title="Which ad wins">
              <div className="tya-st-grid">
                <Range label="Priority" value={a.priority} min={0} max={10} onChange={(n) => set("priority", n)} hint="Higher priority ads are shown first; lower ones fill in when they're capped." />
                <Range label="Weight" value={a.weight} min={1} max={100} onChange={(n) => set("weight", n)} hint="Share among ads with the same priority (20 shows twice as often as 10)." />
              </div>
              </Card>
              <Card title="Limits">
              <div className="tya-st-grid">
                <Range label="Max per visitor per day" value={a.caps.perVisitorPerDay} min={0} max={50} onChange={(n) => sub("caps", { perVisitorPerDay: n })} hint="0 = no limit" />
                <Range label="Minutes between showings (same visitor)" value={a.caps.minGapMinutes} min={0} max={1440} step={5} onChange={(n) => sub("caps", { minGapMinutes: n })} hint="0 = no gap" />
                <Field label="Stop after this many views" hint="0 = never (counts every visitor)."><input type="number" min={0} value={a.caps.maxImpressions} onChange={(e) => sub("caps", { maxImpressions: Math.max(0, Number(e.target.value) || 0) })} /></Field>
                <Field label="Stop after this many clicks" hint="0 = never."><input type="number" min={0} value={a.caps.maxClicks} onChange={(e) => sub("caps", { maxClicks: Math.max(0, Number(e.target.value) || 0) })} /></Field>
              </div>
              </Card>
            </>
          )}

          <div className="tya-st-nav">
            <button className="th-btn" disabled={idx === 0} onClick={() => setStep(STEPS[idx - 1].id)}>← {STEPS[idx - 1]?.label || "Back"}</button>
            <span className="tya-st-dots" aria-hidden="true">{STEPS.map((s) => <i key={s.id} className={s.id === step ? "is-on" : undefined} />)}</span>
            {idx < STEPS.length - 1 ? <button className="th-btn th-btn-primary" onClick={() => setStep(STEPS[idx + 1].id)}>{STEPS[idx + 1].label} →</button> : <button className="th-btn th-btn-primary" disabled={saving || !parsed.success} onClick={save}><Save size={15} /> Save ad</button>}
          </div>
        </section>

        {/* preview */}
        <aside className="tya-st-preview" aria-label="Live preview">
          <AdPreview
            ad={previewAd}
            placementIds={a.targeting.placements}
            configs={placements.map((p) => ({ id: p.id, config: p.config }))}
            timing={fullTiming}
            source={source}
            onMediaError={() => setMediaFailed(a.media.url)}
            onMediaSize={(w, h) => { if (a.media.width !== w || a.media.height !== h) storeRealSize(w, h); }}
            frameRef={frame}
          />

          {hidden && <p className="tya-st-warn"><AlertTriangle size={14} /> Your browser is hiding this preview (an ad blocker or browser shield). Allow this admin site in it — the ad itself saves normally.</p>}
          {a.kind !== "text" && a.media.url && mediaFailed === a.media.url && <p className="tya-st-warn"><AlertTriangle size={14} /> The {a.kind} didn&apos;t load — check the address. Addresses containing “/ads/” are often blocked by ad blockers; uploading the file avoids that.</p>}
          {a.kind !== "text" && !a.media.url && <p className="tya-st-note"><Info size={14} /> Add an {a.kind} in Content to see it here.</p>}

          <div className="tya-st-behave">
            <strong>How it will behave</strong>
            <ul>
              <li><MousePointerClick size={14} /> {a.link.url ? <>{a.link.clickArea === "button" ? "Only the button" : "A click anywhere on the ad"} opens <b>{a.link.url.replace(/^https?:\/\//, "")}</b>{a.link.newTab ? " in a new tab" : ""}.</> : "Not clickable (no link)."}</li>
              <li><Timer size={14} /> {ownTiming ? <>Full-screen: <b>{a.timing.seconds} s</b>, {a.timing.skippable ? <>skip unlocks after <b>{Math.min(a.timing.skipAfter, a.timing.seconds)} s</b></> : <b>can&apos;t be skipped</b>}{a.kind === "video" && a.video.mustFinish ? ", must watch the whole video" : ""}.</> : "Full-screen timing comes from each placement."}</li>
              <li><MapPin size={14} /> {a.targeting.placements.includes("*") ? "Every placement." : chosen.length ? <>{chosen.length} placement{chosen.length === 1 ? "" : "s"}: {chosen.slice(0, 4).map((p) => p.label).join(", ")}{chosen.length > 4 ? ` +${chosen.length - 4} more` : ""}.</> : <b className="tya-st-bad">No placement chosen — it won’t show anywhere.</b>}</li>
              <li><CalendarClock size={14} /> {summary.when}. Status: <b>{a.status}</b>{a.status !== "active" ? " (not showing)" : ""}.</li>
              <li><Info size={14} /> Never shown while a visitor is typing, or to Pro / Ad-free members. The same ad shows at most once per page.</li>
            </ul>
          </div>
        </aside>
      </div>
      </div>
    </div>
  );
}

/** Visual bar: 0 → end, where the skip button unlocks. */
function Timeline({ seconds, skipAfter, mustWatch }: { seconds: number; skipAfter: number | null; mustWatch: boolean }) {
  return (
    <div className="tya-st-timeline" aria-label="Timeline">
      <div className="tya-st-tl-bar">
        {skipAfter !== null && <span className="tya-st-tl-wait" style={{ width: `${(skipAfter / seconds) * 100}%` }} />}
        {skipAfter === null && <span className="tya-st-tl-wait" style={{ width: "100%" }} />}
        {skipAfter !== null && skipAfter < seconds && <span className="tya-st-tl-mark" style={{ left: `${(skipAfter / seconds) * 100}%` }}>Skip unlocks · {skipAfter}s</span>}
      </div>
      <div className="tya-st-tl-axis"><span>0 s — ad opens</span><span>{seconds} s — {mustWatch ? "continues when the video ends" : "continues"}</span></div>
    </div>
  );
}

