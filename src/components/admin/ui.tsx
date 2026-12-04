"use client";

/**
 * Admin UI kit (v2.8.0): one list hook + DataTable + Pager + filter fields + drawer/modal + KPI tiles, used by every
 * admin page so all lists behave the same: search, filters, sort by column, page size, first/prev/numbers/next/last,
 * "jump to page", "x–y of total", row selection for bulk actions.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, X, RotateCcw, Download, Search, SlidersHorizontal } from "lucide-react";
import { api, type ApiResult } from "@/lib/client/api";
import { codePrompt } from "@/lib/client/alerts";

// ── formatting ────────────────────────────────────────────────────────────────────────────────────────
export const fmtDate = (d?: string | Date | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
export const fmtDateTime = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
export const fmtMoney = (minor: number, currency: string) =>
  (minor / 100).toLocaleString(currency === "USD" ? "en-US" : "en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 });
export const fmtNum = (n?: number | null) => (n ?? 0).toLocaleString("en-IN");

/**
 * API call that may need the admin's 2FA code. Tries without a code first (the server allows it for 5 minutes after a
 * correct code); if the server asks, shows the code prompt and retries once with it.
 */
export async function adminCall<T = Record<string, unknown>>(
  path: string,
  opts: { method?: string; body?: Record<string, unknown> } = {},
  codeField = "code",
): Promise<ApiResult<T>> {
  let r = await api<T>(path, opts);
  for (let i = 0; i < 2 && !r.ok && (r.data.code === "STEP_UP_REQUIRED" || r.data.code === "STEP_UP_INVALID"); i++) {
    const code = await codePrompt(
      "Confirm with your 2FA code",
      r.data.code === "STEP_UP_INVALID"
        ? "That code didn't work or was already used — wait for the next code."
        : "This action needs the current code from your authenticator app. You won't be asked again for 5 minutes.",
    );
    if (!code) return r;
    r = await api<T>(path, { ...opts, body: { ...(opts.body || {}), [codeField]: code } });
  }
  return r;
}

// ── one-shot loads that never fail silently ───────────────────────────────────────────────────────────────
/**
 * Load one admin endpoint. Unlike `api(...).then(r => r.ok && set(...))`, a failure is KEPT and shown (ErrorNote) with
 * the server's message and HTTP status — a page never just stays blank or spins forever.
 */
export function useLoad<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!url);
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    const r = await api<T>(url);
    setLoading(false);
    if (r.ok) { setData(r.data); setError(""); } else setError(`${r.data.message || "Couldn't load"} (HTTP ${r.status || "offline"} · ${url.split("?")[0]})`);
  }, [url]);
  useEffect(() => { load(); }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, setData, error, loading, reload: load };
}

export function ErrorNote({ error, retry }: { error: string; retry?: () => void }) {
  if (!error) return null;
  return (
    <div className="tya-note tya-danger tya-row" role="alert" style={{ justifyContent: "space-between" }}>
      <span><strong>Couldn&apos;t load this.</strong> {error}</span>
      {retry && <button className="th-btn th-btn-sm" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div className="tya-empty" role="status"><div className="th-spinner" /><div className="tya-small" style={{ marginTop: "0.5rem" }}>{label}</div></div>;
}

// ── list state: filters, sort and page for one admin table ──────────────────────────────────────────────
export interface ListResult<T> { items: T[]; total: number; page: number; pages: number; limit: number }

export function useList<T>(endpoint: string, defaults: Record<string, string> = {}, deps: unknown[] = []) {
  const initial = useMemo<Record<string, string>>(() => ({ page: "1", limit: "25", ...defaults }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [params, setParams] = useState<Record<string, string>>(initial);
  const [data, setData] = useState<(ListResult<T> & Record<string, unknown>) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const seq = useRef(0);

  const query = useMemo(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== "" && v != null) q.set(k, v);
    return q.toString();
  }, [params]);

  const load = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    const r = await api<ListResult<T> & Record<string, unknown>>(`${endpoint}?${query}`);
    if (my !== seq.current) return; // a newer request is on its way
    setLoading(false);
    if (r.ok) { setData(r.data); setError(""); } else setError(`${r.data.message || "Couldn't load"} (HTTP ${r.status || "offline"} · ${endpoint})`);
  }, [endpoint, query]);

  useEffect(() => {
    const t = setTimeout(load, params.q !== undefined ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Change filters (goes back to page 1 unless the page itself is set). */
  const set = useCallback((patch: Record<string, string>) => setParams((p) => ({ ...p, ...patch, page: patch.page ?? "1" })), []);
  const reset = useCallback(() => setParams({ ...initial }), [initial]);
  const sortBy = useCallback(
    (key: string) => setParams((p) => ({ ...p, sort: key, dir: p.sort === key && p.dir !== "asc" ? "asc" : "desc", page: "1" })),
    [],
  );
  const active = Object.entries(params).filter(([k, v]) => !["page", "limit", "sort", "dir"].includes(k) && v && v !== initial[k]).length;
  return { params, set, reset, sortBy, data, loading, error, reload: load, query, activeFilters: active };
}

// ── table ─────────────────────────────────────────────────────────────────────────────────────────────
export interface Column<T> {
  key: string;
  label: string;
  /** column name the server can sort by */
  sort?: string;
  align?: "right";
  render: (row: T) => ReactNode;
}

export function DataTable<T extends { _id: string }>({
  list,
  columns,
  onRow,
  selectable,
  selected,
  onSelect,
  bulk,
  empty = "Nothing here yet.",
  toolbar,
}: {
  list: ReturnType<typeof useList<T>>;
  columns: Column<T>[];
  onRow?: (row: T) => void;
  selectable?: boolean;
  selected?: Set<string>;
  onSelect?: (s: Set<string>) => void;
  bulk?: ReactNode;
  empty?: string;
  toolbar?: ReactNode;
}) {
  const rows = list.data?.items || [];
  const allOn = selectable && rows.length > 0 && rows.every((r) => selected?.has(r._id));
  const toggleAll = () => {
    const s = new Set(selected);
    if (allOn) rows.forEach((r) => s.delete(r._id));
    else rows.forEach((r) => s.add(r._id));
    onSelect?.(s);
  };
  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    onSelect?.(s);
  };
  return (
    <div className="tya-table-card">
      {toolbar}
      {selectable && selected && selected.size > 0 && (
        <div className="tya-bulkbar">
          <span>{selected.size} selected</span>
          {bulk}
          <button className="th-btn th-btn-sm th-btn-ghost" onClick={() => onSelect?.(new Set())}>Clear</button>
        </div>
      )}
      <div className={`tya-table-scroll ${list.loading ? "tya-loading" : ""}`}>
        <table className="tya-table">
          <thead>
            <tr>
              {selectable && <th className="tya-check"><input type="checkbox" aria-label="Select all on this page" checked={!!allOn} onChange={toggleAll} /></th>}
              {columns.map((c) => {
                const on = c.sort && list.params.sort === c.sort;
                return (
                  <th
                    key={c.key}
                    className={`${c.sort ? "tya-sortable" : ""} ${on ? "tya-sort-on" : ""} ${c.align === "right" ? "tya-right" : ""}`}
                    onClick={c.sort ? () => list.sortBy(c.sort!) : undefined}
                    aria-sort={on ? (list.params.dir === "asc" ? "ascending" : "descending") : undefined}
                    scope="col"
                  >
                    {c.label}
                    {c.sort && <span className="tya-sort-ind" aria-hidden="true">{on ? (list.params.dir === "asc" ? "▲" : "▼") : "↕"}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id} aria-selected={selected?.has(r._id) || undefined} className={onRow ? "tya-row-click" : undefined} onClick={onRow ? () => onRow(r) : undefined}>
                {selectable && (
                  <td className="tya-check" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label="Select row" checked={!!selected?.has(r._id)} onChange={() => toggle(r._id)} />
                  </td>
                )}
                {columns.map((c) => <td key={c.key} className={c.align === "right" ? "tya-right" : undefined}>{c.render(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {list.error && <div style={{ padding: "0.75rem" }}><ErrorNote error={list.error} retry={list.reload} /></div>}
        {!list.loading && !list.error && rows.length === 0 && <div className="tya-empty">{empty}</div>}
        {list.loading && !list.data && <div className="tya-empty"><div className="th-spinner" /></div>}
      </div>
      <Pager list={list} />
    </div>
  );
}

/** First / previous / numbered pages with gaps / next / last, jump to page, page size, "x–y of total". */
export function Pager({ list }: { list: { data: ListResult<unknown> | null; set: (p: Record<string, string>) => void } }) {
  const d = list.data;
  const [jump, setJump] = useState("");
  if (!d) return null;
  const { page, pages, total, limit } = d;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const nums: (number | "…")[] = [];
  const add = (n: number) => { if (n >= 1 && n <= pages && !nums.includes(n)) nums.push(n); };
  add(1);
  if (page - 2 > 2) nums.push("…");
  for (let n = page - 2; n <= page + 2; n++) add(n);
  if (page + 2 < pages - 1) nums.push("…");
  add(pages);
  const go = (n: number) => list.set({ page: String(Math.min(Math.max(1, n), pages)) });
  return (
    <div className="tya-pager">
      <span>Showing <strong>{fmtNum(from)}–{fmtNum(to)}</strong> of <strong>{fmtNum(total)}</strong></span>
      <nav className="tya-pager-pages" aria-label="Pages">
        <button className="tya-pg" onClick={() => go(1)} disabled={page <= 1} aria-label="First page"><ChevronsLeft size={15} /></button>
        <button className="tya-pg" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={15} /></button>
        {nums.map((n, i) => n === "…" ? <span key={`g${i}`} className="tya-muted">…</span> : (
          <button key={n} className="tya-pg" aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</button>
        ))}
        <button className="tya-pg" onClick={() => go(page + 1)} disabled={page >= pages} aria-label="Next page"><ChevronRight size={15} /></button>
        <button className="tya-pg" onClick={() => go(pages)} disabled={page >= pages} aria-label="Last page"><ChevronsRight size={15} /></button>
      </nav>
      <div className="tya-pager-tools">
        <form onSubmit={(e) => { e.preventDefault(); const n = Number(jump); if (n) go(n); setJump(""); }} className="tya-row">
          <label className="tya-small" htmlFor="tya-jump">Go to</label>
          <input id="tya-jump" type="number" min={1} max={pages} value={jump} placeholder={`${page}/${pages}`} onChange={(e) => setJump(e.target.value)} />
        </form>
        <label className="tya-row tya-small">
          Per page
          <select value={limit} onChange={(e) => list.set({ limit: e.target.value })}>{[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      </div>
    </div>
  );
}

// ── filters ───────────────────────────────────────────────────────────────────────────────────────────
export interface ListControls { params: Record<string, string>; set: (p: Record<string, string>) => void; reset: () => void; activeFilters: number }
/**
 * Search box always visible; the other filters sit behind a "Filters" button (opened automatically while any filter
 * is on) so a list doesn't start with a wall of inputs. "Reset" clears everything.
 */
export function FilterBar({ list, children, search = "Search…", exportHref }: { list: ListControls; children?: ReactNode; search?: string | false; exportHref?: string }) {
  const filtersOn = list.activeFilters - (list.params.q ? 1 : 0);
  const [open, setOpen] = useState(filtersOn > 0);
  const show = open || filtersOn > 0;
  return (
    <div className="tya-filters" role="search">
      <div className="tya-filters-top">
        {search !== false && (
          <label className="tya-searchbox">
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Search" placeholder={search} value={list.params.q || ""} onChange={(e) => list.set({ q: e.target.value })} />
          </label>
        )}
        {children && (
          <button className="th-btn th-btn-sm tya-filter-toggle" aria-expanded={show} onClick={() => setOpen(!show)}>
            <SlidersHorizontal size={14} /> Filters{filtersOn > 0 && <span className="tya-filter-count">{filtersOn}</span>}
          </button>
        )}
        {list.activeFilters > 0 && <button className="th-btn th-btn-sm th-btn-ghost" onClick={() => { list.reset(); setOpen(false); }}><RotateCcw size={14} /> Reset</button>}
        {exportHref && <a className="th-btn th-btn-sm" href={exportHref}><Download size={14} /> CSV</a>}
      </div>
      {children && show && <div className="tya-filters-more">{children}</div>}
    </div>
  );
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
export function Person({ name, sub }: { name: string; sub?: string }) {
  return (
    <span className="tya-person">
      <span className="tya-avatar" aria-hidden="true">{initials(name)}</span>
      <span><strong>{name}</strong>{sub && <div className="tya-small tya-muted" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>}</span>
    </span>
  );
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="tya-field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  );
}

export function DateRange({ label, list, name }: { label: string; list: { params: Record<string, string>; set: (p: Record<string, string>) => void }; name: string }) {
  return (
    <>
      <label className="tya-field">{label} from<input type="date" value={list.params[`${name}From`] || ""} onChange={(e) => list.set({ [`${name}From`]: e.target.value })} /></label>
      <label className="tya-field">to<input type="date" value={list.params[`${name}To`] || ""} onChange={(e) => list.set({ [`${name}To`]: e.target.value })} /></label>
    </>
  );
}

// ── layout bits ───────────────────────────────────────────────────────────────────────────────────────
export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="tya-topbar">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {actions && <div className="tya-actions">{actions}</div>}
    </header>
  );
}

export function Kpi({ label, value, sub, icon, tone }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: "green" | "amber" | "red" }) {
  return (
    <div className={`tya-kpi ${tone ? `tya-tone-${tone}` : ""}`}>
      <div className="tya-kpi-top"><span>{label}</span>{icon && <span className="tya-kpi-icon" aria-hidden="true">{icon}</span>}</div>
      <div className="tya-kpi-val">{value}</div>
      {sub && <div className="tya-kpi-sub">{sub}</div>}
    </div>
  );
}

export function Badge({ tone, children }: { tone?: "green" | "red" | "amber" | "blue"; children: ReactNode }) {
  return <span className={`tya-badge ${tone ? `tya-badge-${tone}` : ""}`}>{children}</span>;
}

export const STATE_TONE: Record<string, "green" | "red" | "amber" | "blue" | undefined> = {
  active: "green", captured: "green", approved: "green", done: "green", replied: "green", trialing: "blue",
  scheduled: "blue", created: "blue", new: "blue", pending: "amber", incomplete: "amber", past_due: "amber",
  partially_refunded: "amber", read: undefined, expired: undefined, used_up: undefined,
  disabled: "red", revoked: "red", refunded: "red", failed: "red", canceled: "red", blocked: "red", rejected: "red", spam: "red",
};
export const StateBadge = ({ s }: { s: string }) => <Badge tone={STATE_TONE[s]}>{s.replace(/_/g, " ")}</Badge>;

export function Drawer({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="tya-overlay" onClick={onClose} role="presentation">
      <aside className="tya-drawer" style={wide ? { width: "min(820px, 100%)" } : undefined} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="tya-panel-head"><h2>{title}</h2><button className="th-icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        {children}
      </aside>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="tya-overlay tya-overlay-center" onClick={onClose} role="presentation">
      <div className={`tya-modal ${wide ? "tya-modal-wide" : ""}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="tya-panel-head"><h2>{title}</h2><button className="th-icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

/** Chip row that doubles as a filter (e.g. status with counts). */
export function Chips({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string, number?][] }) {
  return (
    <div className="tya-filter-chips" role="group">
      {options.map(([v, l, n]) => (
        <button key={v || "all"} className="tya-chip" aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}{n !== undefined && <span className="tya-chip-n">{n}</span>}
        </button>
      ))}
    </div>
  );
}

/** Small bar chart (no library). */
export function Bars({ points, format }: { points: { label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  if (!points.length || points.every((p) => !p.value)) return <p className="tya-muted tya-small">No data yet.</p>;
  return (
    <>
      <div className="tya-bars" role="img" aria-label="Bar chart">
        {points.map((p) => <div key={p.label} className="tya-bar" style={{ height: `${Math.max(3, (p.value / max) * 100)}%` }} title={`${p.label}: ${format ? format(p.value) : p.value}`} />)}
      </div>
      <div className="tya-bars-axis"><span>{points[0]?.label}</span><span>{points[points.length - 1]?.label}</span></div>
    </>
  );
}
