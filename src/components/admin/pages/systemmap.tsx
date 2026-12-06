"use client";

/**
 * System map (v2.10.0): one place that lists EVERYTHING the system has — admin sections, public pages (with the
 * dynamic ones expanded), feature switches and their state, ad placements, API endpoints and data collections.
 * Built from the same registry as the navbar, so it is always complete and never edited by hand.
 */
import { useMemo, useState } from "react";
import { Map as MapIcon, ExternalLink, Search } from "lucide-react";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL } from "@/data/adPlacements";
import { API_ENDPOINTS, DATA_MODELS, SITE_PAGES, SYSTEM_FILES, ADMIN_SECTION_SOURCES } from "@/generated/system-map";
import { PageHeader, Badge, Kpi } from "../ui";
import { adminSections as listSections, featureRows } from "../registry";
import type { AdminCtx, AdminSection } from "../types";

const TABS = [
  { id: "admin", label: "Admin sections" },
  { id: "pages", label: "Site pages" },
  { id: "features", label: "Features" },
  { id: "placements", label: "Ad placements" },
  { id: "api", label: "API endpoints" },
  { id: "data", label: "Data" },
];

function SystemMapPage({ ctx }: { ctx: AdminCtx }) {
  const tab = TABS.some((t) => t.id === ctx.sub[0]) ? ctx.sub[0] : "admin";
  const [q, setQ] = useState("");
  const sections = useMemo(() => listSections(), []);
  const hiddenSections = useMemo(() => ADMIN_SECTION_SOURCES.flatMap((s) => s.sections.map((x) => ({ ...x, file: s.file }))).filter((s) => s.when && !s.when()), []);
  const feats = useMemo(() => featureRows(), []);
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...v: (string | undefined)[]) => !terms.length || terms.every((t) => v.join(" ").toLowerCase().includes(t));
  const fileOf = (s: AdminSection) => ADMIN_SECTION_SOURCES.find((x) => x.sections.includes(s))?.file || "";

  return (
    <>
      <PageHeader title="System map" sub="Everything this site has, found automatically from the code — admin sections, pages, features, ad placements, API endpoints and data. New things appear here (and in the navbar) on the next deploy." />
      <div className="tya-kpis">
        <Kpi label="Admin sections" value={sections.length} sub={hiddenSections.length ? `${hiddenSections.length} hidden by a switched-off feature` : undefined} />
        <Kpi label="Site pages" value={SITE_PAGES.filter((p) => p.category !== "Admin").length} sub={`${SITE_PAGES.filter((p) => p.dynamic).length} dynamic · ${SYSTEM_FILES.length} SEO files`} />
        <Kpi label="Features on" value={`${feats.filter((f) => f.on).length} / ${feats.length}`} />
        <Kpi label="Ad placements" value={AD_PLACEMENTS.length} />
        <Kpi label="API endpoints" value={API_ENDPOINTS.length} />
        <Kpi label="Data collections" value={DATA_MODELS.length} />
      </div>
      <div className="tya-tabs" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" className="tya-tab" aria-selected={tab === t.id} onClick={() => ctx.go(`system-map/${t.id}`)}>{t.label}</button>)}
      </div>
      <label className="tya-searchbox" style={{ maxWidth: 420 }}>
        <Search size={16} aria-hidden="true" />
        <input type="search" placeholder="Filter this list…" aria-label="Filter" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className="tya-table-card">
        <div className="tya-table-scroll">
          {tab === "admin" && (
            <table className="tya-table">
              <thead><tr><th>Section</th><th>Group</th><th>What it does</th><th>Address</th><th>Source file</th></tr></thead>
              <tbody>
                {sections.filter((s) => hit(s.label, s.group, s.description, s.id, ...(s.keywords || []))).map((s) => (
                  <tr key={s.id} className="tya-row-click" onClick={() => ctx.go(s.id)}>
                    <td><span className="tya-row"><s.icon size={15} /> <strong>{s.label}</strong></span>{s.tabs?.length ? <div className="tya-small tya-muted">{s.tabs.map((t) => t.label).join(" · ")}</div> : null}</td>
                    <td>{s.group}</td>
                    <td className="tya-small">{s.description}</td>
                    <td className="tya-mono tya-small">#{s.id}</td>
                    <td className="tya-mono tya-small tya-muted">{fileOf(s)}</td>
                  </tr>
                ))}
                {hiddenSections.filter((s) => hit(s.label, s.group, s.description)).map((s) => (
                  <tr key={`h-${s.id}`}>
                    <td><span className="tya-row tya-muted"><s.icon size={15} /> {s.label}</span></td>
                    <td className="tya-muted">{s.group}</td>
                    <td className="tya-small tya-muted">{s.description}</td>
                    <td><Badge>hidden — feature off</Badge></td>
                    <td className="tya-mono tya-small tya-muted">{s.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "pages" && (
            <table className="tya-table">
              <thead><tr><th>Page</th><th>Address</th><th>Category</th><th>Source file</th></tr></thead>
              <tbody>
                {SITE_PAGES.filter((p) => hit(p.title, p.path, p.category, p.file)).map((p) => (
                  <tr key={p.path}>
                    <td><strong>{p.title}</strong> {p.dynamic && <Badge tone="blue">dynamic</Badge>}</td>
                    <td className="tya-mono tya-small">{p.dynamic ? p.path : <a href={p.path} target="_blank" rel="noopener">{p.path} <ExternalLink size={11} /></a>}</td>
                    <td>{p.category}</td>
                    <td className="tya-mono tya-small tya-muted">{p.file}</td>
                  </tr>
                ))}
                {SYSTEM_FILES.filter((f) => hit(f.path, f.file, "seo")).map((f) => (
                  <tr key={f.path}>
                    <td><strong>{f.path}</strong> <Badge>SEO / system file</Badge></td>
                    <td className="tya-mono tya-small"><a href={f.path} target="_blank" rel="noopener">{f.path} <ExternalLink size={11} /></a></td>
                    <td>SEO & system files</td>
                    <td className="tya-mono tya-small tya-muted">{f.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "features" && (
            <table className="tya-table">
              <thead><tr><th>Feature</th><th>State</th><th>Switch</th><th>What it controls</th></tr></thead>
              <tbody>
                {feats.filter((f) => hit(f.label, f.key, f.env, f.note)).map((f) => (
                  <tr key={f.key} className={f.section ? "tya-row-click" : undefined} onClick={f.section ? () => ctx.go(f.section!) : undefined}>
                    <td><strong>{f.label}</strong></td>
                    <td>{f.on ? <Badge tone="green">on</Badge> : <Badge>off</Badge>}</td>
                    <td className="tya-mono tya-small">{f.env}</td>
                    <td className="tya-small">{f.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "placements" && (
            <table className="tya-table">
              <thead><tr><th>Placement</th><th>Page</th><th>Type</th><th>Exact position</th><th>Id</th></tr></thead>
              <tbody>
                {AD_PLACEMENTS.filter((p) => hit(p.label, p.page, p.position, p.id, p.type)).map((p) => (
                  <tr key={p.id} className="tya-row-click" onClick={() => ctx.go(`promotions/placements/${p.id}`)}>
                    <td><strong>{p.label}</strong></td>
                    <td>{p.page}</td>
                    <td><Badge>{PLACEMENT_TYPE_LABEL[p.type]}</Badge></td>
                    <td className="tya-small">{p.position}</td>
                    <td className="tya-mono tya-small">{p.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "api" && (
            <table className="tya-table">
              <thead><tr><th>Endpoint</th><th>Methods</th><th>Area</th><th>Notes</th></tr></thead>
              <tbody>
                {API_ENDPOINTS.filter((a) => hit(a.path, a.area, a.methods.join(" "), a.note)).map((a) => (
                  <tr key={a.path}>
                    <td className="tya-mono tya-small"><strong>{a.path}</strong></td>
                    <td>{a.methods.map((m) => <Badge key={m} tone={m === "GET" ? "blue" : m === "DELETE" ? "red" : "amber"}>{m}</Badge>)}</td>
                    <td>{a.area}</td>
                    <td className="tya-small tya-muted">{a.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "data" && (
            <table className="tya-table">
              <thead><tr><th>Collection (model)</th><th>What it stores</th><th>Source file</th></tr></thead>
              <tbody>
                {DATA_MODELS.filter((m) => hit(m.name, m.note)).map((m) => (
                  <tr key={m.name}>
                    <td><strong>{m.name}</strong></td>
                    <td className="tya-small">{m.note}</td>
                    <td className="tya-mono tya-small tya-muted">{m.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  {
    id: "system-map", label: "System map", group: "System", order: 10, icon: MapIcon,
    description: "Everything the site has: admin sections, pages, features, ad placements, API endpoints, data.",
    keywords: ["sitemap", "routes", "pages", "api", "features", "overview", "inventory"],
    tabs: TABS,
    render: (ctx) => <SystemMapPage ctx={ctx} />,
  },
];
