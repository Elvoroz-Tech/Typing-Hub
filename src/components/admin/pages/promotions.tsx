"use client";

/**
 * Admin → Advertising (v2.10.0). File named "promotions" and API under /api/admin/campaigns on purpose: ad blockers
 * block files and addresses containing "ads"/"advertising", which would break this page for an admin who uses one.
 *
 * Tabs: Overview (impressions, clicks, CTR, per day / ad / placement) · Ads (create, edit with live preview,
 * duplicate, pause, delete) · Placements (every place on the site; on/off, rotation, timing, caps, pages, pinned ads)
 * · Settings (master switch, label, members, interstitial limits, hidden pages, counters).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Megaphone, Plus, Copy, Trash2, Upload, Eye, Image as ImageIcon, Film, Type, RotateCcw, Save, AlertTriangle, MousePointerClick, BarChart3, SkipForward, CheckCircle2, Monitor, Tablet, Smartphone } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL, placementById, type PlacementDef } from "@/data/adPlacements";
import {
  adCampaignSchema, AD_LAYOUTS, TEXT_POSITIONS, TEXT_ALIGNS, MEDIA_RATIOS, CTA_SHAPES, FONTS, DEVICES, AUDIENCES, ROTATIONS, DURATION_PRESETS,
  type AdCampaignInput, type AdSettings, type PlacementConfig,
} from "@/lib/shared/ads/schema";
import { AdCreative, type CreativeVariant } from "@/components/ads/AdCreative";
import { PageHeader, DataTable, FilterBar, Select, useList, useLoad, Modal, Drawer, Badge, Chips, Kpi, Bars, ErrorNote, Loading, fmtNum, fmtDateTime, type Column } from "../ui";
import type { AdminCtx, AdminSection } from "../types";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "ads", label: "Ads" },
  { id: "placements", label: "Placements" },
  { id: "settings", label: "Settings" },
];

type Stats = { impressions: number; clicks: number; skips: number; completes: number };
type Draft = Omit<AdCampaignInput, "schedule"> & { _id?: string; schedule: Omit<AdCampaignInput["schedule"], "startAt" | "endAt"> & { startAt: string | null; endAt: string | null } };
type AdRow = Draft & { _id: string; valid: boolean; updatedAt: string; createdAt: string; seedKey: string | null; stats: Stats };
interface SettingsResp { settings: AdSettings; buildEnabled: boolean; uploads: boolean; defaultSource: string }

const ctr = (s: { impressions: number; clicks: number }) => (s.impressions ? `${((s.clicks / s.impressions) * 100).toFixed(2)}%` : "—");
const newDraft = (): Draft => {
  const a = adCampaignSchema.parse({ name: "New ad", title: "Your headline here", body: "A short line about the offer.", cta: "Learn more" });
  return { ...a, schedule: { ...a.schedule, startAt: null, endAt: null } };
};
const lines = (v: string) => v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};
const STATUS_TONE = { active: "green", paused: "amber", draft: undefined } as const;

// ── page ──────────────────────────────────────────────────────────────────────────────────────────────
function PromotionsPage({ ctx }: { ctx: AdminCtx }) {
  const tab = TABS.some((t) => t.id === ctx.sub[0]) ? ctx.sub[0] : "overview";
  const settings = useLoad<SettingsResp>("/api/admin/campaigns/settings");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [reload, setReload] = useState(0);
  const s = settings.data;

  return (
    <>
      <PageHeader
        title="Advertising"
        sub="Create ads (image, video or text), design them, choose exactly where and when they show, and see how they perform."
        actions={<button className="th-btn th-btn-primary th-btn-sm" onClick={() => setEditing(newDraft())}><Plus size={15} /> New ad</button>}
      />
      {s && !s.buildEnabled && (
        <div className="tya-note tya-warn tya-row" role="status">
          <AlertTriangle size={16} />
          <span><strong>Ads are switched off in this build.</strong> Visitors see no ads until <code>NEXT_PUBLIC_ENABLE_ADS=true</code> is set in <code>.env</code> and the site is <strong>rebuilt</strong> (it is read at build time — a restart is not enough). You can prepare everything here meanwhile.</span>
        </div>
      )}
      {s && s.buildEnabled && !s.settings.enabled && (
        <div className="tya-note tya-warn tya-row"><AlertTriangle size={16} /><span>Ads are paused for the whole site (Settings → <strong>Show ads</strong>).</span></div>
      )}
      <div className="tya-tabs" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" className="tya-tab" aria-selected={tab === t.id} onClick={() => ctx.go(`promotions/${t.id}`)}>{t.label}</button>)}
      </div>
      {tab === "overview" && <OverviewTab key={reload} onOpenAd={async (id) => { const r = await api<{ ad: Draft }>(`/api/admin/campaigns/${id}`); if (r.ok) setEditing(r.data.ad); }} />}
      {tab === "ads" && <AdsTab key={reload} onEdit={setEditing} onNew={() => setEditing(newDraft())} />}
      {tab === "placements" && <PlacementsTab key={reload} focus={ctx.sub[1]} go={ctx.go} />}
      {tab === "settings" && <SettingsTab state={settings} />}
      {editing && <AdEditor draft={editing} uploads={!!s?.uploads} source={s?.defaultSource || "site"} label={s?.settings.label || "Sponsored"} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setReload((n) => n + 1); }} />}
    </>
  );
}

// ── overview ──────────────────────────────────────────────────────────────────────────────────────────
interface Report { days: number; totals: Stats; series: { day: string; impressions: number; clicks: number }[]; byAd: (Stats & { id: string; name: string; status: string })[]; byPlacement: (Stats & { id: string; label: string })[] }

function OverviewTab({ onOpenAd }: { onOpenAd: (id: string) => void }) {
  const [days, setDays] = useState("30");
  const r = useLoad<Report>(`/api/admin/campaigns/stats?days=${days}`, [days]);
  const d = r.data;
  return (
    <>
      <Chips value={days} onChange={setDays} options={[["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "1 year"]]} />
      <ErrorNote error={r.error} retry={r.reload} />
      {!d && r.loading && <Loading />}
      {d && (
        <>
          <div className="tya-kpis">
            <Kpi label="Impressions" value={fmtNum(d.totals.impressions)} icon={<Eye size={16} />} sub="Seen at least half on screen" />
            <Kpi label="Clicks" value={fmtNum(d.totals.clicks)} icon={<MousePointerClick size={16} />} />
            <Kpi label="Click rate (CTR)" value={ctr(d.totals)} icon={<BarChart3 size={16} />} tone={d.totals.impressions && d.totals.clicks / d.totals.impressions > 0.01 ? "green" : undefined} />
            <Kpi label="Skipped" value={fmtNum(d.totals.skips)} icon={<SkipForward size={16} />} sub="Full-screen ads closed early" />
            <Kpi label="Watched to the end" value={fmtNum(d.totals.completes)} icon={<CheckCircle2 size={16} />} />
          </div>
          <section className="tya-card">
            <div className="tya-card-head"><strong>Impressions per day</strong><span className="tya-small tya-muted">Clicks: {fmtNum(d.totals.clicks)}</span></div>
            <Bars points={d.series.map((p) => ({ label: p.day.slice(5), value: p.impressions }))} format={(v) => `${fmtNum(v)} impressions`} />
          </section>
          <div className="tya-grid-2">
            <section className="tya-card">
              <div className="tya-card-head"><strong>By ad</strong></div>
              <StatTable rows={d.byAd.map((a) => ({ ...a, key: a.id, label: <span>{a.name} {a.status !== "active" && <Badge tone={a.status === "deleted" ? "red" : undefined}>{a.status}</Badge>}</span>, onClick: a.status !== "deleted" ? () => onOpenAd(a.id) : undefined }))} />
            </section>
            <section className="tya-card">
              <div className="tya-card-head"><strong>By placement</strong></div>
              <StatTable rows={d.byPlacement.map((p) => ({ ...p, key: p.id, label: <span>{p.label}<div className="tya-small tya-muted tya-mono">{p.id}</div></span> }))} />
            </section>
          </div>
        </>
      )}
    </>
  );
}

function StatTable({ rows }: { rows: (Stats & { key: string; label: ReactNode; onClick?: () => void })[] }) {
  if (!rows.length) return <p className="tya-muted tya-small">No impressions yet in this period.</p>;
  return (
    <div className="tya-table-scroll">
      <table className="tya-table">
        <thead><tr><th>Name</th><th className="tya-right">Impr.</th><th className="tya-right">Clicks</th><th className="tya-right">CTR</th><th className="tya-right">Skips</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.onClick ? "tya-row-click" : undefined} onClick={r.onClick}>
              <td>{r.label}</td><td className="tya-right">{fmtNum(r.impressions)}</td><td className="tya-right">{fmtNum(r.clicks)}</td><td className="tya-right">{ctr(r)}</td><td className="tya-right">{fmtNum(r.skips)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── ads list ──────────────────────────────────────────────────────────────────────────────────────────
function AdsTab({ onEdit, onNew }: { onEdit: (d: Draft) => void; onNew: () => void }) {
  const list = useList<AdRow>("/api/admin/campaigns", { sort: "updatedAt", dir: "desc" });
  const counts = (list.data?.counts || {}) as Record<string, number>;
  const setStatus = async (a: AdRow, status: string) => {
    const r = await api(`/api/admin/campaigns/${a._id}`, { method: "PATCH", body: { status } });
    if (r.ok) list.reload(); else toast(r.data.message || "Failed", "error");
  };
  const dup = async (a: AdRow) => {
    const r = await api("/api/admin/campaigns", { body: { duplicateOf: a._id } });
    if (r.ok) { toast("Copy created (paused)"); list.reload(); } else toast(r.data.message || "Failed", "error");
  };
  const del = async (a: AdRow) => {
    if (!(await confirmBox(`Delete “${a.name}”?`, "It stops showing at once. Its past numbers stay in the reports.", "Delete", true))) return;
    const r = await api(`/api/admin/campaigns/${a._id}`, { method: "DELETE" });
    if (r.ok) list.reload(); else toast(r.data.message || "Failed", "error");
  };
  const cols: Column<AdRow>[] = [
    {
      key: "ad", label: "Ad", sort: "name", render: (a) => (
        <span className="tya-row" style={{ alignItems: "center", gap: "0.7rem" }}>
          <span className="tya-promo-thumb" aria-hidden="true">
            {a.kind === "image" && a.media?.url ? <img src={a.media.url} alt="" /> /* eslint-disable-line @next/next/no-img-element */ : a.kind === "video" ? <Film size={16} /> : <Type size={16} />}
          </span>
          <span><strong>{a.name}</strong>{!a.valid && <> <Badge tone="red">needs fixing</Badge></>}<div className="tya-small tya-muted" style={{ maxWidth: 380, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title || a.body || "—"}</div></span>
        </span>
      ),
    },
    {
      key: "st", label: "Status", sort: "status", render: (a) => (
        <button className={`tya-switch${a.status === "active" ? " is-on" : ""}`} role="switch" aria-checked={a.status === "active"} onClick={(e) => { e.stopPropagation(); setStatus(a, a.status === "active" ? "paused" : "active"); }}>
          <span aria-hidden="true" />{a.status}
        </button>
      ),
    },
    { key: "k", label: "Type", render: (a) => <span className="tya-small">{a.kind}</span> },
    { key: "pl", label: "Shows in", render: (a) => <span className="tya-small">{a.targeting?.placements?.includes("*") ? "All placements" : `${a.targeting?.placements?.length || 0} placement${a.targeting?.placements?.length === 1 ? "" : "s"}`}</span> },
    { key: "p", label: "Priority / weight", sort: "priority", render: (a) => <span className="tya-small">{a.priority} / {a.weight}</span> },
    { key: "i", label: "Impr.", align: "right", render: (a) => fmtNum(a.stats.impressions) },
    { key: "c", label: "Clicks", align: "right", render: (a) => fmtNum(a.stats.clicks) },
    { key: "ctr", label: "CTR", align: "right", render: (a) => ctr(a.stats) },
    { key: "u", label: "Updated", sort: "updatedAt", render: (a) => <span className="tya-small tya-nowrap">{fmtDateTime(a.updatedAt)}</span> },
    {
      key: "x", label: "", align: "right", render: (a) => (
        <span className="tya-row" style={{ justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
          <button className="th-icon-btn" aria-label="Duplicate" title="Duplicate" onClick={() => dup(a)}><Copy size={15} /></button>
          <button className="th-icon-btn" aria-label="Delete" title="Delete" onClick={() => del(a)}><Trash2 size={15} /></button>
        </span>
      ),
    },
  ];
  return (
    <>
      <Chips value={list.params.status || ""} onChange={(v) => list.set({ status: v })} options={[["", "All"], ["active", "Active", counts.active || 0], ["paused", "Paused", counts.paused || 0], ["draft", "Draft", counts.draft || 0]]} />
      <FilterBar list={list} search="Name, headline, brand or note…">
        <Select label="Type" value={list.params.kind || ""} onChange={(v) => list.set({ kind: v })} options={[["", "Any"], ["image", "Image"], ["video", "Video"], ["text", "Text only"]]} />
        <Select label="Placement" value={list.params.placement || ""} onChange={(v) => list.set({ placement: v })} options={[["", "Any"], ...AD_PLACEMENTS.map((p) => [p.id, `${p.page} — ${p.label}`] as [string, string])]} />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={(a) => onEdit(a)} empty="No ads yet." toolbar={!list.loading && list.data?.total === 0 ? <div style={{ padding: "1rem" }}><button className="th-btn th-btn-primary th-btn-sm" onClick={onNew}><Plus size={15} /> Create your first ad</button></div> : undefined} />
    </>
  );
}

// ── editor ────────────────────────────────────────────────────────────────────────────────────────────
function Section({ title, children, open = true }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="tya-promo-sec" open={open}>
      <summary>{title}</summary>
      <div className="tya-form">{children}</div>
    </details>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="tya-field">
      {label}
      <span className="tya-promo-color">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} />
        <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} placeholder="#rrggbb" />
      </span>
    </label>
  );
}

function Num({ label, value, onChange, min, max, suffix }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; suffix?: string }) {
  return (
    <label className="tya-field">
      {label}{suffix ? ` (${suffix})` : ""}
      <input type="number" value={value} min={min} max={max} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} />
    </label>
  );
}

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div className="tya-promo-toggle">
      <button type="button" className={`tya-switch${on ? " is-on" : ""}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><span aria-hidden="true" />{on ? "On" : "Off"}</button>
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    </div>
  );
}

function Seconds({ value, onChange, label = "Length" }: { value: number; onChange: (n: number) => void; label?: string }) {
  const preset = (DURATION_PRESETS as readonly number[]).includes(value);
  return (
    <div className="tya-field">
      {label}
      <div className="tya-filter-chips" role="group">
        {DURATION_PRESETS.map((n) => <button type="button" key={n} className="tya-chip" aria-pressed={value === n} onClick={() => onChange(n)}>{n}s</button>)}
        <label className="tya-row tya-small">custom <input type="number" min={1} max={120} value={value} onChange={(e) => onChange(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} style={{ width: 70 }} aria-label="Custom seconds" />{!preset && <Badge tone="blue">custom</Badge>}</label>
      </div>
    </div>
  );
}

function PlacementPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const all = value.includes("*");
  const groups = [...new Set(AD_PLACEMENTS.map((p) => p.page))];
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value.filter((x) => x !== "*"), id]);
  return (
    <div className="tya-promo-places">
      <label className="tya-row"><input type="checkbox" checked={all} onChange={() => onChange(all ? [] : ["*"])} /> <strong>Every placement</strong> <span className="tya-small tya-muted">(including ones added later)</span></label>
      {!all && groups.map((g) => (
        <fieldset key={g}>
          <legend>{g}</legend>
          {AD_PLACEMENTS.filter((p) => p.page === g).map((p) => (
            <label key={p.id} className="tya-promo-place" title={p.position}>
              <input type="checkbox" checked={value.includes(p.id)} onChange={() => toggle(p.id)} />
              <span>{p.label}<small>{PLACEMENT_TYPE_LABEL[p.type]} · {p.position}</small></span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function AdEditor({ draft, uploads, source, label, onClose, onSaved }: { draft: Draft; uploads: boolean; source: string; label: string; onClose: () => void; onSaved: () => void }) {
  const [a, setA] = useState<Draft>(() => JSON.parse(JSON.stringify(draft)));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [variant, setVariant] = useState<CreativeVariant>("card");
  const [stage, setStage] = useState<"light" | "dark">("light");
  const [width, setWidth] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((x) => ({ ...x, [k]: v }));
  const sub = <K extends "media" | "video" | "link" | "design" | "timing" | "targeting" | "schedule" | "caps">(k: K, patch: Partial<Draft[K]>) => setA((x) => ({ ...x, [k]: { ...x[k], ...patch } }));
  const d = a.design;

  const parsed = useMemo(() => adCampaignSchema.safeParse(a), [a]);
  const problem = parsed.success ? "" : `${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message}`;
  const noPlacement = !a.targeting.placements.length;

  const save = async () => {
    if (!parsed.success) return toast(problem, "error");
    setSaving(true);
    const { _id, ...body } = a;
    const r = _id ? await api(`/api/admin/campaigns/${_id}`, { method: "PUT", body }) : await api("/api/admin/campaigns", { body });
    setSaving(false);
    if (r.ok) { toast("Ad saved"); onSaved(); } else toast(r.data.message || "Couldn't save", "error");
  };

  const upload = async (f: File) => {
    const form = new FormData();
    form.set("file", f);
    setUploading(true);
    const r = await api<{ url: string; kind: "image" | "video" }>("/api/admin/campaigns/upload", { form });
    setUploading(false);
    if (r.ok) {
      setA((x) => ({ ...x, kind: r.data.kind, media: { ...x.media, url: r.data.url } }));
      toast("Uploaded");
    } else toast(r.data.message || "Upload failed", "error");
  };

  const previewAd = { ...a, _id: a._id, label: a.label || label };
  return (
    <Modal title={a._id ? `Edit ad — ${draft.name}` : "New ad"} onClose={onClose} wide>
      <div className="tya-promo-editor">
        <div className="tya-promo-form">
          <Section title="1 · Basics">
            <div className="tya-form-row">
              <label className="tya-field">Name (only admins see it)<input value={a.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></label>
              <label className="tya-field">Status<select value={a.status} onChange={(e) => set("status", e.target.value as Draft["status"])}><option value="active">Active — showing</option><option value="paused">Paused</option><option value="draft">Draft</option></select></label>
            </div>
            <label className="tya-field">Internal note<input value={a.notes} maxLength={300} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. Partner deal until March" /></label>
          </Section>

          <Section title="2 · Creative — image, video or text">
            <div className="tya-filter-chips" role="group" aria-label="Type">
              {([["image", "Image", ImageIcon], ["video", "Video", Film], ["text", "Text only", Type]] as const).map(([k, l, I]) => (
                <button type="button" key={k} className="tya-chip" aria-pressed={a.kind === k} onClick={() => set("kind", k)}><I size={13} /> {l}</button>
              ))}
            </div>
            {a.kind !== "text" && (
              <>
                <div className="tya-form-row">
                  <label className="tya-field" style={{ gridColumn: "1 / -1" }}>{a.kind === "video" ? "Video address (MP4 / WebM)" : "Image address"}
                    <span className="tya-row" style={{ flexWrap: "nowrap" }}>
                      <input value={a.media.url} onChange={(e) => sub("media", { url: e.target.value })} placeholder="https://… or /ads/file.webp" style={{ flex: 1 }} />
                      <input ref={file} type="file" hidden accept={a.kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/gif"} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
                      <button type="button" className="th-btn th-btn-sm" disabled={!uploads || uploading} title={uploads ? "Upload to Cloudinary" : "Uploads need Cloudinary (CLOUDINARY_* in .env)"} onClick={() => file.current?.click()}><Upload size={14} /> {uploading ? "Uploading…" : "Upload"}</button>
                    </span>
                  </label>
                </div>
                {!uploads && <p className="tya-small tya-muted">Uploading needs Cloudinary (CLOUDINARY_* in .env). You can always paste an https:// address.</p>}
                <div className="tya-form-row">
                  <label className="tya-field">Description for screen readers<input value={a.media.alt} maxLength={160} onChange={(e) => sub("media", { alt: e.target.value })} /></label>
                  {a.kind === "video" && <label className="tya-field">Poster image (before play)<input value={a.media.posterUrl} onChange={(e) => sub("media", { posterUrl: e.target.value })} placeholder="https://…" /></label>}
                </div>
                {a.kind === "video" && (
                  <div className="tya-promo-toggles">
                    <Toggle label="Autoplay" on={a.video.autoplay} onChange={(v) => sub("video", { autoplay: v })} hint="Browsers only autoplay muted videos" />
                    <Toggle label="Muted" on={a.video.muted} onChange={(v) => sub("video", { muted: v })} />
                    <Toggle label="Loop" on={a.video.loop} onChange={(v) => sub("video", { loop: v })} />
                    <Toggle label="Show player controls" on={a.video.controls} onChange={(v) => sub("video", { controls: v })} hint="The button becomes the link" />
                    <Toggle label="Must watch to the end" on={a.video.mustFinish} onChange={(v) => sub("video", { mustFinish: v })} hint="Full-screen ads: Continue waits for the video" />
                  </div>
                )}
              </>
            )}
            <div className="tya-form-row">
              <label className="tya-field">Brand (small line above)<input value={a.brand} maxLength={40} onChange={(e) => set("brand", e.target.value)} /></label>
              <label className="tya-field">Label above the ad<input value={a.label} maxLength={30} onChange={(e) => set("label", e.target.value)} placeholder={`Default: ${label}`} /></label>
            </div>
            <label className="tya-field">Headline<input value={a.title} maxLength={140} onChange={(e) => set("title", e.target.value)} /></label>
            <label className="tya-field">Text<textarea rows={3} value={a.body} maxLength={500} onChange={(e) => set("body", e.target.value)} /></label>
            <div className="tya-form-row">
              <label className="tya-field">Button text<input value={a.cta} maxLength={40} onChange={(e) => set("cta", e.target.value)} placeholder="Empty = no button" /></label>
              <label className="tya-field">Link (where a click goes)<input value={a.link.url} onChange={(e) => sub("link", { url: e.target.value })} placeholder="https://… or /page (empty = not clickable)" /></label>
            </div>
            <div className="tya-promo-toggles">
              <Toggle label="Open in a new tab" on={a.link.newTab} onChange={(v) => sub("link", { newTab: v })} />
              <Toggle label="Add UTM tags" on={a.link.utm} onChange={(v) => sub("link", { utm: v })} hint="utm_source / medium / campaign (placement) / content" />
            </div>
          </Section>

          <Section title="3 · Design — layout, text position, colours" open={false}>
            <div className="tya-form-row">
              <Select label="Layout" value={d.layout} onChange={(v) => sub("design", { layout: v as typeof d.layout })} options={AD_LAYOUTS.map((l) => [l, { beside: "Media beside text", stacked: "Media above text", overlay: "Text over the media", "text-only": "Text only" }[l]] as [string, string])} />
              <Select label="Text alignment" value={d.textAlign} onChange={(v) => sub("design", { textAlign: v as typeof d.textAlign })} options={TEXT_ALIGNS.map((x) => [x, x] as [string, string])} />
              <Select label="Font" value={d.font} onChange={(v) => sub("design", { font: v as typeof d.font })} options={FONTS.map((x) => [x, x] as [string, string])} />
            </div>
            <div className="tya-field">
              Text position {d.layout === "overlay" ? "(on the media)" : d.layout === "beside" ? "(left / right side, top / middle / bottom)" : d.layout === "stacked" ? "(top = text above media)" : ""}
              <div className="tya-promo-pos" role="group" aria-label="Text position">
                {TEXT_POSITIONS.map((p) => <button type="button" key={p} aria-pressed={d.textPosition === p} title={p} onClick={() => sub("design", { textPosition: p })}><span /></button>)}
              </div>
            </div>
            <div className="tya-form-row">
              <ColorField label="Headline colour" value={d.titleColor} onChange={(v) => sub("design", { titleColor: v })} />
              <Num label="Headline size" suffix="px" value={d.titleSize} min={10} max={56} onChange={(n) => sub("design", { titleSize: n })} />
              <Num label="Headline weight" value={d.titleWeight} min={300} max={900} onChange={(n) => sub("design", { titleWeight: Math.round(n / 50) * 50 })} />
            </div>
            <div className="tya-form-row">
              <ColorField label="Text colour" value={d.bodyColor} onChange={(v) => sub("design", { bodyColor: v })} />
              <Num label="Text size" suffix="px" value={d.bodySize} min={10} max={28} onChange={(n) => sub("design", { bodySize: n })} />
            </div>
            <div className="tya-form-row">
              <ColorField label="Text background" value={d.textBg} onChange={(v) => sub("design", { textBg: v })} />
              <Num label="Text background opacity" suffix="%" value={d.textBgOpacity} min={0} max={100} onChange={(n) => sub("design", { textBgOpacity: n })} />
              <Num label="Text padding" suffix="px" value={d.textPadding} min={0} max={48} onChange={(n) => sub("design", { textPadding: n })} />
            </div>
            <div className="tya-form-row">
              <ColorField label="Card background" value={d.cardBg} onChange={(v) => sub("design", { cardBg: v })} />
              <ColorField label="Gradient to (empty = plain)" value={d.cardBg2} onChange={(v) => sub("design", { cardBg2: v })} />
              <ColorField label="Border" value={d.borderColor} onChange={(v) => sub("design", { borderColor: v })} />
              <Num label="Corner radius" suffix="px" value={d.radius} min={0} max={40} onChange={(n) => sub("design", { radius: n })} />
            </div>
            <div className="tya-form-row">
              <ColorField label="Button background" value={d.ctaBg} onChange={(v) => sub("design", { ctaBg: v })} />
              <ColorField label="Button text" value={d.ctaColor} onChange={(v) => sub("design", { ctaColor: v })} />
              <Select label="Button shape" value={d.ctaShape} onChange={(v) => sub("design", { ctaShape: v as typeof d.ctaShape })} options={CTA_SHAPES.map((x) => [x, x] as [string, string])} />
            </div>
            {a.kind !== "text" && (
              <div className="tya-form-row">
                <Select label="Media shape" value={d.mediaRatio} onChange={(v) => sub("design", { mediaRatio: v as typeof d.mediaRatio })} options={MEDIA_RATIOS.map((x) => [x, x === "auto" ? "Original" : x.replace("/", ":")] as [string, string])} />
                <Select label="Media fit" value={d.mediaFit} onChange={(v) => sub("design", { mediaFit: v as typeof d.mediaFit })} options={[["cover", "Fill (crop)"], ["contain", "Fit (no crop)"]]} />
                <Select label="Media focus" value={d.mediaFocus} onChange={(v) => sub("design", { mediaFocus: v as typeof d.mediaFocus })} options={[["top", "Top"], ["center", "Centre"], ["bottom", "Bottom"]]} />
              </div>
            )}
          </Section>

          <Section title="4 · Timing — full-screen ads (seconds, skippable)" open={false}>
            <p className="tya-small tya-muted">Used when this ad shows in a full-screen (timed) placement. Inline cards and banners have no timer.</p>
            <div className="tya-filter-chips" role="group">
              <button type="button" className="tya-chip" aria-pressed={a.timing.mode === "placement"} onClick={() => sub("timing", { mode: "placement" })}>Use each placement’s timing</button>
              <button type="button" className="tya-chip" aria-pressed={a.timing.mode === "custom"} onClick={() => sub("timing", { mode: "custom" })}>This ad’s own timing</button>
            </div>
            {a.timing.mode === "custom" && (
              <>
                <Seconds value={a.timing.seconds} onChange={(n) => sub("timing", { seconds: n, skipAfter: Math.min(a.timing.skipAfter, n) })} />
                <div className="tya-promo-toggles">
                  <Toggle label="Skippable" on={a.timing.skippable} onChange={(v) => sub("timing", { skippable: v })} hint={a.timing.skippable ? "Skip button unlocks after the time below" : "Visitors must wait the full time"} />
                  <Toggle label="Show countdown ring" on={a.timing.showCountdown} onChange={(v) => sub("timing", { showCountdown: v })} />
                </div>
                {a.timing.skippable && <Num label="Skip unlocks after" suffix="seconds" value={a.timing.skipAfter} min={0} max={a.timing.seconds} onChange={(n) => sub("timing", { skipAfter: n })} />}
              </>
            )}
          </Section>

          <Section title="5 · Where — placements, pages, devices, audience">
            <PlacementPicker value={a.targeting.placements} onChange={(v) => sub("targeting", { placements: v })} />
            {noPlacement && <p className="tya-small" style={{ color: "var(--th-ribbon)" }}>Choose at least one placement, or the ad never shows (unless a placement pins it).</p>}
            <div className="tya-form-row">
              <label className="tya-field">Only on these pages (one per line, empty = all)<textarea rows={3} value={a.targeting.pagesInclude.join("\n")} onChange={(e) => sub("targeting", { pagesInclude: lines(e.target.value) })} placeholder={"/exams/**\n/games\n/"} /></label>
              <label className="tya-field">Never on these pages<textarea rows={3} value={a.targeting.pagesExclude.join("\n")} onChange={(e) => sub("targeting", { pagesExclude: lines(e.target.value) })} placeholder={"/user/**"} /></label>
            </div>
            <p className="tya-small tya-muted"><code>/exams</code> = that page only · <code>/exams/*</code> = one level below · <code>/exams/**</code> = the page and everything below.</p>
            <div className="tya-form-row">
              <div className="tya-field">Devices (none ticked = all)
                <div className="tya-filter-chips" role="group">
                  {DEVICES.map((dv) => {
                    const I = dv === "desktop" ? Monitor : dv === "tablet" ? Tablet : Smartphone;
                    const on = a.targeting.devices.includes(dv);
                    return <button type="button" key={dv} className="tya-chip" aria-pressed={on} onClick={() => sub("targeting", { devices: on ? a.targeting.devices.filter((x) => x !== dv) : [...a.targeting.devices, dv] })}><I size={13} /> {dv}</button>;
                  })}
                </div>
              </div>
              <Select label="Who sees it" value={a.targeting.audience} onChange={(v) => sub("targeting", { audience: v as typeof a.targeting.audience })} options={AUDIENCES.map((x) => [x, { everyone: "Everyone", guests: "Only visitors not signed in", members: "Only signed-in free members" }[x]] as [string, string])} />
            </div>
          </Section>

          <Section title="6 · When & how often — schedule, rotation, caps" open={false}>
            <div className="tya-form-row">
              <label className="tya-field">Starts<input type="datetime-local" value={toLocalInput(a.schedule.startAt)} onChange={(e) => sub("schedule", { startAt: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
              <label className="tya-field">Ends<input type="datetime-local" value={toLocalInput(a.schedule.endAt)} onChange={(e) => sub("schedule", { endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
            </div>
            <div className="tya-field">Days (visitor’s local time; none = every day)
              <div className="tya-filter-chips" role="group">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((n, i) => {
                  const on = a.schedule.days.includes(i);
                  return <button type="button" key={n} className="tya-chip" aria-pressed={on} onClick={() => sub("schedule", { days: on ? a.schedule.days.filter((x) => x !== i) : [...a.schedule.days, i].sort() })}>{n}</button>;
                })}
              </div>
            </div>
            <div className="tya-form-row">
              <Num label="From hour" suffix="0–23" value={a.schedule.hourFrom} min={0} max={23} onChange={(n) => sub("schedule", { hourFrom: n })} />
              <Num label="Until hour" suffix="1–24" value={a.schedule.hourTo} min={1} max={24} onChange={(n) => sub("schedule", { hourTo: n })} />
            </div>
            <div className="tya-form-row">
              <Num label="Priority" suffix="0–10, higher first" value={a.priority} min={0} max={10} onChange={(n) => set("priority", n)} />
              <Num label="Weight" suffix="share among equals" value={a.weight} min={1} max={100} onChange={(n) => set("weight", n)} />
            </div>
            <div className="tya-form-row">
              <Num label="Max per visitor per day" suffix="0 = no limit" value={a.caps.perVisitorPerDay} min={0} max={500} onChange={(n) => sub("caps", { perVisitorPerDay: n })} />
              <Num label="Minutes between showings" suffix="per visitor" value={a.caps.minGapMinutes} min={0} max={1440} onChange={(n) => sub("caps", { minGapMinutes: n })} />
            </div>
            <div className="tya-form-row">
              <Num label="Stop after impressions" suffix="0 = never" value={a.caps.maxImpressions} min={0} max={100000000} onChange={(n) => sub("caps", { maxImpressions: n })} />
              <Num label="Stop after clicks" suffix="0 = never" value={a.caps.maxClicks} min={0} max={10000000} onChange={(n) => sub("caps", { maxClicks: n })} />
            </div>
          </Section>
        </div>

        <aside className="tya-promo-preview">
          <div className="tya-row" style={{ justifyContent: "space-between" }}>
            <strong className="tya-small">Live preview</strong>
            <div className="tya-filter-chips" role="group" aria-label="Preview background">
              <button type="button" className="tya-chip" aria-pressed={stage === "light"} onClick={() => setStage("light")}>Light</button>
              <button type="button" className="tya-chip" aria-pressed={stage === "dark"} onClick={() => setStage("dark")}>Dark</button>
            </div>
          </div>
          <div className="tya-filter-chips" role="group" aria-label="Preview as">
            {([["card", "Inline card"], ["compact", "Compact"], ["banner", "Banner"], ["sticky", "Sticky bar"], ["floating", "Floating"], ["full", "Full-screen"]] as const).map(([v, l]) => (
              <button type="button" key={v} className="tya-chip" aria-pressed={variant === v} onClick={() => setVariant(v)}>{l}</button>
            ))}
          </div>
          <div className="tya-filter-chips" role="group" aria-label="Screen width">
            {([["desktop", Monitor], ["tablet", Tablet], ["mobile", Smartphone]] as const).map(([w, I]) => <button type="button" key={w} className="tya-chip" aria-pressed={width === w} onClick={() => setWidth(w)}><I size={13} /> {w}</button>)}
          </div>
          <div className={`tya-promo-stage tya-promo-stage-${stage}`} data-width={width}>
            <div className="tya-promo-frame" style={{ width: width === "mobile" ? 360 : width === "tablet" ? 600 : variant === "floating" ? 300 : "100%" }}>
              <span className="th-ad-tag">{previewAd.label}</span>
              <AdCreative ad={previewAd} variant={variant} placement="preview" source={source} preview />
              {variant === "full" && (
                <div className="tya-small tya-muted" style={{ marginTop: "0.5rem" }}>
                  {a.timing.mode === "custom"
                    ? `${a.timing.seconds}s · ${a.timing.skippable ? `skippable after ${a.timing.skipAfter}s` : "not skippable"}`
                    : "Timing comes from each placement"}
                  {a.kind === "video" && a.video.mustFinish ? " · must watch the whole video" : ""}
                </div>
              )}
            </div>
          </div>
          {problem && <p className="tya-small" style={{ color: "var(--th-ribbon)" }}>{problem}</p>}
          <div className="tya-row" style={{ justifyContent: "flex-end" }}>
            <button className="th-btn" onClick={onClose}>Cancel</button>
            <button className="th-btn th-btn-primary" disabled={saving || !parsed.success} onClick={save}><Save size={15} /> {saving ? "Saving…" : "Save ad"}</button>
          </div>
        </aside>
      </div>
    </Modal>
  );
}

// ── placements ────────────────────────────────────────────────────────────────────────────────────────
interface PlacementRow extends PlacementDef { config: PlacementConfig & { saved: boolean }; ads: { _id: string; name: string; status: string }[]; stats30: Stats }

function PlacementsTab({ focus, go }: { focus?: string; go: (t: string) => void }) {
  const r = useLoad<{ placements: PlacementRow[]; allAds: { _id: string; name: string; status: string }[] }>("/api/admin/campaigns/placements");
  const [q, setQ] = useState("");
  const open = r.data?.placements.find((p) => p.id === focus) || null;
  const toggle = async (p: PlacementRow) => {
    const res = await api(`/api/admin/campaigns/placements/${p.id}`, { method: "PUT", body: { ...stripSaved(p.config), enabled: !p.config.enabled } });
    if (res.ok) r.reload(); else toast(res.data.message || "Failed", "error");
  };
  if (r.error) return <ErrorNote error={r.error} retry={r.reload} />;
  if (!r.data) return <Loading />;
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = r.data.placements.filter((p) => terms.every((t) => `${p.label} ${p.page} ${p.position} ${p.id} ${p.type}`.toLowerCase().includes(t)));
  const groups = [...new Set(rows.map((p) => p.page))];
  return (
    <>
      <p className="tya-small tya-muted">Every place on the site where ads can appear, page by page. Switch a placement on, then choose how its ads rotate, how long full-screen ads last, how often they may show and on which pages. Click a placement for all its settings.</p>
      <label className="tya-searchbox" style={{ maxWidth: 420 }}><input type="search" placeholder="Find a placement…" aria-label="Find a placement" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {groups.map((g) => (
        <section key={g} className="tya-card">
          <div className="tya-card-head"><strong>{g}</strong><span className="tya-small tya-muted">{rows.filter((p) => p.page === g).length} placements</span></div>
          <div className="tya-promo-plist">
            {rows.filter((p) => p.page === g).map((p) => {
              const live = p.ads.filter((x) => x.status === "active").length;
              return (
                <div key={p.id} className="tya-promo-prow" data-on={p.config.enabled}>
                  <button className={`tya-switch${p.config.enabled ? " is-on" : ""}`} role="switch" aria-checked={p.config.enabled} aria-label={`${p.label}: ${p.config.enabled ? "on" : "off"}`} onClick={() => toggle(p)}><span aria-hidden="true" />{p.config.enabled ? "On" : "Off"}</button>
                  <button className="tya-promo-pmain" onClick={() => go(`promotions/placements/${p.id}`)}>
                    <strong>{p.label}</strong> <Badge>{PLACEMENT_TYPE_LABEL[p.type]}</Badge>
                    <small>{p.position}</small>
                    <small className="tya-mono">{p.id} · {p.config.rotation}{p.config.rotation === "stack" || p.config.rotation === "carousel" ? ` ×${p.config.maxAds}` : ""}{p.type === "interstitial" ? ` · ${p.config.seconds}s ${p.config.skippable ? `skip after ${p.config.skipAfter}s` : "unskippable"}` : ""}{p.config.capMinutes ? ` · once per ${p.config.capMinutes} min` : ""}</small>
                  </button>
                  <span className="tya-promo-pstats">
                    <span title="Active ads that can show here">{live} / {p.ads.length} ads</span>
                    <span title="Impressions, last 30 days">{fmtNum(p.stats30.impressions)} impr.</span>
                    <span title="Click rate, last 30 days">{ctr(p.stats30)}</span>
                  </span>
                  {p.config.enabled && live === 0 && <span className="tya-small" style={{ color: "var(--th-ribbon)" }}>On, but no active ad targets it</span>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {open && <PlacementDrawer p={open} allAds={r.data.allAds} onClose={() => go("promotions/placements")} onSaved={r.reload} />}
    </>
  );
}

const stripSaved = (c: PlacementConfig & { saved?: boolean }): PlacementConfig => {
  const { saved: _s, ...rest } = c;
  return rest;
};

function PlacementDrawer({ p, allAds, onClose, onSaved }: { p: PlacementRow; allAds: { _id: string; name: string; status: string }[]; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState<PlacementConfig>(() => stripSaved(p.config));
  const [saving, setSaving] = useState(false);
  useEffect(() => setC(stripSaved(p.config)), [p]);
  const set = (patch: Partial<PlacementConfig>) => setC((x) => ({ ...x, ...patch }));
  const def = placementById(p.id)!;
  const inter = def.type === "interstitial";
  const fixed = def.type === "sticky" || def.type === "floating" || def.type === "banner";
  const save = async () => {
    setSaving(true);
    const r = await api(`/api/admin/campaigns/placements/${p.id}`, { method: "PUT", body: c });
    setSaving(false);
    if (r.ok) { toast("Placement saved"); onSaved(); } else toast(r.data.message || "Failed", "error");
  };
  const reset = async () => {
    if (!(await confirmBox("Reset this placement?", "Its settings go back to the built-in defaults.", "Reset"))) return;
    const r = await api(`/api/admin/campaigns/placements/${p.id}`, { method: "DELETE" });
    if (r.ok) { toast("Reset"); onSaved(); }
  };
  const ROT: Record<string, string> = {
    weighted: "One ad — chosen by priority, then weight",
    random: "One ad — completely random",
    sequence: "One ad — in turn (each visit shows the next)",
    stack: "Several ads together, side by side",
    carousel: "Several ads rotating in the same spot",
  };
  return (
    <Drawer title={<span className="tya-row"><Megaphone size={17} /> {p.label}</span>} onClose={onClose} wide>
      <p className="tya-small tya-muted">{p.page} · {PLACEMENT_TYPE_LABEL[def.type]} · <span className="tya-mono">{p.id}</span><br />{p.position}</p>
      <div className="tya-form">
        <Toggle label="Show ads here" on={c.enabled} onChange={(v) => set({ enabled: v })} />
        <Select label="When several ads can show" value={c.rotation} onChange={(v) => set({ rotation: v as PlacementConfig["rotation"] })} options={ROTATIONS.filter((x) => !inter || (x !== "stack" && x !== "carousel")).map((x) => [x, ROT[x]] as [string, string])} />
        {(c.rotation === "stack" || c.rotation === "carousel") && (
          <div className="tya-form-row">
            <Num label="How many ads" value={c.maxAds} min={1} max={6} onChange={(n) => set({ maxAds: n })} />
            {c.rotation === "carousel" && <Num label="Seconds per ad" value={c.carouselSeconds} min={2} max={120} onChange={(n) => set({ carouselSeconds: n })} />}
          </div>
        )}
        {inter && (
          <>
            <Seconds value={c.seconds} onChange={(n) => set({ seconds: n, skipAfter: Math.min(c.skipAfter, n) })} />
            <Toggle label="Skippable" on={c.skippable} onChange={(v) => set({ skippable: v })} hint={c.skippable ? "Skip button unlocks after the time below" : "Visitors wait the full time"} />
            {c.skippable && <Num label="Skip unlocks after" suffix="seconds" value={c.skipAfter} min={0} max={c.seconds} onChange={(n) => set({ skipAfter: n })} />}
            <p className="tya-small tya-muted">An ad set to “its own timing” overrides these.</p>
          </>
        )}
        <Num label="Show again to the same visitor after" suffix="minutes, 0 = every time" value={c.capMinutes} min={0} max={10080} onChange={(n) => set({ capMinutes: n })} />
        {fixed && (
          <div className="tya-form-row">
            <Toggle label="Visitors can close it" on={c.closable} onChange={(v) => set({ closable: v })} />
            {def.type !== "banner" && <Num label="Appear after" suffix="seconds" value={c.delaySeconds} min={0} max={600} onChange={(n) => set({ delaySeconds: n })} />}
          </div>
        )}
        {(def.type === "inline" || def.type === "banner") && (
          <div className="tya-form-row">
            <Num label="Max width" suffix="px" value={c.maxWidth} min={200} max={1600} onChange={(n) => set({ maxWidth: n })} />
            <Select label="Align" value={c.align} onChange={(v) => set({ align: v as PlacementConfig["align"] })} options={TEXT_ALIGNS.map((x) => [x, x] as [string, string])} />
          </div>
        )}
        <div className="tya-form-row">
          <label className="tya-field">Only on these pages (one per line, empty = {def.global ? "every page" : def.paths.join(", ")})<textarea rows={3} value={c.pagesInclude.join("\n")} onChange={(e) => set({ pagesInclude: lines(e.target.value) })} placeholder={def.global ? "/exams/**\n/games/**" : ""} /></label>
          <label className="tya-field">Never on these pages<textarea rows={3} value={c.pagesExclude.join("\n")} onChange={(e) => set({ pagesExclude: lines(e.target.value) })} placeholder="/user/**" /></label>
        </div>
        <div className="tya-field">
          Which ads
          <p className="tya-small tya-muted" style={{ margin: 0 }}>None ticked = every active ad that targets this placement (now: {p.ads.filter((x) => x.status === "active").map((x) => x.name).join(", ") || "none"}). Tick ads to show only those here.</p>
          <ul className="tya-checks">
            {allAds.map((ad) => (
              <li key={ad._id}>
                <input type="checkbox" checked={c.campaignIds.includes(ad._id)} onChange={() => set({ campaignIds: c.campaignIds.includes(ad._id) ? c.campaignIds.filter((x) => x !== ad._id) : [...c.campaignIds, ad._id] })} aria-label={ad.name} />
                <span>{ad.name}</span>
                <Badge tone={STATUS_TONE[ad.status as keyof typeof STATUS_TONE]}>{ad.status}</Badge>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="tya-row" style={{ justifyContent: "space-between", marginTop: "1rem" }}>
        <button className="th-btn th-btn-ghost" onClick={reset} disabled={!p.config.saved}><RotateCcw size={14} /> Reset to defaults</button>
        <span className="tya-row"><button className="th-btn" onClick={onClose}>Close</button><button className="th-btn th-btn-primary" disabled={saving} onClick={save}><Save size={15} /> {saving ? "Saving…" : "Save placement"}</button></span>
      </div>
    </Drawer>
  );
}

// ── settings ──────────────────────────────────────────────────────────────────────────────────────────
function SettingsTab({ state }: { state: ReturnType<typeof useLoad<SettingsResp>> }) {
  const [s, setS] = useState<AdSettings | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (state.data) setS(state.data.settings); }, [state.data]);
  if (state.error) return <ErrorNote error={state.error} retry={state.reload} />;
  if (!s || !state.data) return <Loading />;
  const set = (patch: Partial<AdSettings>) => setS({ ...s, ...patch });
  const save = async () => {
    setSaving(true);
    const r = await api("/api/admin/campaigns/settings", { method: "PUT", body: s });
    setSaving(false);
    if (r.ok) { toast("Settings saved"); state.reload(); } else toast(r.data.message || "Failed", "error");
  };
  return (
    <section className="tya-card" style={{ maxWidth: 820 }}>
      <div className="tya-form">
        <div className="tya-note">
          Build switch <code>NEXT_PUBLIC_ENABLE_ADS</code>: {state.data.buildEnabled ? <Badge tone="green">on</Badge> : <Badge tone="red">off — rebuild with it set to true</Badge>} · Uploads: {state.data.uploads ? <Badge tone="green">Cloudinary ready</Badge> : <Badge>paste addresses (Cloudinary not set)</Badge>}
        </div>
        <Toggle label="Show ads" on={s.enabled} onChange={(v) => set({ enabled: v })} hint="Master switch for the whole site — takes effect within 30 seconds, no rebuild" />
        <Toggle label="Show ads to signed-in free members" on={s.showToMembers} onChange={(v) => set({ showToMembers: v })} hint="Pro and Ad-free members never see ads" />
        <Toggle label="Count impressions and clicks" on={s.trackStats} onChange={(v) => set({ trackStats: v })} hint="Only daily totals per ad and placement — no visitor data" />
        <div className="tya-form-row">
          <label className="tya-field">Label above ads<input value={s.label} maxLength={30} onChange={(e) => set({ label: e.target.value })} /></label>
          <label className="tya-field">utm_source for ad links<input value={s.utmSource} maxLength={60} onChange={(e) => set({ utmSource: e.target.value })} placeholder={state.data.defaultSource} /></label>
        </div>
        <div className="tya-form-row">
          <Num label="Full-screen ads per visitor per hour" suffix="0 = no limit" value={s.maxInterstitialsPerHour} min={0} max={60} onChange={(n) => set({ maxInterstitialsPerHour: n })} />
          <Num label="Seconds between two full-screen ads" value={s.interstitialGapSeconds} min={0} max={86400} onChange={(n) => set({ interstitialGapSeconds: n })} />
        </div>
        <label className="tya-field">Never show any ad on these pages (one per line)<textarea rows={4} value={s.hidePaths.join("\n")} onChange={(e) => set({ hidePaths: lines(e.target.value) })} placeholder={"/user/subscription\n/privacy"} /></label>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn th-btn-primary" disabled={saving} onClick={save}><Save size={15} /> {saving ? "Saving…" : "Save settings"}</button></div>
      </div>
    </section>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  {
    id: "promotions", label: "Advertising", group: "Growth", order: 10, icon: Megaphone,
    description: "Ads: images, videos, text; design, timing, skippable; placements on every page; schedule, caps, stats.",
    keywords: ["ads", "advertising", "advert", "banner", "interstitial", "sponsored", "campaign", "placement", "video"],
    tabs: TABS,
    render: (ctx) => <PromotionsPage ctx={ctx} />,
  },
];
