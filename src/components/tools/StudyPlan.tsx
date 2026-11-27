"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, CircleCheck, Circle, Printer } from "lucide-react";
import { EXAMS, examLanguages } from "@/data/exams";
import { buildPlan, type Plan, type PlanInput } from "@/lib/shared/coach/plan";
import { readiness } from "@/lib/shared/readiness";
import { getAttempts } from "@/lib/client/examHistory";
import { withAI } from "@/lib/client/ai";
import { lsGet, lsSet } from "@/lib/client/storage";
import { ChipGroup } from "@/components/ui/SimpleControls";
import { useI18n } from "@/components/providers/I18nProvider";
import { usePrint } from "@/components/ui/PrintPortal";

const KEY = "th.plan.v1";
const DONE = "th.plan.done.v1";

export function StudyPlan() {
  const { L, lang } = useI18n();
  const { print, portal } = usePrint();
  const [examId, setExamId] = useState("ssc_chsl");
  const [date, setDate] = useState("");
  const [minutes, setMinutes] = useState(45);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const saved = lsGet<{ examId: string; date: string; minutes: number } | null>(KEY, null);
    if (saved) {
      setExamId(saved.examId);
      setDate(saved.date);
      setMinutes(saved.minutes);
    }
    setLoaded(true);
  }, []);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ai, setAi] = useState(false);
  const exam = EXAMS.find((e) => e.id === examId) || EXAMS[0]!;

  useEffect(() => setDone(lsGet(DONE, {})), []);

  const input: PlanInput = useMemo(() => {
    const lng = examLanguages(exam)[0]!;
    const hist = getAttempts().filter((a) => a.examId === exam.id);
    const r = readiness(hist, exam.id, lng);
    const recent = hist.slice(-5);
    const currentWpm = recent.length ? Math.round(recent.reduce((a, b) => a + b.netWpm, 0) / recent.length) : Math.max(10, exam.languages[lng]!.wpm - 8);
    return { lang, examId: exam.id, examName: exam.shortName, examSlug: exam.slug, required: exam.languages[lng]!.wpm, examDate: date || null, minutesPerDay: minutes, currentWpm, errorsMain: r.errorsMain };
  }, [exam, date, minutes, lang]);

  useEffect(() => {
    if (!loaded) return;
    lsSet(KEY, { examId, date, minutes });
    const local = buildPlan(input);
    setPlan(local);
    setAi(false);
    let alive = true;
    withAI("plan", input, () => local).then((r) => {
      if (alive && r.source !== "fallback" && r.data.days.length === local.days.length) {
        setPlan(r.data);
        setAi(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [input, examId, date, minutes, loaded]);

  const toggle = (k: string) => {
    const next = { ...done, [k]: !done[k] };
    setDone(next);
    lsSet(DONE, next);
  };

  const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="th-hk">
      {portal}
      <div className="th-panel th-exam-setup">
        <label className="th-ctl">
          <span className="th-ctl-label">{L("Your exam", "आपकी परीक्षा")}</span>
          <select className="th-input" value={examId} onChange={(e) => setExamId(e.target.value)}>
            {EXAMS.filter((e) => e.category !== "practice").map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        <label className="th-ctl">
          <span className="th-ctl-label">{L("Exam date (leave empty for a 30-day plan)", "परीक्षा तिथि (30 दिन की योजना के लिए खाली छोड़ें)")}</span>
          <input className="th-input" type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </label>
        <ChipGroup label={L("Minutes per day", "रोज़ कितने मिनट")} value={minutes} options={[20, 30, 45, 60, 90].map((m) => ({ value: m, label: `${m}` }))} onChange={setMinutes} />
      </div>
      {plan && (
        <>
          <div className="th-panel">
            <h2 style={{ marginTop: 0 }}><CalendarDays size={20} aria-hidden="true" /> {L("Your plan", "आपकी योजना")} {ai && <span className="th-ai-badge">AI</span>}</h2>
            <p>{plan.summary}</p>
            <div className="th-plan-phases">
              {plan.phases.map((p) => <span key={p.phase} className={`th-badge th-plan-${p.phase}`}>{p.label}: {fmtDate(p.from)} – {fmtDate(p.to)}</span>)}
            </div>
            <button className="th-btn th-btn-sm" onClick={() => print(<div className="th-print-doc"><h1>{exam.shortName} — {L("study plan", "पढ़ाई योजना")}</h1><p>{plan.summary}</p><table><tbody>{plan.days.map((d) => <tr key={d.date}><th>{fmtDate(d.date)}</th><td>{d.items.map((x) => `☐ ${x.title} (${x.minutes} min)`).join("  ·  ")}</td></tr>)}</tbody></table></div>, "Study plan")}>
              <Printer size={15} aria-hidden="true" /> {L("Print plan", "योजना प्रिंट करें")}
            </button>
          </div>
          <ol className="th-plan-days">
            {plan.days.map((d) => (
              <li key={d.date} className={`th-panel th-plan-day th-plan-${d.phase}`}>
                <h3>{fmtDate(d.date)} <span className="th-faint th-small">· {plan.phases.find((p) => p.phase === d.phase)?.label}</span></h3>
                <ul>
                  {d.items.map((it, i) => {
                    const k = `${d.date}:${i}`;
                    return (
                      <li key={k}>
                        <button type="button" className="th-plan-check" aria-pressed={!!done[k]} onClick={() => toggle(k)} aria-label={L("Mark done", "पूरा हुआ")}>
                          {done[k] ? <CircleCheck size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
                        </button>
                        <span className={done[k] ? "is-done" : undefined}>
                          <Link href={it.href}>{it.title}</Link> <span className="th-faint">· {it.minutes} min</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
