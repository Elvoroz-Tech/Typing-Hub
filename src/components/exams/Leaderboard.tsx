"use client";

import { LANG_INFO } from "@/lib/shared/languages";
import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { api } from "@/lib/client/api";
import type { Lang } from "@/data/exams";

interface Entry { rank: number; name: string; wpm: number; netWPM: number | null; accuracy: number; isMe: boolean }

export function Leaderboard({ examId, languages, refreshKey = 0 }: { examId: string; languages: Lang[]; refreshKey?: number }) {
  const [lang, setLang] = useState<Lang>(languages[0] || "english");
  const [data, setData] = useState<{ entries: Entry[]; mine: { rank: number } | null } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setError(false);
    api<{ entries: Entry[]; mine: { rank: number } | null }>(`/api/leaderboard/${examId}?language=${lang}&limit=10`).then((r) => {
      if (!alive) return;
      if (r.ok) setData(r.data);
      else setError(true);
    });
    return () => {
      alive = false;
    };
  }, [examId, lang, refreshKey]);

  return (
    <section className="th-panel" aria-labelledby={`lb-${examId}`}>
      <h3 id={`lb-${examId}`} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Trophy size={18} aria-hidden="true" /> Leaderboard
      </h3>
      {languages.length > 1 && (
        <div className="th-chips" style={{ marginBottom: "0.75rem" }}>
          {languages.map((l) => (
            <button key={l} className="th-chip" aria-pressed={lang === l} onClick={() => setLang(l)}>
              {LANG_INFO[l].native}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p className="th-faint th-small">Leaderboard is unavailable right now.</p>
      ) : !data ? (
        <div className="th-spinner" aria-label="Loading" />
      ) : data.entries.length === 0 ? (
        <p className="th-muted th-small">No scores yet. Finish a full-length attempt while signed in to take the first spot.</p>
      ) : (
        <ol className="th-lb">
          {data.entries.map((e) => (
            <li key={e.rank} className={e.isMe ? "is-me" : ""}>
              <span className="th-lb-rank">{e.rank}</span>
              <span>{e.name}</span>
              <span className="th-lb-wpm">{e.netWPM ?? e.wpm} WPM</span>
            </li>
          ))}
        </ol>
      )}
      {data?.mine && data.mine.rank > 10 && <p className="th-small th-muted">Your best: rank #{data.mine.rank}</p>}
    </section>
  );
}
