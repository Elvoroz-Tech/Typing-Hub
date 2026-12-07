"use client";

/**
 * Admin navbar search (v2.11.0) — moved out of the sidebar into the top bar. Searches everything in the registry
 * (admin sections and tabs, site pages, features, ad placements, API endpoints, data) like before, with the
 * category filter and result counts in its drop-down. Keyboard: "/" or Ctrl/⌘+K focuses it, ↑/↓ move, Enter opens,
 * Esc closes. On phones it collapses to an icon that opens a full-width search.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Search, X, CornerDownLeft } from "lucide-react";
import { navCatalog, type NavEntry, type NavCategory } from "./registry";
import { markNavSeen } from "./AdminNav";

const MAX_PER_CAT = 8;

export function AdminSearch({ go, locked }: { go: (target: string) => void; locked: boolean }) {
  const catalog = useMemo<NavCategory[]>(() => navCatalog(), []);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  // "/" or Ctrl/⌘+K anywhere focuses the search.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || "") || !!el?.isContentEditable;
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setMobile(true);
        setOpen(true);
        window.setTimeout(() => box.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  // Click outside closes the drop-down.
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) {
        setOpen(false);
        setMobile(false);
      }
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open]);

  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const cats = catalog.filter((c) => !locked || c.id === "admin");
  const counts = Object.fromEntries(
    cats.map((c) => [c.id, c.entries.filter((e) => (!locked || e.go === "security") && (!terms.length || terms.every((t) => e.search.includes(t)))).length]),
  );
  const groups = cats
    .filter((c) => cat === "all" || c.id === cat)
    .map((c) => {
      const all = c.entries.filter((e) => (!locked || e.go === "security") && (!terms.length || terms.every((t) => e.search.includes(t))));
      // Browsing without words: only the main entries (no inner tabs, no expanded dynamic pages).
      const list = terms.length ? all : all.filter((e) => e.kind !== "tab" && !e.label.startsWith("  "));
      return { ...c, total: all.length, entries: cat === "all" ? list.slice(0, MAX_PER_CAT) : list };
    })
    .filter((c) => c.entries.length);
  const flat = groups.flatMap((g) => g.entries);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);


  const activate = (e: NavEntry | undefined) => {
    if (!e) return;
    markNavSeen([e.key]);
    if (e.href) window.open(e.href, "_blank", "noopener");
    else if (e.go) go(e.go);
    else return;
    setOpen(false);
    setMobile(false);
    setQ("");
    box.current?.blur();
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (q) setQ("");
      else {
        setOpen(false);
        setMobile(false);
        box.current?.blur();
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(flat.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      activate(flat[active]);
    }
  };

  // Keep the highlighted result in view.
  useEffect(() => {
    wrap.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const offsets = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.entries.length, 0));
  return (
    <div ref={wrap} className={`tya-qs${open ? " is-open" : ""}${mobile ? " is-mobile" : ""}`}>
      <button type="button" className="th-btn th-btn-sm tya-qs-trigger" aria-label="Search the admin" onClick={() => { setMobile(true); setOpen(true); window.setTimeout(() => box.current?.focus(), 0); }}>
        <Search size={16} />
      </button>
      <label className="tya-qs-box">
        <Search size={16} aria-hidden="true" />
        <input
          ref={box}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="tya-qs-list"
          aria-autocomplete="list"
          aria-activedescendant={open && flat[active] ? `tya-qs-${active}` : undefined}
          placeholder={locked ? "Search…" : "Search pages, settings, ads, users…"}
          aria-label="Search the admin and the site"
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onKeyDown={onKey}
          onBlur={() => window.setTimeout(() => { if (!wrap.current?.contains(document.activeElement)) { setOpen(false); setMobile(false); } }, 150)}
        />
        {q ? (
          <button type="button" className="tya-qs-clear" aria-label="Clear search" onClick={() => { setQ(""); box.current?.focus(); }}><X size={14} /></button>
        ) : (
          <kbd className="tya-qs-kbd" aria-hidden="true">Ctrl K</kbd>
        )}
        {mobile && <button type="button" className="tya-qs-close" aria-label="Close search" onClick={() => { setOpen(false); setMobile(false); }}>Cancel</button>}
      </label>

      {open && (
        <div className="tya-qs-panel" role="dialog" aria-label="Search results">
          {!locked && (
            <div className="tya-qs-cats" role="tablist" aria-label="Search in">
              {[{ id: "all", label: "All", n: total }, ...cats.map((c) => ({ id: c.id, label: c.label, n: counts[c.id] || 0 }))].map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className="tya-qs-cat" onMouseDown={(e) => e.preventDefault()} onClick={() => { setCat(c.id); setActive(0); }}>
                  {c.label} <span>{c.n}</span>
                </button>
              ))}
            </div>
          )}
          <div className="tya-qs-list" id="tya-qs-list" role="listbox">
            {groups.length === 0 && <p className="tya-qs-empty">Nothing matches “{q}”.</p>}
            {groups.map((g, gi) => (
              <div key={g.id} className="tya-qs-group" role="group" aria-label={g.label}>
                <div className="tya-qs-ghead">
                  <span>{g.label}</span>
                  {cat === "all" && g.total > g.entries.length && (
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setCat(g.id); setActive(0); }}>See all {g.total}</button>
                  )}
                </div>
                {g.entries.map((e, ei) => {
                  const Icon = e.section?.icon;
                  const idx = offsets[gi] + ei;
                  return (
                    <button
                      key={e.key}
                      id={`tya-qs-${idx}`}
                      data-i={idx}
                      type="button"
                      role="option"
                      aria-selected={idx === active}
                      className={`tya-qs-item tya-qs-${e.kind}`}
                      disabled={!e.href && !e.go}
                      onMouseEnter={() => setActive(idx)}
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => activate(e)}
                    >
                      <span className="tya-qs-icon" aria-hidden="true">{Icon ? <Icon size={15} /> : <span className="tya-qs-dot" />}</span>
                      <span className="tya-qs-text">
                        <strong>{e.label.trim()}</strong>
                        {e.sub && <small>{e.sub}</small>}
                      </span>
                      {e.tag && <span className={`tya-qs-tag${e.tone ? ` is-${e.tone}` : ""}`}>{e.tag}</span>}
                      {e.href ? <ExternalLink size={13} className="tya-qs-go" aria-hidden="true" /> : idx === active ? <CornerDownLeft size={13} className="tya-qs-go" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="tya-qs-foot" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
            <span><kbd>Enter</kbd> open</span>
            <span><kbd>Esc</kbd> close</span>
          </div>
        </div>
      )}
    </div>
  );
}
