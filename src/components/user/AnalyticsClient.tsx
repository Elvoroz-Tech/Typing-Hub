"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Flame, Gauge, Target, Clock, Trophy, Star } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { ACHIEVEMENTS, levelFromXp } from "@/lib/shared/progress";
import { examById } from "@/data/exams";
import { Icon } from "@/components/ui/Icon";
import { HandGuide } from "@/components/typing/HandGuide";
import { useModern } from "@/lib/client/vizPrefs";
import { ModernSwitch } from "@/components/viz/ModernSwitch";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import type { Recent } from "./AnalyticsModern";

const AnalyticsModern = dynamic(() => import("./AnalyticsModern").then((m) => m.AnalyticsModern), { ssr: false, loading: () => <div className="th-chart-skel" style={{ height: 480 }} /> });

const TrendChart = dynamic(() => import("./TrendChart"), { ssr: false, loading: () => <div className="th-chart-skel" /> });

interface Row { _id: string; kind: string; examId?: string | null; mode?: string; language: string; wpm: number; accuracy: number; durationSec: number; passed?: boolean | null; netWpm?: number | null; createdAt: string }
interface Data {
  items: Row[];
  total: number;
  pages: number;
  daily: { _id: string; tests: number; avgWpm: number; bestWpm: number; avgAcc: number; seconds: number; open?: number; close?: number; low?: number }[];
  byKind: { _id: string; tests: number; avgWpm: number; avgAcc?: number; seconds?: number }[];
  hours?: { _id: { d: number; h: number }; tests: number; avgWpm: number }[];
  recent?: Recent[];
  problemKeys: Record<string, number>;
}

export function AnalyticsClient() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [modern] = useModern();

  useEffect(() => {
    let alive = true;
    api<Data>(`/api/user/profile/results?days=${days}&page=${page}&limit=15`).then((r) => {
      if (!alive) return;
      if (r.ok) setData(r.data);
      else setErr(r.data.message || "Couldn't load your progress.");
    });
    return () => { alive = false; };
  }, [days, page]);

  const lvl = user ? levelFromXp(user.xp) : null;
  const calendar = useMemo(() => {
    const map = new Map((data?.daily || []).map((d) => [d._id, d.tests]));
    const out: { day: string; n: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const k = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
      out.push({ day: k, n: map.get(k) || 0 });
    }
    return out;
  }, [data, days]);

  if (!user) return <div className="th-empty">Sign in to see your progress.</div>;
  const unlocked = new Set(user.achievements.map((a) => a.id));
  const hours = Math.round((user.totalTime / 3600) * 10) / 10;

  return (
    <>
      <div className="th-dash-toggle"><ModernSwitch /></div>
      {modern ? (
        <>
          <div className="th-chips" style={{ marginBottom: "1rem" }} role="group" aria-label="Time range">
            {[7, 30, 90, 365].map((d) => <button key={d} className="th-chip" aria-pressed={days === d} onClick={() => { setDays(d); setPage(1); }}>{d === 365 ? "1 year" : `${d} days`}</button>)}
          </div>
          {err && <div className="th-form-error">{err}</div>}
          {!data ? (
            <div className="th-chart-skel" style={{ height: 480 }} />
          ) : (
            <ErrorBoundary label="The progress dashboard">
              <AnalyticsModern data={data} user={user} days={days} />
            </ErrorBoundary>
          )}
        </>
      ) : (
      <>
      <div className="th-kpis">
        <div className="th-kpi"><div className="th-kpi-val"><Gauge size={20} aria-hidden="true" /> {user.bestWPM}</div><div className="th-kpi-lbl">best WPM</div></div>
        <div className="th-kpi"><div className="th-kpi-val"><Target size={20} aria-hidden="true" /> {user.bestAccuracy}%</div><div className="th-kpi-lbl">best accuracy</div></div>
        <div className="th-kpi"><div className="th-kpi-val"><Flame size={20} aria-hidden="true" /> {user.streak.current}</div><div className="th-kpi-lbl">day streak (best {user.streak.longest})</div></div>
        <div className="th-kpi"><div className="th-kpi-val"><Trophy size={20} aria-hidden="true" /> {user.totalTests}</div><div className="th-kpi-lbl">tests finished</div></div>
        <div className="th-kpi"><div className="th-kpi-val"><Clock size={20} aria-hidden="true" /> {hours}h</div><div className="th-kpi-lbl">time practiced</div></div>
        <div className="th-kpi">
          <div className="th-kpi-val"><Star size={20} aria-hidden="true" /> Lv {lvl?.level}</div>
          <div className="th-xpbar"><span style={{ width: `${lvl ? (lvl.intoLevel / lvl.needed) * 100 : 0}%` }} /></div>
          <div className="th-kpi-lbl">{lvl?.intoLevel}/{lvl?.needed} XP to next level</div>
        </div>
      </div>

      <div className="th-chips" style={{ marginBottom: "1rem" }} role="group" aria-label="Time range">
        {[7, 30, 90, 365].map((d) => <button key={d} className="th-chip" aria-pressed={days === d} onClick={() => { setDays(d); setPage(1); }}>{d === 365 ? "1 year" : `${d} days`}</button>)}
      </div>
      {err && <div className="th-form-error">{err}</div>}

      <div className="th-dash-grid">
        <section className="th-panel" style={{ gridColumn: "1 / -1" }}>
          <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Speed & accuracy</h2>
          {data && data.daily.length ? <TrendChart daily={data.daily} /> : <p className="th-muted">No tests in this period yet. <Link href="/">Take a test</Link> to start your chart.</p>}
        </section>
        <section className="th-panel">
          <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Practice calendar</h2>
          <div className="th-heatcal" aria-label="Tests per day">
            {calendar.map((c) => (
              <span key={c.day} title={`${c.day}: ${c.n} test${c.n === 1 ? "" : "s"}`} style={{ background: c.n ? `color-mix(in srgb, var(--th-leaf) ${Math.min(100, 25 + c.n * 15)}%, var(--th-bg-sunken))` : undefined }} />
            ))}
          </div>
          <p className="th-small th-muted" style={{ marginTop: "0.75rem" }}>This week: {user.weeklyGoal.done}/{user.weeklyGoal.target} tests toward your weekly goal.</p>
        </section>
        <section className="th-panel">
          <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Weak keys</h2>
          {data && Object.keys(data.problemKeys).length ? (
            <>
              <HandGuide nextChar="" showHands={false} showZones={false} heat={data.problemKeys} className="th-hands-mini" />
              <Link className="th-btn th-btn-sm" href={`/drills?keys=${encodeURIComponent(Object.entries(data.problemKeys).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k).filter((k) => /^[a-z;,./']$/i.test(k)).join(""))}`}>Drill these keys</Link>
            </>
          ) : <p className="th-muted">Finish a few tests and your most-missed keys will show here.</p>}
        </section>
      </div>

      </>
      )}

      <section className="th-panel" style={{ marginTop: "1rem" }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>Achievements ({unlocked.size}/{ACHIEVEMENTS.length})</h2>
        <div className="th-ach-grid">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.id} className={`th-ach${unlocked.has(a.id) ? "" : " is-locked"}`}>
              <span className="th-ach-ico"><Icon name={a.icon} size={18} /></span>
              <div><strong>{a.title}</strong><span>{a.description}</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="th-panel" style={{ marginTop: "1rem" }}>
        <h2 style={{ fontSize: "var(--th-fs-lg)" }}>History</h2>
        {!data ? <div className="th-spinner" /> : data.items.length === 0 ? <p className="th-muted">Nothing here yet.</p> : (
          <div className="th-table-wrap">
            <table className="th-table">
              <thead><tr><th>Date</th><th>Type</th><th>Language</th><th>WPM</th><th>Accuracy</th><th>Duration</th><th>Result</th></tr></thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r._id}>
                    <td>{new Date(r.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>{r.kind === "exam" ? examById(r.examId || "")?.shortName || "Exam" : r.kind === "game" ? `Game · ${r.mode}` : r.kind[0].toUpperCase() + r.kind.slice(1)}</td>
                    <td>{r.language === "hindi" ? "हिंदी" : "English"}</td>
                    <td>{Math.round(r.netWpm ?? r.wpm)}</td>
                    <td>{Math.round(r.accuracy)}%</td>
                    <td>{Math.round(r.durationSec)}s</td>
                    <td>{r.passed == null ? "—" : r.passed ? <span className="th-badge th-badge-pass">Pass</span> : <span className="th-badge th-badge-fail">Not yet</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="th-chips" style={{ marginTop: "0.75rem" }}>
            <button className="th-chip" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="th-small th-muted" style={{ alignSelf: "center" }}>Page {page} of {data.pages}</span>
            <button className="th-chip" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </section>
    </>
  );
}
