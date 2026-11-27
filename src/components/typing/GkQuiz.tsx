"use client";
import { rngFrom, hashText } from "@/lib/shared/content/generator";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CircleCheck, CircleX } from "lucide-react";
import { allGk, setExtraGk } from "@/lib/shared/textgen";
import type { GkPassage } from "@/data/content/gk";
import { useI18n } from "@/components/providers/I18nProvider";

/** After a GK passage: 3 quick questions from what was just typed (no AI). */
export function GkQuiz({ text, typedLength, lang }: { text: string; typedLength: number; lang: "english" | "hindi" }) {
  const { L } = useI18n();
  const facts = useMemo(() => {
    const typedPart = text.slice(0, Math.max(typedLength, 1) + 20);
    const used = allGk(lang).filter((p) => typedPart.includes(p.text.slice(0, 40)));
    const all = used.flatMap((p) => p.facts.map((f) => ({ ...f, topic: p.topic })));
    // Stable shuffle seeded by the passage (pure — same passage, same questions).
    const rand = rngFrom(hashText(text));
    return all.map((f) => ({ f, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.f).slice(0, 3);
  }, [text, typedLength, lang]);
  const [picked, setPicked] = useState<Record<number, number>>({});
  if (!facts.length) return null;
  const score = facts.filter((f, i) => picked[i] === f.answer).length;
  const done = Object.keys(picked).length === facts.length;
  return (
    <div className="th-panel th-gkquiz">
      <h3 style={{ marginTop: 0 }}><BookOpen size={18} aria-hidden="true" /> {L("Quick GK check", "झटपट GK जाँच")}</h3>
      <p className="th-small th-muted">{L("From the passage you just typed:", "आपने अभी जो अनुच्छेद टाइप किया, उससे:")}</p>
      <ol>
        {facts.map((f, i) => (
          <li key={i}>
            <p className={lang === "hindi" ? "th-hindi" : undefined}><strong>{f.q}</strong> <span className="th-faint">· {f.topic}</span></p>
            <div className="th-chips">
              {f.options.map((o, j) => {
                const chosen = picked[i] === j;
                const show = picked[i] !== undefined;
                const cls = show && j === f.answer ? " is-right" : show && chosen ? " is-wrong" : "";
                return (
                  <button key={j} type="button" className={`th-chip${cls}`} disabled={show} aria-pressed={chosen} onClick={() => setPicked((p) => ({ ...p, [i]: j }))}>
                    {show && j === f.answer ? <CircleCheck size={14} aria-hidden="true" /> : show && chosen ? <CircleX size={14} aria-hidden="true" /> : null} {o}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      {done && <p><strong>{L(`You got ${score} of ${facts.length}.`, `आपके ${facts.length} में से ${score} सही।`)}</strong></p>}
    </div>
  );
}

/** Loads admin current-affairs passages once (silently does nothing offline). */
export function useCurrentAffairs(lang: "english" | "hindi", enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch(`/api/passages?kind=current-affairs&language=${lang}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: { _id: string; title?: string; text: string; facts?: GkPassage["facts"]; month?: string }[] } | null) => {
        if (!alive || !j?.items?.length) return;
        setExtraGk(j.items.map((x) => ({ id: x._id, lang, topic: x.month ? `Current affairs ${x.month}` : "Current affairs", text: x.text, facts: (x.facts || []) as GkPassage["facts"] })));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [lang, enabled]);
}
