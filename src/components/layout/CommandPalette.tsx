"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, GraduationCap, Gamepad2, FileText, FolderOpen, CornerDownLeft } from "lucide-react";
import { searchItems, SEARCH_INDEX, type SearchItem } from "@/data/nav";
import { EXAMS } from "@/data/exams";

const KIND_ICON = { exam: GraduationCap, game: Gamepad2, page: FileText, category: FolderOpen };
const KIND_LABEL = { exam: "Exam test", game: "Game", page: "Page", category: "Category" };

/** Ctrl/⌘+K or "/" opens a site-wide search: jump straight to any exam test, game or page. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const results: SearchItem[] = useMemo(() => {
    if (q.trim()) return searchItems(q, SEARCH_INDEX, 14);
    const popular = EXAMS.filter((e) => e.popular).map((e) => SEARCH_INDEX.find((s) => s.id === `e-${e.id}`)!);
    return [...popular, ...SEARCH_INDEX.filter((s) => s.kind === "page").slice(0, 4)];
  }, [q]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 10);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const go = (item?: SearchItem) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  return (
    <div className="th-cmd-backdrop" onMouseDown={onClose} role="presentation">
      <div className="th-cmd" role="dialog" aria-modal="true" aria-label="Search tests, games and pages" onMouseDown={(e) => e.stopPropagation()}>
        <div className="th-cmd-field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            className="th-cmd-input"
            placeholder="Search exams, games, pages — try “court”, “hindi”, “ssc”"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-controls="th-cmd-list"
            aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[active]);
              } else if (e.key === "Escape") onClose();
            }}
          />
          <button className="th-cmd-esc" onClick={onClose} aria-label="Close search">
            Esc
          </button>
        </div>
        <ul className="th-cmd-list" id="th-cmd-list" role="listbox" ref={listRef}>
          {!q.trim() && <li className="th-cmd-group">Popular exam tests</li>}
          {results.map((r, i) => {
            const I = KIND_ICON[r.kind];
            return (
              <li
                key={r.id}
                id={`cmd-${r.id}`}
                data-idx={i}
                role="option"
                aria-selected={i === active}
                className="th-cmd-item"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(r)}
              >
                <span className={`th-cmd-ico th-cmd-ico-${r.kind}`}>
                  <I size={16} aria-hidden="true" />
                </span>
                <span className="th-cmd-text">
                  <span className="th-cmd-title">{r.title}</span>
                  <span className="th-cmd-sub">{r.subtitle}</span>
                </span>
                <span className="th-cmd-kind">{KIND_LABEL[r.kind]}</span>
                {i === active && <CornerDownLeft size={14} className="th-cmd-enter" aria-hidden="true" />}
              </li>
            );
          })}
          {q.trim() && results.length === 0 && (
            <li className="th-cmd-empty">
              No match for “{q}”. Try the exam body (SSC, RRB, High Court) or a post name (clerk, JSA, DEO).
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
