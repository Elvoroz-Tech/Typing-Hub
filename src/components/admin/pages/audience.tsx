"use client";

/**
 * Admin → Visitors (v2.10.0): our own first-party visitor analytics, separate from Cloudflare.
 * Unique vs new vs returning visitors, visits, page views, time on site, members vs guests, pages, sources, countries,
 * devices, live now, every visitor's journey — and bots kept out (shown apart). File named "audience" and API under
 * /api/admin/audience so privacy blocklists ("analytics", "track") never break the admin.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Users, UserPlus, Repeat, Eye, MousePointer2, Clock, LogOut as Exit, Radio, Bot, Globe2, Monitor, Smartphone, Tablet, UserCheck, ExternalLink, Save } from "lucide-react";
import { api } from "@/lib/client/api";
import { toast } from "@/lib/client/alerts";
import { PageHeader, DataTable, FilterBar, Select, DateRange, useList, useLoad, Drawer, Badge, Chips, Kpi, Bars, ErrorNote, Loading, fmtNum, fmtDateTime, type Column } from "../ui";
import { UserDrawer } from "./people";
import type { AdminCtx, AdminSection } from "../types";
import { VISIT_CHECKS, VIEW_OUTCOMES, type VisitCheckKey, type VisitSettings } from "@/lib/shared/visitors";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "visitors", label: "All visitors" },
  { id: "pages", label: "Pages" },
  { id: "sources", label: "Sources" },
  { id: "places", label: "Places & devices" },
  { id: "live", label: "Live now" },
  { id: "bots", label: "Bots (excluded)" },
  { id: "settings", label: "Settings" },
];

type K = { key: string; visits: number; uniques: number };
interface Kpis { uniques: number; newVisitors: number; returning: number; visits: number; repeatVisits: number; pageviews: number; pagesPerVisit: number; avgVisitMs: number; bounceRate: number; memberVisitors: number; guestVisitors: number; activeMembers: number; signups: number; membersTotal: number; botHits: number }
interface Report {
  range: { from: string; to: string; days: number };
  kpis: Kpis; prev: Kpis;
  series: { day: string; uniques: number; newVisitors: number; returning: number; visits: number; pageviews: number }[];
  pages: { path: string; title: string; views: number; uniques: number; avgMs: number }[];
  entries: K[]; exits: K[]; sources: K[]; referrers: (K & { type: string })[];
  campaigns: { source: string; medium: string; campaign: string; visits: number; uniques: number }[];
  countries: K[]; cities: K[]; devices: K[]; browsers: K[]; os: K[]; langs: K[]; screens: K[];
  hours: number[]; weekdays: { key: string; visits: number }[]; frequency: { key: string; visitors: number }[]; bots: { key: string; hits: number }[];
  checks?: { totals: Record<VisitCheckKey, number>; since: string | null };
}

export const fmtDur = (ms: number) => {
  if (!ms) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
const flag = (cc: string) => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🌐");
const DeviceIcon = ({ d }: { d: string }) => (d === "mobile" ? <Smartphone size={14} /> : d === "tablet" ? <Tablet size={14} /> : <Monitor size={14} />);

function delta(now: number, prev: number, invert = false) {
  if (!prev && !now) return null;
  if (!prev) return <span className="tya-delta tya-delta-up">new</span>;
  const pct = ((now - prev) / prev) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  return <span className={`tya-delta ${good ? "tya-delta-up" : "tya-delta-down"}`}>{up ? "▲" : "▼"} {Math.abs(pct).toFixed(pct > -10 && pct < 10 ? 1 : 0)}%</span>;
}

// ── page ──────────────────────────────────────────────────────────────────────────────────────────────
function AudiencePage({ ctx }: { ctx: AdminCtx }) {
  const tab = TABS.some((t) => t.id === ctx.sub[0]) ? ctx.sub[0] : "overview";
  const [range, setRange] = useState<{ days: string; from: string; to: string }>({ days: "30", from: "", to: "" });
  const q = range.from && range.to ? `from=${range.from}&to=${range.to}` : `days=${range.days}`;
  const reportTabs = ["overview", "pages", "sources", "places", "bots"];
  const report = useLoad<Report>(reportTabs.includes(tab) ? `/api/admin/audience/report?${q}` : null, [q, tab]);

  return (
    <>
      <PageHeader title="Visitors" sub="Your own visitor numbers — real people only (bots are kept out and shown separately). Unique, new and returning visitors, members, pages, sources and every visitor's journey." />
      <div className="tya-tabs" role="tablist">
        {TABS.map((t) => <button key={t.id} role="tab" className="tya-tab" aria-selected={tab === t.id} onClick={() => ctx.go(`visitors/${t.id}`)}>{t.label}</button>)}
      </div>
      {reportTabs.includes(tab) && (
        <div className="tya-row" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
          <Chips value={range.from ? "" : range.days} onChange={(v) => setRange({ days: v, from: "", to: "" })} options={[["1", "Today"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "1 year"]]} />
          <label className="tya-row tya-small">From <input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value, to: range.to || e.target.value })} /></label>
          <label className="tya-row tya-small">to <input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
          {report.data && <span className="tya-small tya-muted">India time · compared with the {report.data.range.days} day{report.data.range.days === 1 ? "" : "s"} before</span>}
        </div>
      )}
      {reportTabs.includes(tab) && <ErrorNote error={report.error} retry={report.reload} />}
      {reportTabs.includes(tab) && !report.data && report.loading && <Loading />}
      {tab === "overview" && report.data && <OverviewTab r={report.data} go={ctx.go} />}
      {tab === "pages" && report.data && <PagesTab r={report.data} />}
      {tab === "sources" && report.data && <SourcesTab r={report.data} />}
      {tab === "places" && report.data && <PlacesTab r={report.data} />}
      {tab === "bots" && report.data && <BotsTab r={report.data} />}
      {tab === "visitors" && <VisitorsTab />}
      {tab === "live" && <LiveTab />}
      {tab === "settings" && <SettingsTab />}
    </>
  );
}

// ── overview ──────────────────────────────────────────────────────────────────────────────────────────
function OverviewTab({ r, go }: { r: Report; go: (t: string) => void }) {
  const k = r.kpis;
  const p = r.prev;
  return (
    <>
      <div className="tya-kpis">
        <Kpi label="Unique visitors" value={fmtNum(k.uniques)} icon={<Users size={16} />} sub={<>{delta(k.uniques, p.uniques)} different people (browsers)</>} />
        <Kpi label="New visitors" value={fmtNum(k.newVisitors)} icon={<UserPlus size={16} />} sub={<>{delta(k.newVisitors, p.newVisitors)} first time ever</>} tone="green" />
        <Kpi label="Returning visitors" value={fmtNum(k.returning)} icon={<Repeat size={16} />} sub={<>{delta(k.returning, p.returning)} had been here before</>} />
        <Kpi label="Visits" value={fmtNum(k.visits)} icon={<MousePointer2 size={16} />} sub={<>{delta(k.visits, p.visits)} {fmtNum(k.repeatVisits)} were repeat visits</>} />
        <Kpi label="Page views" value={fmtNum(k.pageviews)} icon={<Eye size={16} />} sub={<>{delta(k.pageviews, p.pageviews)} {k.pagesPerVisit} pages per visit</>} />
        <Kpi label="Average visit" value={fmtDur(k.avgVisitMs)} icon={<Clock size={16} />} sub={delta(k.avgVisitMs, p.avgVisitMs)} />
        <Kpi label="Bounce rate" value={`${k.bounceRate}%`} icon={<Exit size={16} />} sub={<>{delta(k.bounceRate, p.bounceRate, true)} left after one page</>} />
        <Kpi label="Members" value={fmtNum(k.memberVisitors)} icon={<UserCheck size={16} />} sub={<>signed-in visitors · {fmtNum(k.guestVisitors)} guests · {fmtNum(k.signups)} new sign-ups · {fmtNum(k.membersTotal)} members in total</>} />
      </div>

      <section className="tya-card">
        <div className="tya-card-head">
          <strong>Unique visitors per day</strong>
          <span className="tya-row tya-small"><span className="tya-key tya-key-new" /> new <span className="tya-key tya-key-ret" /> returning</span>
        </div>
        <StackBars points={r.series.map((d) => ({ label: d.day.slice(5), a: d.newVisitors, b: d.returning, title: `${d.day}: ${d.uniques} visitors (${d.newVisitors} new, ${d.returning} returning) · ${d.visits} visits · ${d.pageviews} page views` }))} />
      </section>

      <div className="tya-grid-2">
        <section className="tya-card">
          <div className="tya-card-head"><strong>Page views per day</strong></div>
          <Bars points={r.series.map((d) => ({ label: d.day.slice(5), value: d.pageviews }))} format={(v) => `${fmtNum(v)} page views`} />
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>How often do they come?</strong><span className="tya-small tya-muted">visitors in this period, by all their visits</span></div>
          <ShareList rows={r.frequency.map((f) => ({ key: f.key, n: f.visitors }))} unit="visitors" />
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>Busiest hours</strong><span className="tya-small tya-muted">visits by hour, India time</span></div>
          <Bars points={r.hours.map((n, h) => ({ label: `${h}:00`, value: n }))} format={(v) => `${fmtNum(v)} visits`} />
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>Busiest days</strong></div>
          <ShareList rows={r.weekdays.map((w) => ({ key: w.key, n: w.visits }))} unit="visits" />
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>Top pages</strong><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("visitors/pages")}>All pages</button></div>
          <ShareList rows={r.pages.slice(0, 8).map((x) => ({ key: x.path, n: x.views }))} unit="views" />
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>Where they come from</strong><button className="th-btn th-btn-sm th-btn-ghost" onClick={() => go("visitors/sources")}>Details</button></div>
          <ShareList rows={r.sources.map((x) => ({ key: x.key, n: x.visits }))} unit="visits" />
        </section>
      </div>
      {r.checks && <CountingCheck c={r.checks} pageviews={k.pageviews} />}
      {k.botHits > 0 && <p className="tya-small tya-muted"><Bot size={13} /> {fmtNum(k.botHits)} bot page loads were kept out of these numbers — see <a href="#visitors/bots">Bots</a>.</p>}
    </>
  );
}

/**
 * Counting check (v2.11.0): every page load the counter received in this period and what happened to it. Answers
 * "why does Cloudflare show more?" with numbers instead of guesses.
 */
const CHECK_HELP: Partial<Record<VisitCheckKey, string>> = {
  counted: "Page views by real visitors — these are the numbers on this page.",
  bot: "Crawlers and automated browsers that ran the page (Google, AI bots, SEO tools …). Cloudflare counts some of these.",
  admin: "Browsers signed in to this admin panel — you and other admins testing the site. Cloudflare counts these.",
  ignored: "Pages listed under Settings → pages never counted.",
  off: "Counting was switched off in Settings.",
  limited: "More than 120 page loads a minute from one network — usually a bot or a script.",
  invalid: "Beacons with broken data (very old browsers or tampering).",
  foreign: "Beacons sent from another website — never counted.",
  error: "The database didn't answer in time. If this is high, check the server logs.",
};
function CountingCheck({ c, pageviews }: { c: NonNullable<Report["checks"]>; pageviews: number }) {
  const t = c.totals;
  const received = VIEW_OUTCOMES.reduce((n, k) => n + (t[k] || 0), 0);
  const notCounted = received - (t.counted || 0);
  return (
    <section className="tya-card tya-check">
      <div className="tya-card-head">
        <strong>Counting check — every page load received</strong>
        <span className="tya-small tya-muted">{c.since ? `recorded since ${c.since}` : "starts with this update"}</span>
      </div>
      {received === 0 ? (
        <p className="tya-small tya-muted">Nothing recorded yet for this period. The check started with the v2.11.0 update; open the site in another browser (not signed in to the admin) and refresh this page.</p>
      ) : (
        <>
          <div className="tya-check-sum">
            <span><b>{fmtNum(received)}</b> page loads reached the counter</span>
            <span><b>{fmtNum(t.counted || 0)}</b> counted as real visitors</span>
            <span><b>{fmtNum(notCounted)}</b> kept out (below)</span>
          </div>
          <ul className="tya-check-list">
            {VIEW_OUTCOMES.filter((k) => (t[k] || 0) > 0 || k === "counted" || k === "bot" || k === "admin").map((k) => (
              <li key={k} className={`tya-check-${k}`}>
                <span className="tya-check-bar" style={{ width: `${received ? Math.max(2, ((t[k] || 0) / received) * 100) : 0}%` }} aria-hidden="true" />
                <span><strong>{VISIT_CHECKS[k]}</strong><small>{CHECK_HELP[k]}</small></span>
                <span className="tya-check-n">{fmtNum(t[k] || 0)}</span>
              </li>
            ))}
          </ul>
          {(t.noapp || 0) > 0 && <p className="tya-small tya-muted">{fmtNum(t.noapp)} counted page view{t.noapp === 1 ? "" : "s"} ended before the site&apos;s app had started (slow phone or old browser). Before v2.11.0 these visitors were not counted at all.</p>}
        </>
      )}
      <details className="tya-check-cf">
        <summary>Comparing with Cloudflare Web Analytics</summary>
        <ul>
          <li>Compare Cloudflare&apos;s <b>Page views</b> with <b>page loads reached the counter</b> above ({fmtNum(received)}), and its <b>Visits</b> with Visits here — not with <b>Unique visitors</b>. Cloudflare has no unique-visitor number; one person reading 10 pages is 10 page views there and 1 visitor here.</li>
          <li>Cloudflare counts <b>your own (admin) visits</b> and bots that run JavaScript; here they are kept out (rows above).</li>
          <li>Cloudflare uses UTC days; this page uses India days (5:30 h later), so a single day can differ.</li>
          <li>Ad blockers and Brave block Cloudflare&apos;s script more often than this counter, so Cloudflare can also show <i>fewer</i> real visitors.</li>
          <li>Real-visitor page views here: <b>{fmtNum(pageviews)}</b>.</li>
        </ul>
      </details>
    </section>
  );
}

function StackBars({ points }: { points: { label: string; a: number; b: number; title: string }[] }) {
  const max = Math.max(1, ...points.map((p) => p.a + p.b));
  if (!points.some((p) => p.a + p.b)) return <p className="tya-muted tya-small">No visitors in this period yet.</p>;
  return (
    <>
      <div className="tya-bars" role="img" aria-label="Unique visitors per day, new and returning">
        {points.map((p) => (
          <div key={p.label} className="tya-sbar" style={{ height: `${Math.max(3, ((p.a + p.b) / max) * 100)}%` }} title={p.title}>
            <span className="tya-sbar-ret" style={{ flex: p.b }} />
            <span className="tya-sbar-new" style={{ flex: p.a }} />
          </div>
        ))}
      </div>
      <div className="tya-bars-axis"><span>{points[0]?.label}</span><span>{points[points.length - 1]?.label}</span></div>
    </>
  );
}

function ShareList({ rows, unit, render }: { rows: { key: string; n: number; extra?: ReactNode }[]; unit: string; render?: (k: string) => ReactNode }) {
  const total = rows.reduce((s, r) => s + r.n, 0);
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length || !total) return <p className="tya-muted tya-small">No data yet.</p>;
  return (
    <ul className="tya-share">
      {rows.map((r) => (
        <li key={r.key} title={`${r.key}: ${fmtNum(r.n)} ${unit}`}>
          <span className="tya-share-bar" style={{ width: `${(r.n / max) * 100}%` }} />
          <span className="tya-share-key">{render ? render(r.key) : r.key}</span>
          {r.extra}
          <span className="tya-share-n">{fmtNum(r.n)} <small>{Math.round((r.n / total) * 100)}%</small></span>
        </li>
      ))}
    </ul>
  );
}

function KTable({ title, rows, label = "Name", render }: { title: string; rows: K[]; label?: string; render?: (k: string) => ReactNode }) {
  return (
    <section className="tya-card">
      <div className="tya-card-head"><strong>{title}</strong></div>
      {rows.length === 0 ? <p className="tya-muted tya-small">No data yet.</p> : (
        <div className="tya-table-scroll">
          <table className="tya-table">
            <thead><tr><th>{label}</th><th className="tya-right">Visits</th><th className="tya-right">Visitors</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.key}><td>{render ? render(r.key) : r.key}</td><td className="tya-right">{fmtNum(r.visits)}</td><td className="tya-right">{fmtNum(r.uniques)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ── pages / sources / places / bots ───────────────────────────────────────────────────────────────────
function PagesTab({ r }: { r: Report }) {
  const [q, setQ] = useState("");
  const rows = r.pages.filter((p) => !q || `${p.path} ${p.title}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <section className="tya-card">
        <div className="tya-card-head"><strong>Pages</strong><label className="tya-searchbox" style={{ maxWidth: 320 }}><input type="search" placeholder="Filter pages…" aria-label="Filter pages" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
        <div className="tya-table-scroll">
          <table className="tya-table">
            <thead><tr><th>Page</th><th className="tya-right">Views</th><th className="tya-right">Unique visitors</th><th className="tya-right">Avg. time on page</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.path}>
                  <td><a href={p.path} target="_blank" rel="noopener" className="tya-mono tya-small">{p.path} <ExternalLink size={11} /></a><div className="tya-small tya-muted">{p.title}</div></td>
                  <td className="tya-right">{fmtNum(p.views)}</td><td className="tya-right">{fmtNum(p.uniques)}</td><td className="tya-right">{fmtDur(p.avgMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <div className="tya-empty">No page views in this period.</div>}
        </div>
      </section>
      <div className="tya-grid-2">
        <KTable title="Entry pages (first page of a visit)" rows={r.entries} label="Page" />
        <KTable title="Exit pages (last page of a visit)" rows={r.exits} label="Page" />
      </div>
    </>
  );
}

function SourcesTab({ r }: { r: Report }) {
  return (
    <>
      <div className="tya-grid-2">
        <section className="tya-card">
          <div className="tya-card-head"><strong>Source types</strong></div>
          <ShareList rows={r.sources.map((x) => ({ key: x.key, n: x.visits }))} unit="visits" />
          <p className="tya-small tya-muted">Direct = typed address, bookmark, app or no referrer · AI assistants = ChatGPT, Perplexity, Gemini, Claude, Copilot … · Campaign = links with utm_source.</p>
        </section>
        <section className="tya-card">
          <div className="tya-card-head"><strong>Websites that sent visitors</strong></div>
          {r.referrers.length === 0 ? <p className="tya-muted tya-small">No referring sites yet.</p> : (
            <div className="tya-table-scroll"><table className="tya-table">
              <thead><tr><th>Site</th><th>Type</th><th className="tya-right">Visits</th><th className="tya-right">Visitors</th></tr></thead>
              <tbody>{r.referrers.map((x) => <tr key={x.key}><td>{x.key}</td><td><Badge>{x.type}</Badge></td><td className="tya-right">{fmtNum(x.visits)}</td><td className="tya-right">{fmtNum(x.uniques)}</td></tr>)}</tbody>
            </table></div>
          )}
        </section>
      </div>
      <section className="tya-card">
        <div className="tya-card-head"><strong>Campaigns (UTM tags)</strong></div>
        {r.campaigns.length === 0 ? <p className="tya-muted tya-small">No visits with utm_source yet. Add <code>?utm_source=whatsapp&amp;utm_campaign=diwali</code> to links you share to see them here.</p> : (
          <div className="tya-table-scroll"><table className="tya-table">
            <thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th className="tya-right">Visits</th><th className="tya-right">Visitors</th></tr></thead>
            <tbody>{r.campaigns.map((c, i) => <tr key={i}><td>{c.source}</td><td>{c.medium || "—"}</td><td>{c.campaign || "—"}</td><td className="tya-right">{fmtNum(c.visits)}</td><td className="tya-right">{fmtNum(c.uniques)}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}

function PlacesTab({ r }: { r: Report }) {
  return (
    <div className="tya-grid-2">
      <KTable title="Countries" rows={r.countries} label="Country" render={(k) => <span>{flag(k)} {k}</span>} />
      <KTable title="Cities" rows={r.cities} label="City" />
      <section className="tya-card">
        <div className="tya-card-head"><strong>Devices</strong></div>
        <ShareList rows={r.devices.map((x) => ({ key: x.key, n: x.uniques }))} unit="visitors" render={(k) => <span className="tya-row"><DeviceIcon d={k} /> {k}</span>} />
      </section>
      <section className="tya-card">
        <div className="tya-card-head"><strong>Browsers</strong></div>
        <ShareList rows={r.browsers.map((x) => ({ key: x.key, n: x.uniques }))} unit="visitors" />
      </section>
      <section className="tya-card">
        <div className="tya-card-head"><strong>Operating systems</strong></div>
        <ShareList rows={r.os.map((x) => ({ key: x.key, n: x.uniques }))} unit="visitors" />
      </section>
      <KTable title="Languages" rows={r.langs} label="Language" />
      <KTable title="Screen sizes" rows={r.screens} label="Screen" />
      <p className="tya-small tya-muted" style={{ gridColumn: "1 / -1" }}>Country comes from Cloudflare (CF-IPCountry). City appears when Cloudflare → Rules → Managed Transforms → “Add visitor location headers” is on. No IP address is stored.</p>
    </div>
  );
}

function BotsTab({ r }: { r: Report }) {
  return (
    <section className="tya-card">
      <div className="tya-card-head"><strong>Bots kept out of the visitor numbers</strong><span className="tya-small tya-muted">{fmtNum(r.kpis.botHits)} page loads</span></div>
      <ShareList rows={r.bots.map((b) => ({ key: b.key, n: b.hits }))} unit="page loads" />
      <p className="tya-small tya-muted">Recognised by their user agent (search engines, AI crawlers like GPTBot / ClaudeBot / PerplexityBot, SEO tools, link previews, uptime monitors, scripts, headless browsers) or by the browser saying it is automated. Crawlers that don’t run JavaScript never reach this counter at all — they appear only in Cloudflare.</p>
    </section>
  );
}

// ── visitors list + journey ───────────────────────────────────────────────────────────────────────────
interface Member { id: string; name: string; email: string }
interface VRow { _id: string; vid: string; firstSeen: string; lastSeen: string; visits: number; pageviews: number; totalTimeMs: number; country: string; city: string; device: string; browser: string; os: string; firstSource: string; firstSourceHost: string; firstLanding: string; lastPath: string; member: Member | null }

function VisitorsTab() {
  const list = useList<VRow>("/api/admin/audience/visitors", { sort: "lastSeen", dir: "desc" });
  const [open, setOpen] = useState<string | null>(null);
  const counts = (list.data?.counts || {}) as Record<string, number>;
  const chip = list.params.member === "yes" ? "members" : list.params.type || "";
  const cols: Column<VRow>[] = [
    {
      key: "who", label: "Visitor", render: (v) => (
        <span>
          {v.member ? <strong>{v.member.name}</strong> : <span className="tya-mono tya-small">Guest · {v.vid.slice(0, 8)}</span>}
          {v.member && <div className="tya-small tya-muted">{v.member.email}</div>}
        </span>
      ),
    },
    { key: "type", label: "Type", render: (v) => (v.visits > 1 ? <Badge tone="blue">returning</Badge> : <Badge tone="green">new</Badge>) },
    { key: "v", label: "Visits", sort: "visits", align: "right", render: (v) => fmtNum(v.visits) },
    { key: "pv", label: "Pages", sort: "pageviews", align: "right", render: (v) => fmtNum(v.pageviews) },
    { key: "t", label: "Time on site", sort: "totalTimeMs", align: "right", render: (v) => fmtDur(v.totalTimeMs) },
    { key: "where", label: "From", render: (v) => <span className="tya-small">{flag(v.country)} {v.city || v.country || "—"}</span> },
    { key: "dev", label: "Device", render: (v) => <span className="tya-small tya-row"><DeviceIcon d={v.device} /> {v.browser} · {v.os}</span> },
    { key: "src", label: "First came from", render: (v) => <span className="tya-small">{v.firstSource}{v.firstSourceHost ? ` · ${v.firstSourceHost}` : ""}</span> },
    { key: "fs", label: "First seen", sort: "firstSeen", render: (v) => <span className="tya-small tya-nowrap">{fmtDateTime(v.firstSeen)}</span> },
    { key: "ls", label: "Last seen", sort: "lastSeen", render: (v) => <span className="tya-small tya-nowrap">{fmtDateTime(v.lastSeen)}<div className="tya-muted tya-mono">{v.lastPath}</div></span> },
  ];
  return (
    <>
      <Chips
        value={chip}
        onChange={(v) => list.set(v === "members" ? { type: "", member: "yes" } : { type: v, member: "" })}
        options={[["", "All visitors", counts.all], ["new", "New (1 visit)", counts.new], ["returning", "Returning (2+ visits)", counts.returning], ["members", "Members", counts.members]]}
      />
      <FilterBar list={list} search="Member name or email, page, city, browser, visitor id…">
        <Select label="Signed in" value={list.params.member || ""} onChange={(v) => list.set({ member: v })} options={[["", "Any"], ["yes", "Members"], ["no", "Guests"]]} />
        <Select label="Device" value={list.params.device || ""} onChange={(v) => list.set({ device: v })} options={[["", "Any"], ["desktop", "Desktop"], ["tablet", "Tablet"], ["mobile", "Mobile"]]} />
        <Select label="First came from" value={list.params.source || ""} onChange={(v) => list.set({ source: v })} options={[["", "Any"], ...(["Direct", "Search", "Social", "AI assistants", "Other sites", "Campaign"].map((s) => [s, s]) as [string, string][])]} />
        <label className="tya-field">Country (2 letters)<input value={list.params.country || ""} maxLength={2} onChange={(e) => list.set({ country: e.target.value.toUpperCase() })} placeholder="IN" /></label>
        <label className="tya-field">Min visits<input type="number" min={0} value={list.params.minVisits || ""} onChange={(e) => list.set({ minVisits: e.target.value })} /></label>
        <DateRange label="First seen" list={list} name="first" />
        <DateRange label="Last seen" list={list} name="last" />
      </FilterBar>
      <DataTable list={list} columns={cols} onRow={(v) => setOpen(v.vid)} empty="No visitors recorded yet." />
      {open && <JourneyDrawer vid={open} onClose={() => setOpen(null)} />}
    </>
  );
}

interface Journey {
  visitor: VRow & { lang: string; tz: string; screen: string };
  visits: { sid: string; start: string; end: string; pages: number; entry: string; exit: string; isNew: boolean; source: string; sourceHost: string; utm: string; country: string; city: string; device: string; browser: string; os: string; member: Member | null; views: { path: string; title: string; at: string; durationMs: number }[] }[];
}

function JourneyDrawer({ vid, onClose }: { vid: string; onClose: () => void }) {
  const j = useLoad<Journey>(`/api/admin/audience/visitors/${vid}`);
  const [member, setMember] = useState<string | null>(null);
  const v = j.data?.visitor;
  return (
    <Drawer title={v?.member ? v.member.name : `Visitor ${vid.slice(0, 8)}`} onClose={onClose} wide>
      <ErrorNote error={j.error} retry={j.reload} />
      {!j.data && <Loading />}
      {v && j.data && (
        <>
          <dl className="tya-dl">
            <dt>Type</dt><dd>{v.visits > 1 ? <Badge tone="blue">returning — {v.visits} visits</Badge> : <Badge tone="green">new — first visit</Badge>}</dd>
            <dt>Member</dt><dd>{v.member ? <><strong>{v.member.name}</strong> · {v.member.email} <button className="th-btn th-btn-sm" onClick={() => setMember(v.member!.id)}>Open member</button></> : "Guest (not signed in)"}</dd>
            <dt>First seen</dt><dd>{fmtDateTime(v.firstSeen)} on <span className="tya-mono">{v.firstLanding}</span> · came from {v.firstSource}{v.firstSourceHost ? ` (${v.firstSourceHost})` : ""}</dd>
            <dt>Last seen</dt><dd>{fmtDateTime(v.lastSeen)} on <span className="tya-mono">{v.lastPath}</span></dd>
            <dt>Totals</dt><dd>{fmtNum(v.visits)} visits · {fmtNum(v.pageviews)} pages · {fmtDur(v.totalTimeMs)} on site</dd>
            <dt>Where</dt><dd>{flag(v.country)} {[v.city, v.country].filter(Boolean).join(", ") || "—"} · time zone {v.tz || "—"} · language {v.lang || "—"}</dd>
            <dt>Device</dt><dd className="tya-row"><DeviceIcon d={v.device} /> {v.device} · {v.browser} · {v.os} · screen {v.screen || "—"}</dd>
            <dt>Visitor id</dt><dd className="tya-mono tya-small">{v.vid}</dd>
          </dl>
          <h3 className="tya-small" style={{ margin: "1rem 0 0.5rem" }}>Visits (newest first)</h3>
          <ol className="tya-journey">
            {j.data.visits.map((s) => (
              <li key={s.sid}>
                <div className="tya-journey-head">
                  <strong>{fmtDateTime(s.start)}</strong>
                  <span className="tya-small tya-muted">{s.pages} page{s.pages === 1 ? "" : "s"} · {fmtDur(new Date(s.end).getTime() - new Date(s.start).getTime())} · {s.source}{s.sourceHost ? ` (${s.sourceHost})` : ""}{s.utm ? ` · ${s.utm}` : ""}{s.member ? ` · signed in as ${s.member.name}` : ""}</span>
                  {s.isNew && <Badge tone="green">first visit</Badge>}
                </div>
                <ul>
                  {s.views.map((p, i) => (
                    <li key={i}><span className="tya-small tya-muted tya-nowrap">{new Date(p.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span> <span className="tya-mono tya-small">{p.path}</span> <span className="tya-small tya-muted">{p.title}</span> <span className="tya-small">{fmtDur(p.durationMs)}</span></li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
      {member && <UserDrawer id={member} onClose={() => setMember(null)} />}
    </Drawer>
  );
}

// ── live ──────────────────────────────────────────────────────────────────────────────────────────────
interface LiveResp { count: number; visitors: { vid: string; path: string; since: string; last: string; pages: number; country: string; city: string; device: string; browser: string; source: string; sourceHost: string; isNew: boolean; member: Member | null }[] }

function LiveTab() {
  const live = useLoad<LiveResp>("/api/admin/audience/live");
  const [open, setOpen] = useState<string | null>(null);
  const { reload } = live;
  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === "visible" && reload(), 15000);
    return () => window.clearInterval(t);
  }, [reload]);
  return (
    <>
      <div className="tya-kpis"><Kpi label="On the site now" value={live.data ? fmtNum(live.data.count) : "…"} icon={<Radio size={16} />} sub="active in the last 5 minutes · refreshes every 15 s" tone="green" /></div>
      <ErrorNote error={live.error} retry={live.reload} />
      <section className="tya-card">
        {!live.data ? <Loading /> : live.data.visitors.length === 0 ? <p className="tya-muted tya-small">Nobody right now.</p> : (
          <div className="tya-table-scroll"><table className="tya-table">
            <thead><tr><th>Visitor</th><th>On page</th><th>Pages</th><th>From</th><th>Device</th><th>Came from</th><th>Last action</th></tr></thead>
            <tbody>
              {live.data.visitors.map((v) => (
                <tr key={v.vid} className="tya-row-click" onClick={() => setOpen(v.vid)}>
                  <td>{v.member ? <strong>{v.member.name}</strong> : <span className="tya-small">Guest</span>} {v.isNew && <Badge tone="green">new</Badge>}</td>
                  <td className="tya-mono tya-small">{v.path}</td>
                  <td>{v.pages}</td>
                  <td className="tya-small">{flag(v.country)} {v.city || v.country}</td>
                  <td className="tya-small tya-row"><DeviceIcon d={v.device} /> {v.browser}</td>
                  <td className="tya-small">{v.source}{v.sourceHost ? ` · ${v.sourceHost}` : ""}</td>
                  <td className="tya-small tya-nowrap">{new Date(v.last).toLocaleTimeString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
      {open && <JourneyDrawer vid={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// ── settings ──────────────────────────────────────────────────────────────────────────────────────────
function SettingsTab() {
  const r = useLoad<{ settings: VisitSettings }>("/api/admin/audience/settings");
  const [s, setS] = useState<VisitSettings | null>(null);
  const [ignore, setIgnore] = useState("");
  useEffect(() => { if (r.data) { setS(r.data.settings); setIgnore(r.data.settings.ignorePaths.join("\n")); } }, [r.data]);
  if (r.error) return <ErrorNote error={r.error} retry={r.reload} />;
  if (!s) return <Loading />;
  const save = async () => {
    const body = { ...s, ignorePaths: ignore.split(/\n+/).map((x) => x.trim()).filter(Boolean) };
    const res = await api("/api/admin/audience/settings", { method: "PUT", body });
    if (res.ok) { toast("Saved"); r.reload(); } else toast(res.data.message || "Failed", "error");
  };
  const sw = ({ on, label, hint, k }: { on: boolean; label: string; hint: string; k: keyof VisitSettings }) => (
    <div className="tya-promo-toggle">
      <button type="button" className={`tya-switch${on ? " is-on" : ""}`} role="switch" aria-checked={on} onClick={() => setS({ ...s, [k]: !on })}><span aria-hidden="true" />{on ? "On" : "Off"}</button>
      <span><strong>{label}</strong><small>{hint}</small></span>
    </div>
  );
  return (
    <section className="tya-card" style={{ maxWidth: 760 }}>
      <div className="tya-form">
        {sw({ k: "enabled", on: s.enabled, label: "Count visitors", hint: "Turn off to stop recording new visits (existing data stays)" })}
        {sw({ k: "excludeAdmins", on: s.excludeAdmins, label: "Don't count admins", hint: "Browsers signed in to this admin panel are not counted" })}
        <label className="tya-field">Pages never counted (one per line: /x, /x/*, /x/**)<textarea rows={4} value={ignore} onChange={(e) => setIgnore(e.target.value)} placeholder="/offline" /></label>
        <p className="tya-small tya-muted">
          How it counts: each browser gets a random id in its own storage, so <strong>unique</strong> = different browsers, <strong>new</strong> = first visit ever, <strong>returning</strong> = came before. A <strong>visit</strong> ends after 30 minutes without activity. Clearing browser data or a private window counts as a new visitor; one person on phone and laptop counts twice unless signed in. Data is kept 400 days (bot counts 180 days). No cookies and no IP addresses are stored.
        </p>
        <div className="tya-row" style={{ justifyContent: "flex-end" }}><button className="th-btn th-btn-primary" onClick={save}><Save size={15} /> Save</button></div>
      </div>
    </section>
  );
}

// ── navbar registry (auto-discovered, see ../types.ts) ─────────────────────────────────────────────────
export const adminSections: AdminSection[] = [
  {
    id: "visitors", label: "Visitors", group: "Insights", order: 10, icon: Globe2,
    description: "Your own visitor numbers: unique, new and returning visitors, visits, pages, sources, countries, devices, live now, journeys; bots kept out.",
    keywords: ["analytics", "traffic", "users", "unique", "returning", "pageviews", "audience", "live", "bots", "stats"],
    tabs: TABS,
    render: (ctx) => <AudiencePage ctx={ctx} />,
  },
];
