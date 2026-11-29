"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, GraduationCap, Gamepad2, FolderOpen, CornerDownLeft, X, SearchX, History, ArrowRight, Sparkles, Mail } from "lucide-react";
import { searchSite, SEARCH_INDEX, type SearchItem } from "@/data/nav";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";
import { track } from "@/lib/client/analytics";

/**
 * Site-wide search (header button, Ctrl/⌘+K or "/").
 * Typo-tolerant engine in lib/shared/search.ts; results are grouped by type,
 * each type with its own look: exam rows, game tiles, tool rows, category chips.
 */

type Kind = SearchItem["kind"];
const ORDER: Kind[] = ["exam", "game", "page", "category"];
const GROUP: Record<Kind, { en: string; hi: string }> = {
  exam: { en: "Exam tests", hi: "परीक्षा टेस्ट" },
  game: { en: "Games", hi: "खेल" },
  page: { en: "Pages & tools", hi: "पेज और टूल" },
  category: { en: "Exam categories", hi: "परीक्षा श्रेणियाँ" },
};
const RECENT_KEY = "th.search.recent.v1";
const POPULAR_QUERIES = ["SSC CHSL", "High Court", "Hindi typing", "RRB NTPC", "CPCT", "Delhi Police", "Steno", "Keyboard check"];

const byId = new Map(SEARCH_INDEX.map((s) => [s.id, s]));

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { L, hi } = useI18n();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const query = q.trim();
  const result = useMemo(() => (query ? searchSite(query, 30) : null), [query]);

  /** Sections in display order; `flat` is the keyboard order across all of them. */
  const { sections, flat } = useMemo(() => {
    let items: SearchItem[];
    if (result) items = result.hits.map((h) => h.item);
    else {
      const rec = recent.map((id) => byId.get(id)).filter(Boolean) as SearchItem[];
      const pop = SEARCH_INDEX.filter((s) => s.kind === "exam" && s.popular).slice(0, 6);
      const games = SEARCH_INDEX.filter((s) => s.kind === "game").slice(0, 4);
      const tools = SEARCH_INDEX.filter((s) => s.kind === "page" && /^(t-|p-test|p-drills|p-daily|p-hindi)/.test(s.id)).slice(0, 6);
      const cats = SEARCH_INDEX.filter((s) => s.kind === "category");
      const secs: { key: string; title: string; kind: Kind | "recent"; items: SearchItem[] }[] = [];
      if (rec.length) secs.push({ key: "recent", title: L("Recently opened", "हाल में खोले गए"), kind: "recent", items: rec });
      secs.push({ key: "exam", title: L("Popular exam tests", "लोकप्रिय परीक्षा टेस्ट"), kind: "exam", items: pop });
      secs.push({ key: "game", title: GROUP.game[hi ? "hi" : "en"], kind: "game", items: games });
      secs.push({ key: "page", title: L("Practice & free tools", "अभ्यास और मुफ़्त टूल"), kind: "page", items: tools });
      secs.push({ key: "category", title: GROUP.category[hi ? "hi" : "en"], kind: "category", items: cats });
      return { sections: secs, flat: secs.flatMap((s) => s.items) };
    }
    const secs = ORDER.map((k) => ({ key: k, title: GROUP[k][hi ? "hi" : "en"], kind: k as Kind | "recent", items: items.filter((i) => i.kind === k) })).filter((s) => s.items.length);
    // The group holding the best hit goes first.
    const bestKind = items[0]?.kind;
    secs.sort((a, b) => (a.kind === bestKind ? -1 : b.kind === bestKind ? 1 : 0));
    return { sections: secs, flat: secs.flatMap((s) => s.items) };
  }, [result, recent, hi, L]);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    setRecent(lsGet<string[]>(RECENT_KEY, []).filter((id) => byId.has(id)));
    const t = window.setTimeout(() => inputRef.current?.focus(), 10);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const go = (item?: SearchItem) => {
    if (!item) return;
    track("search", { search_term: query.slice(0, 60), result: item.id, kind: item.kind });
    lsSet(RECENT_KEY, [item.id, ...lsGet<string[]>(RECENT_KEY, []).filter((x) => x !== item.id)].slice(0, 5));
    onClose();
    router.push(item.href);
  };
  const title = (i: SearchItem) => (hi && i.titleHi ? i.titleHi : i.title);

  let idx = -1;
  const row = (item: SearchItem, kind: Kind | "recent") => {
    idx++;
    const i = idx;
    const key = `${kind}-${item.id}`;
    const common = {
      id: `cmd-opt-${i}`,
      "data-idx": i,
      role: "option" as const,
      "aria-selected": i === active,
      onMouseMove: () => active !== i && setActive(i),
      onClick: () => go(item),
    };
    if (item.kind === "game" && kind !== "recent") {
      return (
        <li key={key} {...common} className="th-cmd-tile" style={{ ["--g1" as string]: item.colors?.[0] ?? "#1b1f4b", ["--g2" as string]: item.colors?.[1] ?? "#7d8cff" }}>
          <span className="th-cmd-tile-art" aria-hidden="true"><Gamepad2 size={22} /></span>
          <span className="th-cmd-tile-text">
            <span className="th-cmd-title">{title(item)}</span>
            <span className="th-cmd-sub">{item.subtitle}</span>
          </span>
          {item.meta && <span className="th-cmd-badge is-new">{item.meta}</span>}
        </li>
      );
    }
    if (item.kind === "category" && kind !== "recent") {
      return (
        <li key={key} {...common} className="th-cmd-chip">
          <FolderOpen size={14} aria-hidden="true" /> {title(item).replace(/ typing tests$/, "")}
        </li>
      );
    }
    return (
      <li key={key} {...common} className={`th-cmd-item is-${item.kind}`}>
        <span className={`th-cmd-ico th-cmd-ico-${item.kind}`} aria-hidden="true">
          {item.kind === "exam" ? <GraduationCap size={17} /> : item.kind === "game" ? <Gamepad2 size={17} /> : item.kind === "category" ? <FolderOpen size={17} /> : <Icon name={item.icon || "FileText"} size={17} />}
        </span>
        <span className="th-cmd-text">
          <span className="th-cmd-title">{title(item)}</span>
          <span className="th-cmd-sub">{item.subtitle}</span>
        </span>
        {item.kind === "exam" && item.meta && <span className="th-cmd-badge">{item.meta}</span>}
        <CornerDownLeft size={14} className="th-cmd-enter" aria-hidden="true" />
      </li>
    );
  };

  const noResults = !!result && result.hits.length === 0;

  return (
    <div className="th-cmd-backdrop" onMouseDown={onClose} role="presentation">
      <div className="th-cmd" role="dialog" aria-modal="true" aria-label={L("Search tests, games and pages", "टेस्ट, खेल और पेज खोजें")} onMouseDown={(e) => e.stopPropagation()}>
        <div className="th-cmd-field">
          <Search size={20} aria-hidden="true" />
          <input
            ref={inputRef}
            className="th-cmd-input"
            placeholder={L("Search exams, games, tools…", "परीक्षा, खेल, टूल खोजें…")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-controls="th-cmd-list"
            aria-activedescendant={flat[active] ? `cmd-opt-${active}` : undefined}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, flat.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(flat[active]);
              } else if (e.key === "Escape") onClose();
            }}
          />
          {q && (
            <button type="button" className="th-icon-btn th-cmd-clear" onClick={() => { setQ(""); inputRef.current?.focus(); }} aria-label={L("Clear search", "खोज साफ़ करें")}>
              <X size={17} />
            </button>
          )}
          <button type="button" className="th-cmd-esc" onClick={onClose} aria-label={L("Close search", "खोज बंद करें")}>
            <span className="th-cmd-esc-key">Esc</span>
            <X size={18} className="th-cmd-esc-x" aria-hidden="true" />
          </button>
        </div>

        <div className="th-cmd-body" ref={listRef} id="th-cmd-list" role="listbox" aria-label={L("Results", "परिणाम")}>
          {result?.corrected && result.hits.length > 0 && (
            <p className="th-cmd-note">
              <Sparkles size={14} aria-hidden="true" /> {L("Showing results for", "इसके परिणाम दिखा रहे हैं:")} <strong>“{result.corrected}”</strong>
            </p>
          )}
          {result?.partial && (
            <p className="th-cmd-note">{L("No page matches every word — here are the closest matches.", "हर शब्द से मेल खाता पेज नहीं मिला — सबसे नज़दीकी परिणाम ये हैं।")}</p>
          )}

          {noResults ? (
            <div className="th-cmd-empty">
              <span className="th-cmd-empty-ico" aria-hidden="true"><SearchX size={28} /></span>
              <p className="th-cmd-empty-title">{L(`Nothing found for “${query}”`, `“${query}” के लिए कुछ नहीं मिला`)}</p>
              {result!.suggestions.length > 0 ? (
                <p className="th-cmd-empty-sub">
                  {L("Did you mean", "क्या आपका मतलब था")}{" "}
                  {result!.suggestions.map((s, i) => (
                    <span key={s}>
                      {i > 0 && ", "}
                      <button type="button" className="th-linkbtn" onClick={() => setQ(s)}>{s}</button>
                    </span>
                  ))}
                  ?
                </p>
              ) : (
                <p className="th-cmd-empty-sub">{L("Try the exam body (SSC, RRB, High Court), a post (clerk, JSA, DEO) or a tool name.", "परीक्षा संस्था (SSC, RRB, हाई कोर्ट), पद (क्लर्क, JSA, DEO) या टूल का नाम लिखकर देखें।")}</p>
              )}
              <div className="th-cmd-popular" aria-label={L("Popular searches", "लोकप्रिय खोजें")}>
                {POPULAR_QUERIES.map((p) => (
                  <button key={p} type="button" className="th-chip" onClick={() => { setQ(p); inputRef.current?.focus(); }}>{p}</button>
                ))}
              </div>
              <div className="th-cmd-empty-actions">
                <button type="button" className="th-btn th-btn-sm" onClick={() => go(byId.get("p-exams"))}>
                  <GraduationCap size={15} aria-hidden="true" /> {L("Browse all exams", "सभी परीक्षाएँ देखें")} <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button type="button" className="th-btn th-btn-sm th-btn-ghost" onClick={() => go(byId.get("p-contact"))}>
                  <Mail size={15} aria-hidden="true" /> {L("Ask us to add it", "हमें जोड़ने को कहें")}
                </button>
              </div>
            </div>
          ) : (
            sections.map((sec) => {
              const tiles = sec.kind === "game";
              const chips = sec.kind === "category";
              return (
                <section key={sec.key} className={`th-cmd-sec is-${sec.kind}`} aria-label={sec.title}>
                  <h3 className="th-cmd-group">
                    {sec.kind === "recent" && <History size={13} aria-hidden="true" />} {sec.title}
                    {result && <span className="th-cmd-count">{sec.items.length}</span>}
                  </h3>
                  <ul className={tiles ? "th-cmd-tiles" : chips ? "th-cmd-chips" : "th-cmd-list"}>{sec.items.map((it) => row(it, sec.kind))}</ul>
                </section>
              );
            })
          )}
        </div>

        <div className="th-cmd-foot" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> {L("move", "चुनें")}</span>
          <span><kbd>Enter</kbd> {L("open", "खोलें")}</span>
          <span><kbd>Esc</kbd> {L("close", "बंद")}</span>
          <span className="th-cmd-foot-tip">{L("Spelling mistakes are fine — try “chls” or “hgih court”", "वर्तनी की गलती चलेगी — “chls” या “hgih court” लिखकर देखें")}</span>
        </div>
      </div>
    </div>
  );
}
