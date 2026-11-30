"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

interface Row { slug: string; shortName: string; body: string; english?: number; hindi?: number; mode: "either" | "both" }

export function ExamSpeedFinder({ rows }: { rows: Row[] }) {
  const [en, setEn] = useState("30");
  const [hi, setHi] = useState("");
  const e = Number(en) || 0;
  const h = Number(hi) || 0;

  const { pass, near } = useMemo(() => {
    const ok = (r: Row) => {
      const needEn = r.english, needHi = r.hindi;
      const enOk = needEn != null && e >= needEn;
      const hiOk = needHi != null && h >= needHi;
      return r.mode === "both" ? (needEn == null || enOk) && (needHi == null || hiOk) : enOk || hiOk;
    };
    const gap = (r: Row) => Math.min(...[r.english != null ? r.english - e : Infinity, r.hindi != null && h > 0 ? r.hindi - h : Infinity]);
    const pass = rows.filter(ok);
    const near = rows.filter((r) => !ok(r) && gap(r) > 0 && gap(r) <= 5);
    return { pass, near };
  }, [rows, e, h]);

  return (
    <div>
      <div className="th-calc">
        <label>Your net English typing speed (WPM)
          <input className="th-input" inputMode="numeric" value={en} onChange={(x) => setEn(x.target.value)} />
        </label>
        <label>Your net Hindi typing speed (WPM) — leave empty if you don’t type Hindi
          <input className="th-input" inputMode="numeric" value={hi} onChange={(x) => setHi(x.target.value)} />
        </label>
      </div>
      <h2>{pass.length} exam presets your speed meets</h2>
      <ul className="th-guide-list" aria-live="polite">
        {pass.map((r) => <li key={r.slug}><Link href={`/exams/${r.slug}`}><strong>{r.shortName}</strong>{r.body} · {[r.english != null && `English ${r.english}`, r.hindi != null && `Hindi ${r.hindi}`].filter(Boolean).join(" / ")} WPM</Link></li>)}
      </ul>
      {near.length > 0 && (
        <>
          <h2>Within 5 WPM of your speed</h2>
          <ul className="th-guide-list">
            {near.map((r) => <li key={r.slug}><Link href={`/exams/${r.slug}`}><strong>{r.shortName}</strong>{r.body} · {[r.english != null && `English ${r.english}`, r.hindi != null && `Hindi ${r.hindi}`].filter(Boolean).join(" / ")} WPM</Link></li>)}
          </ul>
        </>
      )}
    </div>
  );
}
