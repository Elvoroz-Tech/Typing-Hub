"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bold, Italic, Underline, AlignCenter, AlignLeft, AlignRight, CheckCircle2, XCircle, Timer, RotateCcw } from "lucide-react";
import { charStats } from "@/lib/shared/scoring";
import { useTypingFocus } from "@/hooks/useTypingFocus";

/**
 * Computer skill-test practice (Delhi Police HCM "computer formatting test",
 * ESIC / AIIMS CPT, RSSB efficiency tests): a Word-style formatting task and
 * an Excel-style data-entry task with a SUM formula.
 */
const LETTER = {
  title: "OFFICE MEMORANDUM",
  body: "Subject: Revised timings for the public dealing counter. It is hereby informed that with effect from 1st December, the public dealing counter will remain open from 10:00 a.m. to 4:00 p.m. on all working days. All section officers are requested to ensure compliance.",
  checks: ["Title is bold", "Title is centred", "The word 'Subject:' is underlined", "Body text matches the original"],
};

const ROWS = [
  ["EMP101", "Anita Verma", "Accounts", "32500"],
  ["EMP102", "Rahul Meena", "Records", "28750"],
  ["EMP103", "Farhan Ali", "Establishment", "30100"],
  ["EMP104", "Kavita Joshi", "Cash", "27400"],
  ["EMP105", "Suresh Pal", "Dispatch", "26800"],
];
const HEAD = ["Employee ID", "Name", "Section", "Salary (₹)"];

export function OfficePractice() {
  const [task, setTask] = useState<"word" | "excel">("word");
  return (
    <>
      <div className="th-chips" role="tablist" style={{ marginBottom: "1rem" }}>
        <button className="th-chip" role="tab" aria-selected={task === "word"} onClick={() => setTask("word")}>Word: format a memo</button>
        <button className="th-chip" role="tab" aria-selected={task === "excel"} onClick={() => setTask("excel")}>Excel: data entry + SUM</button>
      </div>
      {task === "word" ? <WordTask /> : <ExcelTask />}
    </>
  );
}

function useClock(running: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  return [t, setT] as const;
}

function WordTask() {
  const ed = useRef<HTMLDivElement>(null);
  const editorZone = useRef<HTMLElement>(null);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState<null | { results: boolean[]; acc: number }>(null);
  const [t, setT] = useClock(started && !done);
  const cmd = (c: string) => { document.execCommand(c); ed.current?.focus(); };

  const check = () => {
    const el = ed.current!;
    const text = el.innerText.replace(/\s+/g, " ").trim();
    const firstBlock = el.firstElementChild as HTMLElement | null;
    const titleEl = firstBlock || el;
    const titleBold = !!titleEl.querySelector("b, strong") || getComputedStyle(titleEl).fontWeight >= "600";
    const titleCentered = getComputedStyle(titleEl).textAlign === "center" || titleEl.getAttribute("style")?.includes("center") || titleEl.getAttribute("align") === "center";
    const subj = [...el.querySelectorAll("u")].some((u) => u.textContent?.trim().startsWith("Subject"));
    const target = `${LETTER.title} ${LETTER.body}`;
    const cs = charStats(text, target);
    const acc = Math.round((cs.correct / target.length) * 100);
    setDone({ results: [titleBold, !!titleCentered, subj, acc >= 95], acc });
  };

  useTypingFocus({ targetRef: editorZone, inputRef: ed, status: started ? "running" : "idle" });

  return (
    <div className="th-office-task">
      <section className="th-panel">
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Original</h2>
        <p style={{ textAlign: "center", fontWeight: 700 }}>{LETTER.title}</p>
        <p><u>Subject:</u> {LETTER.body.replace("Subject: ", "")}</p>
        <h3 style={{ fontSize: "var(--th-fs-md)" }}>Checklist</h3>
        <ul className="th-tips">
          {LETTER.checks.map((c, i) => (
            <li key={c}>{done ? (done.results[i] ? <CheckCircle2 size={16} color="var(--th-leaf)" aria-label="done" /> : <XCircle size={16} color="var(--th-ribbon)" aria-label="missing" />) : null} {c}</li>
          ))}
        </ul>
        {done && <p className="th-small">Text accuracy {done.acc}% · time {t}s</p>}
      </section>
      <section ref={editorZone} data-typing-zone>
        <div className="th-office-toolbar" role="toolbar" aria-label="Formatting">
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("bold"); }} aria-label="Bold"><Bold size={18} /></button>
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("italic"); }} aria-label="Italic"><Italic size={18} /></button>
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("underline"); }} aria-label="Underline"><Underline size={18} /></button>
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("justifyLeft"); }} aria-label="Align left"><AlignLeft size={18} /></button>
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("justifyCenter"); }} aria-label="Centre"><AlignCenter size={18} /></button>
          <button className="th-icon-btn" onMouseDown={(e) => { e.preventDefault(); cmd("justifyRight"); }} aria-label="Align right"><AlignRight size={18} /></button>
          <span className="th-badge" style={{ marginLeft: "auto" }}><Timer size={13} aria-hidden="true" /> {t}s</span>
        </div>
        <div
          ref={ed}
          className="th-office-editor"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Type and format the memo here. Put the title on the first line."
          onInput={() => !started && setStarted(true)}
          onPaste={(e) => e.preventDefault()}
        ><div><br /></div></div>
        <div className="th-results-actions" style={{ marginTop: "0.75rem" }}>
          <button className="th-btn th-btn-primary" onClick={check}>Check my document</button>
          <button className="th-btn" onClick={() => { ed.current!.innerHTML = "<div><br></div>"; setDone(null); setStarted(false); setT(0); }}><RotateCcw size={16} aria-hidden="true" /> Start over</button>
        </div>
        <p className="th-small th-faint">Tip: type the title, press Enter, then select it to make it bold and centred. Select “Subject:” and underline it.</p>
      </section>
    </div>
  );
}

function ExcelTask() {
  const [grid, setGrid] = useState<string[][]>(() => Array.from({ length: ROWS.length + 1 }, () => Array(4).fill("")));
  const [started, setStarted] = useState(false);
  const [checked, setChecked] = useState(false);
  const [t, setT] = useClock(started && !checked);
  const total = ROWS.reduce((a, r) => a + Number(r[3]), 0);

  const evalCell = (v: string): string => {
    const m = v.trim().toUpperCase().match(/^=SUM\(D(\d)\s*:\s*D(\d)\)$/);
    if (!m) return v;
    const [a, b] = [Number(m[1]) - 2, Number(m[2]) - 2];
    let s = 0;
    for (let i = Math.max(0, a); i <= Math.min(ROWS.length - 1, b); i++) s += Number(grid[i]?.[3] || 0);
    return String(s);
  };
  const score = useMemo(() => {
    let ok = 0;
    ROWS.forEach((r, i) => r.forEach((v, j) => { if ((grid[i][j] || "").trim() === v) ok++; }));
    const totalOk = evalCell(grid[ROWS.length][3]) === String(total);
    const usedFormula = /^=SUM\(/i.test(grid[ROWS.length][3].trim());
    return { ok, of: ROWS.length * 4, totalOk, usedFormula };
  }, [grid, total]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i: number, j: number, v: string) => {
    if (!started) setStarted(true);
    setGrid((g) => g.map((row, ri) => (ri === i ? row.map((c, ci) => (ci === j ? v.slice(0, 40) : c)) : row)));
  };

  return (
    <div className="th-office-task">
      <section className="th-panel">
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Enter this data</h2>
        <div className="th-table-wrap">
          <table className="th-table"><thead><tr>{HEAD.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{ROWS.map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody></table>
        </div>
        <p className="th-small">Then put the total salary in the last row using a formula like <code>=SUM(D2:D6)</code>.</p>
        {checked && (
          <p className="th-small">
            {score.ok}/{score.of} cells correct · total {score.totalOk ? "correct" : "wrong"}{score.usedFormula ? " (formula used)" : " (no formula — exams usually require one)"} · {t}s
          </p>
        )}
      </section>
      <section>
        <div className="th-table-wrap">
          <table className="th-sheet-grid">
            <thead><tr><th /> {["A", "B", "C", "D"].map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              <tr><th>1</th>{HEAD.map((h) => <td key={h}><input value={h} readOnly aria-label={h} /></td>)}</tr>
              {grid.map((row, i) => (
                <tr key={i}>
                  <th>{i + 2}</th>
                  {row.map((v, j) => {
                    const isTotal = i === ROWS.length;
                    if (isTotal && j < 3) return <td key={j}>{j === 2 ? <input value="Total" readOnly aria-label="Total label" /> : null}</td>;
                    return (
                      <td key={j}>
                        <input value={checked && isTotal ? evalCell(v) : v} onChange={(e) => set(i, j, e.target.value)} onFocus={() => setChecked(false)} aria-label={`Cell ${"ABCD"[j]}${i + 2}`} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="th-results-actions" style={{ marginTop: "0.75rem" }}>
          <button className="th-btn th-btn-primary" onClick={() => setChecked(true)}>Check my sheet</button>
          <button className="th-btn" onClick={() => { setGrid(Array.from({ length: ROWS.length + 1 }, () => Array(4).fill(""))); setChecked(false); setStarted(false); setT(0); }}><RotateCcw size={16} aria-hidden="true" /> Start over</button>
          <span className="th-badge"><Timer size={13} aria-hidden="true" /> {t}s</span>
        </div>
      </section>
    </div>
  );
}
