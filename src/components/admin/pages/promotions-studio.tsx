"use client";

/**
 * Full-screen ad editor ("studio", v2.10.1) used by Admin → Advertising. Six steps on the left (each shows a short
 * summary of its settings), one roomy form in the middle, and a large live preview on the right that follows every
 * change — including a playable full-screen countdown (skip unlock, unskippable, must-watch video) and a plain
 * "how it will behave" summary. Rendered with neutral class names (tya-st-*, preview tya-cv-*) so ad blockers can't
 * hide it.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  X, Save, Image as ImageIcon, Film, Type, Upload, Link2, Palette, Timer, MapPin, CalendarClock, MousePointerClick,
  Monitor, Tablet, Smartphone, Sun, Moon, Play, RotateCcw, ExternalLink, AlertTriangle, Check, LayoutTemplate, Info,
} from "lucide-react";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL } from "@/data/adPlacements";
import {
  adCampaignSchema, TEXT_POSITIONS, MEDIA_RATIOS, DEVICES, DURATION_PRESETS,
  type AdCampaignInput, type PlacementConfig,
} from "@/lib/shared/ads/schema";
import { adLink } from "@/lib/shared/ads/select";
import { AdCreative, type CreativeVariant } from "@/components/ads/AdCreative";
import { useLoad } from "../ui";

export type Draft = Omit<AdCampaignInput, "schedule"> & { _id?: string; schedule: Omit<AdCampaignInput["schedule"], "startAt" | "endAt"> & { startAt: string | null; endAt: string | null } };

const STEPS = [
  { id: "content", label: "Content", icon: LayoutTemplate },
  { id: "link", label: "Link & clicks", icon: Link2 },
  { id: "design", label: "Design", icon: Palette },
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

const lines = (v: string) => v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ── small controls ────────────────────────────────────────────────────────────────────────────────────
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
function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: ReactNode; icon?: ReactNode }[] }) {
  return (
    <div className="tya-st-seg">
      {options.map((o) => (
        <button type="button" key={o.v} aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.icon}{o.label}</button>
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
          <strong>{o.title}</strong>
          <small>{o.text}</small>
          {value === o.v && <Check size={15} className="tya-st-tile-check" />}
        </button>
      ))}
    </div>
  );
}
function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="tya-st-switchrow">
      <button type="button" className={`tya-switch${on ? " is-on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><span aria-hidden="true" />{on ? "On" : "Off"}</button>
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    </div>
  );
}
function Range({ label, value, min, max, step = 1, unit = "", onChange, hint }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void; hint?: string }) {
  return (
    <Field label={<>{label} <span className="tya-st-val">{value}{unit}</span></>} hint={hint}>
      <span className="tya-st-range">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <input type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} aria-label={label} />
      </span>
    </Field>
  );
}
function Color({ label, value, onChange, allowEmpty }: { label: string; value: string; onChange: (v: string) => void; allowEmpty?: boolean }) {
  return (
    <Field label={label}>
      <span className="tya-st-color">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input value={value} maxLength={7} onChange={(e) => onChange(e.target.value)} placeholder={allowEmpty ? "none" : "#rrggbb"} />
        {allowEmpty && value && <button type="button" className="tya-st-mini" onClick={() => onChange("")}>none</button>}
      </span>
    </Field>
  );
}
function Count({ v, max }: { v: string; max: number }) {
  return <span className={`tya-st-count${v.length > max * 0.9 ? " is-near" : ""}`}>{v.length}/{max}</span>;
}

// ── the studio ────────────────────────────────────────────────────────────────────────────────────────
interface PlacementInfo { id: string; type: string; label: string; page: string; config: PlacementConfig }

export function AdStudio({ draft, uploads, source, label, onClose, onSaved }: { draft: Draft; uploads: boolean; source: string; label: string; onClose: () => void; onSaved: () => void }) {
  const [a, setA] = useState<Draft>(() => JSON.parse(JSON.stringify(draft)));
  const [step, setStep] = useState<StepId>("content");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
  const [variant, setVariant] = useState<CreativeVariant>(() => {
    const p = draft.targeting.placements;
    return p.length && p.every((id) => AD_PLACEMENTS.find((x) => x.id === id)?.type === "interstitial") ? "full" : "card";
  });
  const [stage, setStage] = useState<"light" | "dark">("light");
  const [width, setWidth] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [mediaFailed, setMediaFailed] = useState("");
  const [hidden, setHidden] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pl = useLoad<{ placements: PlacementInfo[] }>("/api/admin/campaigns/placements");
  const placements = pl.data?.placements || [];

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((x) => ({ ...x, [k]: v }));
  const sub = <K extends "media" | "video" | "link" | "design" | "timing" | "targeting" | "schedule" | "caps">(k: K, patch: Partial<Draft[K]>) => setA((x) => ({ ...x, [k]: { ...x[k], ...patch } }));
  const d = a.design;
  const parsed = useMemo(() => adCampaignSchema.safeParse(a), [a]);
  const problem = parsed.success ? "" : `${parsed.error.issues[0]?.path.join(" › ")}: ${parsed.error.issues[0]?.message}`;
  const dirty = JSON.stringify(a) !== JSON.stringify(draft);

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
    }, 400);
    return () => window.clearTimeout(t);
  });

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
    if (r.ok) { setA((x) => ({ ...x, kind: r.data.kind, media: { ...x.media, url: r.data.url } })); toast("Uploaded"); }
    else toast(r.data.message || "Upload failed", "error");
  }

  // ── summaries for the step list and the behaviour card ──
  const chosen = a.targeting.placements.includes("*") ? AD_PLACEMENTS : AD_PLACEMENTS.filter((p) => a.targeting.placements.includes(p.id));
  const fullScreen = chosen.filter((p) => p.type === "interstitial");
  const ownTiming = a.timing.mode === "custom";
  const timingText = (secs: number, skippable: boolean, after: number) => (skippable ? `${secs}s · skip after ${Math.min(after, secs)}s` : `${secs}s · can't skip`);
  const linkText = !a.link.url ? "Not clickable" : `${a.link.clickArea === "button" ? "Button" : "Whole ad"} → ${a.link.url.replace(/^https?:\/\//, "").slice(0, 28)}`;
  const whenText = a.schedule.startAt || a.schedule.endAt || a.schedule.days.length || a.schedule.hourFrom > 0 || a.schedule.hourTo < 24 ? "Scheduled" : "Always";
  const limitsText = [a.caps.perVisitorPerDay ? `${a.caps.perVisitorPerDay}/day per visitor` : "", a.caps.maxImpressions ? `stop at ${a.caps.maxImpressions} views` : ""].filter(Boolean).join(" · ");
  const summary: Record<StepId, string> = {
    content: `${a.kind === "text" ? "Text only" : a.kind === "video" ? "Video" : "Image"}${a.title ? ` · “${a.title.slice(0, 22)}${a.title.length > 22 ? "…" : ""}”` : ""}`,
    link: linkText,
    design: `${{ beside: "Media beside text", stacked: "Media above text", overlay: "Text over media", "text-only": "Text only" }[d.layout]}`,
    timing: ownTiming ? timingText(a.timing.seconds, a.timing.skippable, a.timing.skipAfter) : "Each placement's timing",
    where: a.targeting.placements.includes("*") ? "Every placement" : chosen.length ? `${chosen.length} placement${chosen.length === 1 ? "" : "s"}` : "No placement yet!",
    when: `${whenText}${limitsText ? ` · ${limitsText}` : " · no limits"}`,
  };
  const stepWarn: Partial<Record<StepId, boolean>> = { where: !chosen.length, link: a.link.clickArea === "button" && !!a.link.url && !a.cta, content: a.kind !== "text" && !a.media.url };
  const offPlacements = chosen.filter((p) => placements.find((x) => x.id === p.id)?.config.enabled === false);
  const idx = STEPS.findIndex((s) => s.id === step);

  const previewAd = { ...a, _id: a._id, label: a.label || label };
  const finalLink = a.link.url ? adLink({ _id: a._id || "new", name: a.name, link: a.link }, chosen[0]?.id || "home.results", source) : "";

  return (
    <div className="tya-st" role="dialog" aria-modal="true" aria-label={a._id ? "Edit ad" : "New ad"}>
      {/* top bar */}
      <header className="tya-st-top">
        <button className="th-icon-btn" aria-label="Close" onClick={close}><X size={20} /></button>
        <div className="tya-st-title">
          <small>{a._id ? "Edit ad" : "New ad"} · only admins see the name</small>
          <input value={a.name} maxLength={80} onChange={(e) => set("name", e.target.value)} aria-label="Ad name" placeholder="Name this ad" />
        </div>
        <Seg value={a.status} onChange={(v) => set("status", v)} options={[{ v: "active", label: "Active" }, { v: "paused", label: "Paused" }, { v: "draft", label: "Draft" }]} />
        <div className="tya-st-top-right">
          {problem ? <span className="tya-st-problem" title={problem}><AlertTriangle size={14} /> {problem}</span> : dirty ? <span className="tya-st-dirty">Unsaved changes</span> : <span className="tya-st-saved"><Check size={14} /> Saved</span>}
          <button className="th-btn" onClick={close}>Cancel</button>
          <button className="th-btn th-btn-primary" disabled={saving || !parsed.success} onClick={save} title="Ctrl/⌘ + S"><Save size={15} /> {saving ? "Saving…" : "Save ad"}</button>
        </div>
      </header>

      <div className="tya-st-body">
        {/* steps */}
        <nav className="tya-st-steps" aria-label="Ad settings">
          {STEPS.map((s, i) => (
            <button key={s.id} aria-current={step === s.id ? "step" : undefined} onClick={() => setStep(s.id)} className={stepWarn[s.id] ? "is-warn" : undefined}>
              <span className="tya-st-stepnum">{stepWarn[s.id] ? <AlertTriangle size={13} /> : i + 1}</span>
              <span><strong><s.icon size={14} /> {s.label}</strong><small>{summary[s.id]}</small></span>
            </button>
          ))}
        </nav>

        {/* form */}
        <section className="tya-st-form">
          {step === "content" && (
            <>
              <h2>What the ad shows</h2>
              <Tiles value={a.kind} onChange={(v) => set("kind", v)} options={[
                { v: "image", title: "Image", text: "Photo, banner or graphic with text", icon: <ImageIcon size={20} /> },
                { v: "video", title: "Video", text: "MP4 / WebM, autoplay or with controls", icon: <Film size={20} /> },
                { v: "text", title: "Text only", text: "Headline, text and a button on a colour", icon: <Type size={20} /> },
              ]} />
              {a.kind !== "text" && (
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
                    <Field label={a.kind === "video" ? "Video address" : "Image address"} hint={uploads ? "Paste an https:// address, or drop a file here / press Upload (images ≤ 5 MB, videos ≤ 40 MB)." : "Paste an https:// address (uploading needs Cloudinary — CLOUDINARY_* in .env)."}>
                      <span className="tya-st-inline">
                        <input value={a.media.url} onChange={(e) => sub("media", { url: e.target.value })} placeholder="https://… or /images/file.webp" />
                        <input ref={file} type="file" hidden accept={a.kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/gif"} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
                        <button type="button" className="th-btn" disabled={!uploads || uploading} onClick={() => file.current?.click()}><Upload size={15} /> {uploading ? "Uploading…" : "Upload"}</button>
                      </span>
                    </Field>
                  </div>
                </div>
              )}
              <div className="tya-st-grid">
                {a.kind !== "text" && <Field label="Describe the image (for screen readers)"><input value={a.media.alt} maxLength={160} onChange={(e) => sub("media", { alt: e.target.value })} placeholder="e.g. Student typing on a laptop" /></Field>}
                {a.kind === "video" && <Field label="Poster image (shown before the video plays)"><input value={a.media.posterUrl} onChange={(e) => sub("media", { posterUrl: e.target.value })} placeholder="https://…" /></Field>}
              </div>
              {a.kind === "video" && (
                <div className="tya-st-switches">
                  <Switch label="Autoplay" on={a.video.autoplay} onChange={(v) => sub("video", { autoplay: v })} hint="Browsers only autoplay muted videos" />
                  <Switch label="Muted" on={a.video.muted} onChange={(v) => sub("video", { muted: v })} />
                  <Switch label="Loop" on={a.video.loop} onChange={(v) => sub("video", { loop: v })} />
                  <Switch label="Player controls" on={a.video.controls} onChange={(v) => sub("video", { controls: v })} hint="Then only the button opens the link" />
                </div>
              )}
              <div className="tya-st-grid">
                <Field label={<>Headline <Count v={a.title} max={140} /></>} wide><input className="tya-st-big" value={a.title} maxLength={140} onChange={(e) => set("title", e.target.value)} placeholder="The main line people read first" /></Field>
                <Field label={<>Text <Count v={a.body} max={500} /></>} wide><textarea rows={3} value={a.body} maxLength={500} onChange={(e) => set("body", e.target.value)} placeholder="One or two short sentences" /></Field>
                <Field label="Button text" hint="Leave empty for no button (then make the whole ad clickable)."><input value={a.cta} maxLength={40} onChange={(e) => set("cta", e.target.value)} placeholder="Learn more" /></Field>
                <Field label="Brand (small line above the headline)"><input value={a.brand} maxLength={40} onChange={(e) => set("brand", e.target.value)} placeholder="Optional" /></Field>
                <Field label="Label above the ad" hint={`Empty = the site default (“${label}”).`}><input value={a.label} maxLength={30} onChange={(e) => set("label", e.target.value)} placeholder={label} /></Field>
                <Field label="Internal note (admins only)"><input value={a.notes} maxLength={300} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. Partner deal until March" /></Field>
              </div>
            </>
          )}

          {step === "link" && (
            <>
              <h2>Where a click goes</h2>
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
            </>
          )}

          {step === "design" && (
            <>
              <h2>How it looks</h2>
              <Group label="Quick themes" hint="Sets all colours at once — fine-tune below." wide>
                <div className="tya-st-themes">
                  {THEMES.map((t) => (
                    <button type="button" key={t.name} onClick={() => sub("design", t.design)} style={{ background: `linear-gradient(135deg, ${t.design.cardBg}, ${t.design.cardBg2})`, color: t.design.titleColor, borderColor: t.design.borderColor }}>
                      {t.name}<span style={{ background: t.design.ctaBg }} />
                    </button>
                  ))}
                </div>
              </Group>
              <Group label="Layout" wide>
                <div className="tya-st-layouts">
                  {([["beside", "Beside"], ["stacked", "Above"], ["overlay", "Over the media"], ["text-only", "Text only"]] as const).map(([v, l]) => (
                    <button type="button" key={v} aria-pressed={d.layout === v} onClick={() => sub("design", { layout: v })} disabled={a.kind === "text" && v !== "text-only"}>
                      <span className={`tya-st-lay tya-st-lay-${v}`}><i /><b /></span>{l}
                    </button>
                  ))}
                </div>
              </Group>
              <div className="tya-st-grid">
                <Group label={d.layout === "overlay" ? "Text position on the media" : d.layout === "beside" ? "Text side & height" : d.layout === "stacked" ? "Text above or below" : "Text position"}>
                  <div className="tya-st-pos">
                    {TEXT_POSITIONS.map((p) => <button type="button" key={p} aria-pressed={d.textPosition === p} title={p} aria-label={p} onClick={() => sub("design", { textPosition: p })}><span /></button>)}
                  </div>
                </Group>
                <Group label="Alignment"><Seg value={d.textAlign} onChange={(v) => sub("design", { textAlign: v })} options={[{ v: "left", label: "Left" }, { v: "center", label: "Centre" }, { v: "right", label: "Right" }]} /></Group>
                <Group label="Font"><Seg value={d.font} onChange={(v) => sub("design", { font: v })} options={[{ v: "display", label: "Bold" }, { v: "ui", label: "Plain" }, { v: "serif", label: "Serif" }, { v: "mono", label: "Mono" }]} /></Group>
                <Group label="Button shape"><Seg value={d.ctaShape} onChange={(v) => sub("design", { ctaShape: v })} options={[{ v: "pill", label: "Pill" }, { v: "rounded", label: "Rounded" }, { v: "square", label: "Square" }]} /></Group>
              </div>
              <h3>Text</h3>
              <div className="tya-st-grid">
                <Color label="Headline colour" value={d.titleColor} onChange={(v) => sub("design", { titleColor: v })} />
                <Range label="Headline size" unit="px" value={d.titleSize} min={10} max={56} onChange={(n) => sub("design", { titleSize: n })} />
                <Range label="Headline weight" value={d.titleWeight} min={300} max={900} step={50} onChange={(n) => sub("design", { titleWeight: n })} />
                <Color label="Text colour" value={d.bodyColor} onChange={(v) => sub("design", { bodyColor: v })} />
                <Range label="Text size" unit="px" value={d.bodySize} min={10} max={28} onChange={(n) => sub("design", { bodySize: n })} />
              </div>
              <h3>Text background</h3>
              <div className="tya-st-grid">
                <Color label="Colour" value={d.textBg} onChange={(v) => sub("design", { textBg: v })} />
                <Range label="Opacity" unit="%" value={d.textBgOpacity} min={0} max={100} onChange={(n) => sub("design", { textBgOpacity: n })} hint="0 = no box behind the text" />
                <Range label="Padding" unit="px" value={d.textPadding} min={0} max={48} onChange={(n) => sub("design", { textPadding: n })} />
              </div>
              <h3>Card & button</h3>
              <div className="tya-st-grid">
                <Color label="Background" value={d.cardBg} onChange={(v) => sub("design", { cardBg: v })} />
                <Color label="Gradient to" value={d.cardBg2} onChange={(v) => sub("design", { cardBg2: v })} allowEmpty />
                <Color label="Border" value={d.borderColor} onChange={(v) => sub("design", { borderColor: v })} allowEmpty />
                <Range label="Corner radius" unit="px" value={d.radius} min={0} max={40} onChange={(n) => sub("design", { radius: n })} />
                <Color label="Button colour" value={d.ctaBg} onChange={(v) => sub("design", { ctaBg: v })} />
                <Color label="Button text" value={d.ctaColor} onChange={(v) => sub("design", { ctaColor: v })} />
              </div>
              {a.kind !== "text" && (
                <>
                  <h3>Image / video</h3>
                  <div className="tya-st-grid">
                    <Group label="Shape"><Seg value={d.mediaRatio} onChange={(v) => sub("design", { mediaRatio: v })} options={MEDIA_RATIOS.map((r) => ({ v: r, label: r === "auto" ? "Original" : r.replace("/", ":") }))} /></Group>
                    <Group label="Fit"><Seg value={d.mediaFit} onChange={(v) => sub("design", { mediaFit: v })} options={[{ v: "cover", label: "Fill (crop)" }, { v: "contain", label: "Whole image" }]} /></Group>
                    <Group label="Keep in view"><Seg value={d.mediaFocus} onChange={(v) => sub("design", { mediaFocus: v })} options={[{ v: "top", label: "Top" }, { v: "center", label: "Centre" }, { v: "bottom", label: "Bottom" }]} /></Group>
                  </div>
                </>
              )}
            </>
          )}

          {step === "timing" && (
            <>
              <h2>Timing & skip — full-screen ads</h2>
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
            </>
          )}

          {step === "where" && (
            <>
              <h2>Where it shows</h2>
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
              <h3>Pages, devices & visitors</h3>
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
            </>
          )}

          {step === "when" && (
            <>
              <h2>When & how often</h2>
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
              <h3>Which ad wins</h3>
              <div className="tya-st-grid">
                <Range label="Priority" value={a.priority} min={0} max={10} onChange={(n) => set("priority", n)} hint="Higher priority ads are shown first; lower ones fill in when they're capped." />
                <Range label="Weight" value={a.weight} min={1} max={100} onChange={(n) => set("weight", n)} hint="Share among ads with the same priority (20 shows twice as often as 10)." />
              </div>
              <h3>Limits</h3>
              <div className="tya-st-grid">
                <Range label="Max per visitor per day" value={a.caps.perVisitorPerDay} min={0} max={50} onChange={(n) => sub("caps", { perVisitorPerDay: n })} hint="0 = no limit" />
                <Range label="Minutes between showings (same visitor)" value={a.caps.minGapMinutes} min={0} max={1440} step={5} onChange={(n) => sub("caps", { minGapMinutes: n })} hint="0 = no gap" />
                <Field label="Stop after this many views" hint="0 = never (counts every visitor)."><input type="number" min={0} value={a.caps.maxImpressions} onChange={(e) => sub("caps", { maxImpressions: Math.max(0, Number(e.target.value) || 0) })} /></Field>
                <Field label="Stop after this many clicks" hint="0 = never."><input type="number" min={0} value={a.caps.maxClicks} onChange={(e) => sub("caps", { maxClicks: Math.max(0, Number(e.target.value) || 0) })} /></Field>
              </div>
            </>
          )}

          <div className="tya-st-nav">
            <button className="th-btn" disabled={idx === 0} onClick={() => setStep(STEPS[idx - 1].id)}>← {STEPS[idx - 1]?.label || "Back"}</button>
            {idx < STEPS.length - 1 ? <button className="th-btn th-btn-primary" onClick={() => setStep(STEPS[idx + 1].id)}>{STEPS[idx + 1].label} →</button> : <button className="th-btn th-btn-primary" disabled={saving || !parsed.success} onClick={save}><Save size={15} /> Save ad</button>}
          </div>
        </section>

        {/* preview */}
        <aside className="tya-st-preview" aria-label="Live preview">
          <div className="tya-st-ptools">
            <div className="tya-st-seg tya-st-seg-sm">
              {([["card", "Card"], ["compact", "Compact"], ["banner", "Banner"], ["sticky", "Sticky bar"], ["floating", "Floating"], ["full", "Full-screen"]] as const).map(([v, l]) => (
                <button type="button" key={v} aria-pressed={variant === v} onClick={() => setVariant(v)}>{l}</button>
              ))}
            </div>
            <div className="tya-st-row">
              <div className="tya-st-seg tya-st-seg-sm">
                {([["desktop", Monitor], ["tablet", Tablet], ["mobile", Smartphone]] as const).map(([w, I]) => <button type="button" key={w} aria-pressed={width === w} aria-label={w} title={w} onClick={() => setWidth(w)}><I size={14} /></button>)}
              </div>
              <div className="tya-st-seg tya-st-seg-sm">
                <button type="button" aria-pressed={stage === "light"} aria-label="Light page" title="Light page" onClick={() => setStage("light")}><Sun size={14} /></button>
                <button type="button" aria-pressed={stage === "dark"} aria-label="Dark page" title="Dark page" onClick={() => setStage("dark")}><Moon size={14} /></button>
              </div>
            </div>
          </div>

          <div className={`tya-st-stage tya-promo-stage-${stage}${variant === "full" ? " is-full" : ""}`}>
            <div ref={frame} className="tya-promo-frame" style={{ width: width === "mobile" ? 360 : width === "tablet" ? 640 : variant === "floating" ? 300 : variant === "sticky" ? "92%" : "100%" }}>
              {variant === "full" ? (
                <FullScreenMock ad={previewAd} timing={ownTiming ? { seconds: a.timing.seconds, skipAfter: a.timing.skippable ? Math.min(a.timing.skipAfter, a.timing.seconds) : null, ring: a.timing.showCountdown } : (() => {
                  const c = fullScreen.map((p) => placements.find((x) => x.id === p.id)?.config).find(Boolean);
                  return c ? { seconds: c.seconds, skipAfter: c.skippable ? Math.min(c.skipAfter, c.seconds) : null, ring: true } : { seconds: 5, skipAfter: 3, ring: true };
                })()} source={source} onMediaError={() => setMediaFailed(a.media.url)} />
              ) : (
                <>
                  <span className="tya-cv-tag">{previewAd.label}</span>
                  <AdCreative key={`${a.media.url}|${a.kind}`} ad={previewAd} variant={variant} placement="preview" source={source} preview classBase="tya-cv" onMediaError={() => setMediaFailed(a.media.url)} />
                </>
              )}
            </div>
          </div>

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
              <li><Info size={14} /> Never shown while a visitor is typing, or to Pro / Ad-free members.</li>
            </ul>
          </div>
        </aside>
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

/** Full-screen ad as visitors see it, with a playable countdown. */
function FullScreenMock({ ad, timing, source, onMediaError }: { ad: Parameters<typeof AdCreative>[0]["ad"]; timing: { seconds: number; skipAfter: number | null; ring: boolean }; source: string; onMediaError: () => void }) {
  const [left, setLeft] = useState(timing.seconds);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setLeft(timing.seconds); setPlaying(false); }, [timing.seconds, timing.skipAfter]);
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setLeft((l) => { if (l <= 1) { setPlaying(false); return 0; } return l - 1; }), 1000);
    return () => window.clearInterval(t);
  }, [playing]);
  const elapsed = timing.seconds - left;
  const canSkip = left === 0 || (timing.skipAfter !== null && elapsed >= timing.skipAfter);
  return (
    <div className="tya-st-full">
      <div className="tya-st-full-top">
        <span className="tya-cv-tag" style={{ margin: 0 }}>{ad.label}</span>
        {timing.ring && <span className="tya-st-ring" style={{ ["--p" as string]: `${(elapsed / timing.seconds) * 100}%` }}>{left}</span>}
      </div>
      <AdCreative ad={ad} variant="full" placement="preview" source={source} preview classBase="tya-cv" onMediaError={onMediaError} />
      <div className="tya-st-full-foot">
        <span className="tya-small tya-muted">{left === 0 ? "Thanks for supporting free practice." : timing.skipAfter === null ? `Continues in ${left}s` : canSkip ? "" : `You can skip in ${timing.skipAfter - elapsed}s`}</span>
        <span className="tya-st-row">
          <button type="button" className="th-btn th-btn-sm" onClick={() => { if (left === 0) setLeft(timing.seconds); setPlaying((p) => !p); }}>{playing ? "Pause" : left === 0 ? <><RotateCcw size={13} /> Replay</> : <><Play size={13} /> Play</>}</button>
          <button type="button" className="th-btn th-btn-primary th-btn-sm" disabled={!canSkip}>{left === 0 ? "Continue" : canSkip ? "Skip ad" : `Wait ${left}s`}</button>
        </span>
      </div>
    </div>
  );
}
