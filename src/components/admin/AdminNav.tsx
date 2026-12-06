"use client";

/**
 * Advanced admin navbar (v2.10.0). Built entirely from the registry (./registry.ts), so new admin pages, site pages,
 * features, ad placements, API endpoints and data models appear here by themselves.
 *
 * - Search everything (press "/" or Ctrl/⌘+K); results across all categories.
 * - Category pills: All · Admin · Site pages · Features · Ad placements · API · Data, with counts.
 * - Collapsible groups (remembered in this browser).
 * - "New" dots for anything added since this admin last looked (remembered in this browser); "Mark all seen".
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ExternalLink, Search, X, Sparkle } from "lucide-react";
import { api } from "@/lib/client/api";
import { navCatalog, type NavEntry, type NavCategory } from "./registry";

const OPEN_KEY = "tya.nav.open.v1";
const KNOWN_KEY = "tya.nav.known.v1";
const read = <T,>(k: string, f: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : f;
  } catch {
    return f;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode */
  }
};

export function AdminNav({ current, go, locked, onNavigate }: { current: string; go: (target: string) => void; locked: boolean; onNavigate?: () => void }) {
  const catalog = useMemo<NavCategory[]>(() => navCatalog(), []);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [known, setKnown] = useState<Set<string> | null>(null);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOpen(read(OPEN_KEY, { "cat:admin": true }));
    const all = catalog.flatMap((c) => c.entries.map((e) => e.key));
    const stored = read<string[] | null>(KNOWN_KEY, null);
    if (!stored) {
      write(KNOWN_KEY, all); // first visit: everything counts as known
      setKnown(new Set(all));
    } else setKnown(new Set(stored));
  }, [catalog]);

  // Counters (e.g. new enquiries) — reloaded when the page changes.
  useEffect(() => {
    if (locked) return;
    const withBadge = catalog[0].entries.filter((e) => e.section?.badge);
    for (const e of withBadge) {
      const b = e.section!.badge!;
      api<Record<string, unknown>>(b.url).then((r) => r.ok && setBadges((x) => ({ ...x, [e.key]: b.pick(r.data) })));
    }
  }, [catalog, current, locked]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || "") || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        box.current?.focus();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const isNew = (e: NavEntry) => !!known && !known.has(e.key);
  const newCount = known ? catalog.reduce((n, c) => n + c.entries.filter(isNew).length, 0) : 0;
  const markSeen = (keys: string[]) => {
    if (!known) return;
    const next = new Set([...known, ...keys]);
    setKnown(next);
    write(KNOWN_KEY, [...next]);
  };
  const toggle = (k: string) => {
    const next = { ...open, [k]: !open[k] };
    setOpen(next);
    write(OPEN_KEY, next);
  };

  const needle = q.trim().toLowerCase();
  const terms = needle.split(/\s+/).filter(Boolean);
  const visible = catalog
    .filter((c) => !locked || c.id === "admin")
    .map((c) => ({
      ...c,
      entries: c.entries.filter((e) => {
        if (locked && e.go !== "security") return false;
        if (terms.length) return terms.every((t) => e.search.includes(t));
        // Inner tabs show under their section only while it is open (search always finds them).
        return e.kind !== "tab" || (!!e.go && current.split("/")[0] === e.go.split("/")[0]);
      }),
    }))
    .filter((c) => (cat === "all" || c.id === cat) && c.entries.length);

  const activate = (e: NavEntry) => {
    markSeen([e.key]);
    if (e.href) window.open(e.href, "_blank", "noopener");
    else if (e.go) {
      go(e.go);
      onNavigate?.();
    }
  };

  return (
    <div className="tya-navx">
      <label className="tya-navx-search">
        <Search size={15} aria-hidden="true" />
        <input ref={box} type="text" role="searchbox" placeholder="Search everything…" aria-label="Search the admin and the site" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => {
          if (e.key === "Escape") setQ("");
          if (e.key === "Enter") {
            const first = visible[0]?.entries[0];
            if (first) activate(first);
          }
        }} />
        {q ? <button className="tya-navx-clear" aria-label="Clear search" onClick={() => setQ("")}><X size={14} /></button> : <kbd>/</kbd>}
      </label>

      {!locked && (
        <div className="tya-navx-pills" role="tablist" aria-label="Categories">
          {[{ id: "all", label: "All", n: catalog.reduce((n, c) => n + c.entries.length, 0) }, ...catalog.map((c) => ({ id: c.id, label: c.label, n: c.entries.length }))].map((c) => (
            <button key={c.id} role="tab" className="tya-navx-pill" aria-selected={cat === c.id} onClick={() => setCat(c.id)}>
              {c.label} <span>{c.n}</span>
            </button>
          ))}
        </div>
      )}

      {newCount > 0 && !locked && (
        <div className="tya-navx-new">
          <Sparkle size={13} aria-hidden="true" /> {newCount} new since your last visit
          <button onClick={() => markSeen(catalog.flatMap((c) => c.entries.map((e) => e.key)))}>Mark all seen</button>
        </div>
      )}

      <div className="tya-navx-list">
        {visible.length === 0 && <p className="tya-navx-empty">Nothing matches “{q}”.</p>}
        {visible.map((c) => {
          const searching = terms.length > 0 || cat !== "all";
          const catOpen = searching || c.id === "admin" || !!open[`cat:${c.id}`];
          const groups = [...new Set(c.entries.map((e) => e.group))];
          const catNew = c.entries.filter(isNew).length;
          return (
            <section key={c.id} className="tya-navx-cat" data-cat={c.id}>
              {c.id !== "admin" || searching ? (
                <button className="tya-navx-cathead" aria-expanded={catOpen} onClick={() => !searching && toggle(`cat:${c.id}`)}>
                  <ChevronRight size={14} className="tya-navx-chev" aria-hidden="true" />
                  <span>{c.label}</span>
                  {catNew > 0 && <span className="tya-navx-dot" title={`${catNew} new`} />}
                  <span className="tya-navx-n">{c.entries.length}</span>
                </button>
              ) : null}
              {catOpen && groups.map((g) => {
                const items = c.entries.filter((e) => e.group === g);
                const gKey = `grp:${c.id}:${g}`;
                const collapsible = c.id !== "admin" && !searching && items.length > 1;
                const gOpen = !collapsible || open[gKey] !== false;
                return (
                  <nav key={g || "main"} className="tya-nav-group" aria-label={`${c.label}: ${g}`}>
                    {g && (c.id !== "admin" || g !== "Overview") && (
                      collapsible ? (
                        <button className="tya-nav-label tya-navx-glabel" aria-expanded={gOpen} onClick={() => toggle(gKey)}>
                          <ChevronRight size={11} className="tya-navx-chev" aria-hidden="true" />{g}<span className="tya-navx-n">{items.length}</span>
                        </button>
                      ) : (
                        <div className="tya-nav-label">{g}</div>
                      )
                    )}
                    {gOpen && items.map((e) => <Item key={e.key} e={e} current={current} isNew={isNew(e)} badge={badges[e.key]} onClick={() => activate(e)} />)}
                  </nav>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Item({ e, current, isNew, badge, onClick }: { e: NavEntry; current: string; isNew: boolean; badge?: number; onClick: () => void }) {
  const Icon = e.section?.icon;
  const active = !!e.go && (e.kind === "section" ? current === e.go || current.startsWith(`${e.go}/`) : e.kind === "tab" && current === e.go);
  const disabled = !e.href && !e.go;
  return (
    <button
      className={`th-admin-link tya-navx-item tya-navx-${e.kind}`}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      disabled={disabled}
      title={e.sub ? `${e.label.trim()} — ${e.sub}` : e.label.trim()}
    >
      {Icon ? <Icon size={17} /> : <span className="tya-navx-bullet" aria-hidden="true" />}
      <span className="tya-navx-label">{e.label.trim()}{e.kind !== "section" && e.kind !== "tab" && e.sub && <small>{e.sub}</small>}</span>
      {isNew && <span className="tya-navx-dot" title="New" />}
      {!!badge && <span className="tya-count">{badge}</span>}
      {e.tag && <span className={`tya-navx-tag ${e.tone ? `tya-navx-tag-${e.tone}` : ""}`}>{e.tag}</span>}
      {e.href && <ExternalLink size={12} className="tya-navx-ext" aria-hidden="true" />}
    </button>
  );
}
