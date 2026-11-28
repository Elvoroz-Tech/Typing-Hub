"use client";

import { LANG_INFO, TYPING_LANGS, type TypingLang } from "@/lib/shared/languages";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { createSearcher } from "@/lib/shared/search";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { EXAMS, EXAM_CATEGORIES, examHeadline, examSearchText, type ExamCategory, type Exam } from "@/data/exams";
import { AdSlot } from "@/components/ads/AdSlot";

type LangFilter = "all" | TypingLang;

const SOURCE_LABEL = { official: "Official notice", reported: "Commonly reported", practice: "Practice preset" } as const;

const examSearcher = createSearcher(EXAMS, (e) => ({ id: e.id, title: `${e.name} ${e.shortName}`, text: examSearchText(e), boost: e.popular ? 0.12 : 0 }));

export function ExamCard({ e }: { e: Exam }) {
  return (
    <Link href={`/exams/${e.slug}`} className="th-examcard">
      <span className="th-examcard-body">{e.body}{e.region ? ` · ${e.region}` : ""}</span>
      <strong className="th-examcard-name">{e.shortName}</strong>
      <span className="th-examcard-rule">{examHeadline(e)}</span>
      <span className={`th-badge th-badge-${e.source}`}>{SOURCE_LABEL[e.source]}</span>
    </Link>
  );
}

export function ExamCatalog() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") || "");
  const [cat, setCat] = useState<ExamCategory | "all">((params.get("category") as ExamCategory) || "all");
  const [lang, setLang] = useState<LangFilter>("all");

  // Keep the URL shareable (?q=&category=) without adding history entries.
  useEffect(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (cat !== "all") sp.set("category", cat);
    const qs = sp.toString();
    router.replace(qs ? `/exams?${qs}` : "/exams", { scroll: false });
  }, [q, cat, router]);

  // Typo-tolerant search (same engine as the site search): "chls", "hgih court", "deo" all work.
  const { filtered, corrected } = useMemo(() => {
    const base = EXAMS.filter((e) => (cat === "all" || e.category === cat) && (lang === "all" || !!e.languages[lang]));
    if (!q.trim()) return { filtered: base, corrected: null as string | null };
    const r = examSearcher.search(q, 500);
    const allowed = new Set(base.map((e) => e.id));
    return { filtered: r.hits.map((h) => h.item).filter((e) => allowed.has(e.id)), corrected: r.corrected };
  }, [q, cat, lang]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: EXAMS.length };
    for (const e of EXAMS) c[e.category] = (c[e.category] || 0) + 1;
    return c;
  }, []);

  const groups = EXAM_CATEGORIES.map((c) => ({ ...c, exams: filtered.filter((e) => e.category === c.id) })).filter((g) => g.exams.length);

  const catButtons = (cls: string) => (
    <>
      <button className={cls} aria-pressed={cat === "all"} onClick={() => setCat("all")}>
        All exams <span className="th-catalog-count">{counts.all}</span>
      </button>
      {EXAM_CATEGORIES.map((c) => (
        <button key={c.id} className={cls} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
          {c.label} <span className="th-catalog-count">{counts[c.id] || 0}</span>
        </button>
      ))}
    </>
  );

  return (
    <div className="th-catalog-layout">
      <nav className="th-catalog-side" aria-label="Exam categories">
        {catButtons("th-catalog-cat")}
      </nav>
      <div>
        <div className="th-catalog-tools">
          <label className="th-search">
            <span className="th-sr-only">Search exams</span>
            <Search size={18} aria-hidden="true" />
            <input
              className="th-input"
              type="search"
              placeholder="Search by exam, post, state or body — e.g. “clerk up”, “court”, “DEO”"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="th-chips" role="group" aria-label="Language">
            {(["all", ...TYPING_LANGS] as LangFilter[]).map((l) => (
              <button key={l} className="th-chip" aria-pressed={lang === l} onClick={() => setLang(l)}>
                {l === "all" ? "Any language" : LANG_INFO[l].native}
              </button>
            ))}
          </div>
        </div>
        <div className="th-catalog-cats-mobile" role="group" aria-label="Exam categories">
          {catButtons("th-chip")}
        </div>
        <p className="th-faint th-small" aria-live="polite" style={{ marginTop: "0.75rem" }}>
          Showing {filtered.length} of {EXAMS.length}
          {corrected && filtered.length > 0 && <> · showing results for “<strong>{corrected}</strong>”</>}
        </p>
        {groups.length === 0 ? (
          <div className="th-catalog-empty">
            <p>No exam matches “{q}”.</p>
            <p>
              Try the conducting body (SSC, RRB, High Court) or post (clerk, JSA, DEO) — or use the{" "}
              <Link href="/exams/custom-exam-typing-test">custom exam</Link> preset and set your own rules.
            </p>
            <button className="th-btn" onClick={() => { setQ(""); setCat("all"); setLang("all"); }}>
              <X size={16} aria-hidden="true" /> Clear filters
            </button>
          </div>
        ) : (
          groups.map((g, i) => (
            <section key={g.id} className="th-catalog-group" aria-labelledby={`cat-${g.id}`}>
              <h2 id={`cat-${g.id}`}>{g.label}</h2>
              <p>{g.description}</p>
              <ul className="th-examgrid">
                {g.exams.map((e) => (
                  <li key={e.id}><ExamCard e={e} /></li>
                ))}
              </ul>
              {i === 1 && <AdSlot placement="exam-list" />}
            </section>
          ))
        )}
      </div>
    </div>
  );
}
