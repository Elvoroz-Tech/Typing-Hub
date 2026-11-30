"use client";

import { useState } from "react";

/** 1 word = 5 key depressions, 60 minutes: WPM = KDPH ÷ 300. */
export function KdphConverter() {
  const [kdph, setKdph] = useState("8000");
  const [wpm, setWpm] = useState("");
  const fromKdph = Number(kdph) > 0 ? (Number(kdph) / 300).toFixed(1) : "—";
  const fromWpm = Number(wpm) > 0 ? Math.round(Number(wpm) * 300).toLocaleString("en-IN") : "—";
  return (
    <div className="th-calc">
      <label>Key depressions per hour (KDPH)
        <input className="th-input" inputMode="numeric" value={kdph} onChange={(e) => setKdph(e.target.value)} />
      </label>
      <div className="th-calc-result" role="status" aria-live="polite">
        <div className="th-calc-big">≈ {fromKdph} WPM</div>
      </div>
      <label>Words per minute (WPM)
        <input className="th-input" inputMode="decimal" value={wpm} placeholder="e.g. 35" onChange={(e) => setWpm(e.target.value)} />
      </label>
      <div className="th-calc-result" role="status" aria-live="polite">
        <div className="th-calc-big">≈ {fromWpm} KDPH</div>
      </div>
    </div>
  );
}
