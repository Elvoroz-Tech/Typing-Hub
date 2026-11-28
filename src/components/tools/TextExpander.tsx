"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2, Download, Play, RotateCcw, Zap } from "lucide-react";
import { EXPANDER_SETS, type Expansion } from "@/data/expanders";
import { lsGet, lsSet } from "@/lib/client/storage";
import { useI18n } from "@/components/providers/I18nProvider";
import { ChipGroup } from "@/components/ui/SimpleControls";
import { useTypingFocus } from "@/hooks/useTypingFocus";
import { focusNoScroll } from "@/lib/client/typingFocus";

const KEY = "th.expander.v1";
type SetId = keyof typeof EXPANDER_SETS;

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Text-expander trainer: type a shortcut + Space and it becomes the full
 * phrase. Practice rounds measure how many keystrokes the shortcuts save.
 * (Not used in exam modes — exams don't allow expanders.)
 */
export function TextExpander() {
  const { L } = useI18n();
  const params = useSearchParams();
  const initial = (params.get("set") as SetId) || "clerk";
  const [setId, setSetId] = useState<SetId>(EXPANDER_SETS[initial] ? initial : "clerk");
  const [items, setItems] = useState<Expansion[]>([]);
  const [short, setShort] = useState("");
  const [long, setLong] = useState("");
  const [round, setRound] = useState<{ target: Expansion; typed: string; keys: number; start: number } | null>(null);
  const [scores, setScores] = useState<{ saved: number; total: number; ms: number }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const practiceRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const saved = lsGet<Record<string, Expansion[]>>(KEY, {});
    setItems(saved[setId] || EXPANDER_SETS[setId].items);
  }, [setId]);
  const persist = (next: Expansion[]) => {
    setItems(next);
    const saved = lsGet<Record<string, Expansion[]>>(KEY, {});
    lsSet(KEY, { ...saved, [setId]: next });
  };
  const map = useMemo(() => new Map(items.map((i) => [i.short.toLowerCase(), i.long])), [items]);

  const newRound = () => {
    if (!items.length) return;
    const target = items[Math.floor(Math.random() * items.length)]!;
    setRound({ target, typed: "", keys: 0, start: 0 });
    window.setTimeout(() => focusNoScroll(inputRef.current), 30);
  };

  const onType = (v: string) => {
    if (!round) return;
    let typed = v;
    // Expand the last token when Space is typed after it.
    const m = typed.match(/(^|\s)(\S+) $/);
    if (m && map.has(m[2]!.toLowerCase())) typed = typed.slice(0, typed.length - m[2]!.length - 1) + map.get(m[2]!.toLowerCase())! + " ";
    const next = { ...round, typed, keys: round.keys + 1, start: round.start || performance.now() };
    setRound(next);
    if (typed.trim() === round.target.long.trim()) {
      const ms = performance.now() - next.start;
      setScores((s) => [...s.slice(-19), { saved: Math.max(0, round.target.long.length - next.keys), total: round.target.long.length, ms }]);
      window.setTimeout(newRound, 600);
    }
  };

  useTypingFocus({ targetRef: practiceRef, inputRef, status: round?.typed ? "running" : "idle", enabled: !!round });

  const totalSaved = scores.reduce((a, s) => a + s.saved, 0);
  const totalChars = scores.reduce((a, s) => a + s.total, 0);

  return (
    <div className="th-hk">
      <ChipGroup
        label={L("Starter set", "शुरुआती सेट")}
        value={setId}
        options={(Object.keys(EXPANDER_SETS) as SetId[]).map((k) => ({ value: k, label: L(EXPANDER_SETS[k].title, EXPANDER_SETS[k].titleHi) }))}
        onChange={(v) => { setSetId(v); setRound(null); setScores([]); }}
      />
      <div className="th-hk-grid">
        <section className="th-panel" ref={practiceRef} data-typing-zone>
          <h2 style={{ marginTop: 0 }}><Zap size={18} aria-hidden="true" /> {L("Practice shortcuts", "शॉर्टकट का अभ्यास")}</h2>
          {round ? (
            <>
              <p className="th-muted">{L("Type this using your shortcut, then Space:", "इसे अपने शॉर्टकट से टाइप करें, फिर स्पेस:")}</p>
              <p className="th-xp-target"><strong>{round.target.long}</strong></p>
              <input ref={inputRef} className="th-input th-xp-input" value={round.typed} onChange={(e) => onType(e.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
              <p className="th-small th-faint">{L("Hint", "संकेत")}: <code>{round.target.short}</code> + Space</p>
              <button className="th-btn th-btn-sm th-btn-ghost" onClick={newRound}><RotateCcw size={15} aria-hidden="true" /> {L("Skip", "छोड़ें")}</button>
            </>
          ) : (
            <button className="th-btn th-btn-primary" onClick={newRound} disabled={!items.length}><Play size={16} aria-hidden="true" /> {L("Start practice", "अभ्यास शुरू करें")}</button>
          )}
          {scores.length > 0 && (
            <p className="th-small">
              {L(`${scores.length} phrases · you saved ${totalSaved} of ${totalChars} keystrokes (${Math.round((totalSaved / Math.max(1, totalChars)) * 100)}%)`, `${scores.length} वाक्यांश · आपने ${totalChars} में से ${totalSaved} कुंजियाँ बचाईं (${Math.round((totalSaved / Math.max(1, totalChars)) * 100)}%)`)}
            </p>
          )}
        </section>
        <section className="th-panel">
          <h2 style={{ marginTop: 0 }}>{L("Your shortcuts", "आपके शॉर्टकट")}</h2>
          <table className="th-table th-hk-table">
            <thead><tr><th>{L("Shortcut", "शॉर्टकट")}</th><th>{L("Becomes", "बनता है")}</th><th /></tr></thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={`${it.short}-${i}`}>
                  <td><code>{it.short}</code></td>
                  <td style={{ whiteSpace: "normal" }}>{it.long}</td>
                  <td><button className="th-icon-btn" aria-label={L("Delete", "हटाएँ")} onClick={() => persist(items.filter((_, j) => j !== i))}><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <form
            className="th-xp-add"
            onSubmit={(e) => {
              e.preventDefault();
              if (!short.trim() || !long.trim() || /\s/.test(short.trim())) return;
              persist([...items.filter((x) => x.short !== short.trim()), { short: short.trim(), long: long.trim() }]);
              setShort("");
              setLong("");
            }}
          >
            <input className="th-input" placeholder={L("shortcut", "शॉर्टकट")} value={short} onChange={(e) => setShort(e.target.value)} maxLength={12} />
            <input className="th-input" placeholder={L("full text", "पूरा टेक्स्ट")} value={long} onChange={(e) => setLong(e.target.value)} maxLength={200} />
            <button className="th-btn th-btn-sm" type="submit"><Plus size={15} aria-hidden="true" /> {L("Add", "जोड़ें")}</button>
          </form>
          <div className="th-results-actions" style={{ justifyContent: "flex-start" }}>
            <button className="th-btn th-btn-sm" onClick={() => download("shortcuts.csv", `shortcut,phrase\n${items.map((i) => `"${i.short.replace(/"/g, '""')}","${i.long.replace(/"/g, '""')}"`).join("\n")}`, "text/csv")}><Download size={15} aria-hidden="true" /> CSV</button>
            <button className="th-btn th-btn-sm" onClick={() => download("shortcuts.txt", items.map((i) => `${i.short}\t${i.long}`).join("\n"), "text/plain")}><Download size={15} aria-hidden="true" /> TXT</button>
          </div>
          <p className="th-small th-faint">{L("Use the exported list in your phone keyboard's text shortcuts or your computer's auto-text feature. Shortcuts are NOT allowed in typing exams.", "निर्यात सूची को फोन कीबोर्ड के टेक्स्ट शॉर्टकट या कंप्यूटर के ऑटो-टेक्स्ट में इस्तेमाल करें। टाइपिंग परीक्षा में शॉर्टकट की अनुमति नहीं होती।")}</p>
        </section>
      </div>
    </div>
  );
}
