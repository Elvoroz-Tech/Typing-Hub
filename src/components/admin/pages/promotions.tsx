"use client";

/**
 * Admin → Advertising (v2.10.0). File named "promotions" and API under /api/admin/campaigns on purpose: ad blockers
 * block files and addresses containing "ads"/"advertising", which would break this page for an admin who uses one.
 *
 * Tabs: Overview (impressions, clicks, CTR, per day / ad / placement) · Ads (create, edit with live preview,
 * duplicate, pause, delete) · Placements (every place on the site; on/off, rotation, timing, caps, pages, pinned ads)
 * · Settings (master switch, label, members, interstitial limits, hidden pages, counters).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Megaphone, Plus, Copy, Trash2, Eye, Film, Type, RotateCcw, Save, AlertTriangle, MousePointerClick, BarChart3, SkipForward, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast, confirmBox } from "@/lib/client/alerts";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL, placementById, type PlacementDef } from "@/data/adPlacements";
import {
  adCampaignSchema, TEXT_ALIGNS, ROTATIONS, DURATION_PRESETS,
  type AdSettings, type PlacementConfig,
} from "@/lib/shared/ads/schema";
import { AdStudio, type Draft } from "./promotions-studio";
import { PageHeader, DataTable, FilterBar, Select, useList, useLoad, Drawer, Badge, Chips, Kpi, Bars, ErrorNote, Loading, fmtNum, fmtDateTime, type Column } from "../ui";
import type { AdminCtx, AdminSection } from "../types";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "ads", label: "Ads" },
  { id: "placements", label: "Placements" },
  { id: "settings", label: "Settings" },
];

type Stats = { impressions: number; clicks: number; skips: number; completes: number };
type AdRow = Draft & { _id: string; valid: boolean; updatedAt: string; createdAt: string; seedKey: string | null; stats: Stats };
interface SettingsResp { settings: AdSettings; buildEnabled: boolean; uploads: boolean; defaultSource: string }

const ctr = (s: { impressions: number; clicks: number }) => (s.impressions ? `${((s.clicks / s.impressions) * 100).toFixed(2)}%` : "—");
const newDraft = (): Draft => {
  const a = adCampaignSchema.parse({ name: "New ad", title: "Your headline here", body: "A short line about the offer.", cta: "Learn more" });
  return { ...a, schedule: { ...a.schedule, startAt: null, endAt: null } };
};
const lines = (v: string) => v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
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
      {editing && <AdStudio draft={editing} uploads={!!s?.uploads} source={s?.defaultSource || "site"} label={s?.settings.label || "Sponsored"} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setReload((n) => n + 1); }} />}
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
    {
      key: "tm", label: "Full-screen timing", render: (a) => a.timing?.mode === "custom"
        ? <span className="tya-small tya-nowrap">{a.timing.seconds}s · {a.timing.skippable ? `skip after ${Math.min(a.timing.skipAfter, a.timing.seconds)}s` : <strong>can’t skip</strong>}</span>
        : <span className="tya-small tya-muted">per placement</span>,
    },
    { key: "lk", label: "Click", render: (a) => <span className="tya-small">{!a.link?.url ? "—" : a.link.clickArea === "button" ? "Button only" : "Whole ad"}</span> },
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
                  {p.type === "interstitial" && <QuickTiming p={p} onSaved={r.reload} />}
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

/** Length / skippable / skip-after right on a full-screen placement's row — saved as soon as it changes. */
function QuickTiming({ p, onSaved }: { p: PlacementRow; onSaved: () => void }) {
  const c = p.config;
  const save = async (patch: Partial<PlacementConfig>) => {
    const next = { ...stripSaved(c), ...patch };
    next.skipAfter = Math.min(next.skipAfter, next.seconds);
    const r = await api(`/api/admin/campaigns/placements/${p.id}`, { method: "PUT", body: next });
    if (r.ok) { toast("Timing saved"); onSaved(); } else toast(r.data.message || "Failed", "error");
  };
  const lengths = [...new Set([...DURATION_PRESETS, c.seconds])].sort((x, y) => x - y);
  return (
    <div className="tya-promo-quick" onClick={(e) => e.stopPropagation()}>
      <label>Length
        <select value={c.seconds} onChange={(e) => save({ seconds: Number(e.target.value) })}>{lengths.map((n) => <option key={n} value={n}>{n} s</option>)}</select>
      </label>
      <div className="tya-promo-quick-seg" role="group" aria-label="Skippable">
        <button type="button" aria-pressed={c.skippable} onClick={() => !c.skippable && save({ skippable: true, skipAfter: Math.min(c.skipAfter || 3, c.seconds) })}>Skippable</button>
        <button type="button" aria-pressed={!c.skippable} onClick={() => c.skippable && save({ skippable: false })}>Can’t skip</button>
      </div>
      {c.skippable && (
        <label>Skip after
          <select value={Math.min(c.skipAfter, c.seconds)} onChange={(e) => save({ skipAfter: Number(e.target.value) })}>{Array.from({ length: c.seconds + 1 }, (_, n) => <option key={n} value={n}>{n} s</option>)}</select>
        </label>
      )}
      <label>Show again after
        <select value={c.capMinutes} onChange={(e) => save({ capMinutes: Number(e.target.value) })}>{[...new Set([0, 5, 10, 15, 20, 30, 60, 120, 240, 1440, c.capMinutes])].sort((x, y) => x - y).map((n) => <option key={n} value={n}>{n === 0 ? "every time" : n < 60 ? `${n} min` : `${n / 60} h`}</option>)}</select>
      </label>
    </div>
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
  const fixed = def.type === "sticky" || def.type === "floating" || def.type === "banner" || def.type === "rail";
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
        <div className="tya-form-row">
          <Num label="Most ads on one page" suffix="0 = no limit" value={s.maxPerPage} min={0} max={20} onChange={(n) => set({ maxPerPage: n })} />
          <Toggle label="Same ad only once per page" on={s.oncePerPage} onChange={(v) => set({ oncePerPage: v })} hint="Another ad (or nothing) fills the other places on that page" />
        </div>
        <p className="tya-small tya-muted" style={{ margin: 0 }}>Keeps pages usable: slots higher on the page are filled first; full-screen ads don&apos;t count. Side rails count only on wide screens where they show.</p>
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
