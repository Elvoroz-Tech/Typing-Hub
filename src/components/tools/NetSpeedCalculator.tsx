"use client";

import { useMemo, useState } from "react";

interface ExamOpt { slug: string; shortName: string; english?: number; hindi?: number; model: string }

/**
 * Net speed under the SSC-style word model:
 *   mistakes = full + half/2,  net WPM = (words typed − mistakes) ÷ minutes.
 * (The exact rule per exam is on its own page — this calculator is for quick checks.)
 */
export function NetSpeedCalculator({ exams }: { exams: ExamOpt[] }) {
  const [words, setWords] = useState("350");
  const [full, setFull] = useState("4");
  const [half, setHalf] = useState("6");
  const [mins, setMins] = useState("10");
  const [slug, setSlug] = useState("");
  const [lang, setLang] = useState<"english" | "hindi">("english");

  const r = useMemo(() => {
    const w = Math.max(0, Number(words) || 0);
    const f = Math.max(0, Number(full) || 0);
    const h = Math.max(0, Number(half) || 0);
    const m = Math.max(0.1, Number(mins) || 0);
    const mistakes = f + h / 2;
    const net = Math.max(0, (w - mistakes) / m);
    const gross = w / m;
    const errPct = w > 0 ? (mistakes / w) * 100 : 0;
    return { mistakes, net, gross, errPct };
  }, [words, full, half, mins]);

  const exam = exams.find((e) => e.slug === slug);
  const need = exam ? exam[lang] : undefined;

  return (
    <div className="th-calc">
      <label>Words typed in total (gross, 1 word = 5 keystrokes)
        <input className="th-input" inputMode="numeric" value={words} onChange={(e) => setWords(e.target.value)} />
      </label>
      <label>Full mistakes (missing, extra or wrong words)
        <input className="th-input" inputMode="numeric" value={full} onChange={(e) => setFull(e.target.value)} />
      </label>
      <label>Half mistakes (spelling slip, capitalisation, punctuation)
        <input className="th-input" inputMode="numeric" value={half} onChange={(e) => setHalf(e.target.value)} />
      </label>
      <label>Test duration (minutes)
        <input className="th-input" inputMode="decimal" value={mins} onChange={(e) => setMins(e.target.value)} />
      </label>
      <label>Compare with an exam (optional)
        <select className="th-input" value={slug} onChange={(e) => setSlug(e.target.value)}>
          <option value="">— none —</option>
          {exams.map((e) => <option key={e.slug} value={e.slug}>{e.shortName}</option>)}
        </select>
      </label>
      {exam && (
        <label>Language
          <select className="th-input" value={lang} onChange={(e) => setLang(e.target.value as "english" | "hindi")}>
            {exam.english != null && <option value="english">English ({exam.english} WPM)</option>}
            {exam.hindi != null && <option value="hindi">Hindi ({exam.hindi} WPM)</option>}
          </select>
        </label>
      )}
      <div className="th-calc-result" role="status" aria-live="polite">
        <div className="th-calc-big">{r.net.toFixed(1)} net WPM</div>
        <p>Gross {r.gross.toFixed(1)} WPM · mistakes counted {r.mistakes} · error rate {r.errPct.toFixed(1)}%</p>
        {need != null && (
          <p>
            <strong>{r.net >= need ? "Speed requirement met" : `${(need - r.net).toFixed(1)} WPM short`}</strong> for {exam!.shortName} ({need} WPM). Mistake limits also apply — see the exam page.
          </p>
        )}
      </div>
    </div>
  );
}
