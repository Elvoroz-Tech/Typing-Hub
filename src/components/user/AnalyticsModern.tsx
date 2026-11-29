"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Gauge as GaugeIcon, Target, Flame, Trophy, Clock, Star, TrendingUp, CalendarDays, Activity, Keyboard as KeyboardIcon, Layers, Waves, Sparkles, GitCompareArrows, Filter, Medal, ArrowRight } from "lucide-react";
import { examById } from "@/data/exams";
import { levelFromXp } from "@/lib/shared/progress";
import { HandGuide } from "@/components/typing/HandGuide";
import { VizCard, VizEmpty, Seg, fmt } from "@/components/viz/core";
import { LineChart } from "@/components/viz/LineChart";
import { Gauge, Donut, Radar } from "@/components/viz/Radial";
import { Bars, Bullet, Dumbbell, Slope, Waterfall, Treemap, Marimekko } from "@/components/viz/Rect";
import { Sankey } from "@/components/viz/Flow";
import { Violin, Bubble, Heatmap, CalendarHeat, Stream, Candles, Bump, Parallel, Kpi } from "@/components/viz/Dist";
import type { ClientUser as PublicUser } from "@/components/providers/AuthProvider";

export interface Recent {
  _id: string;
  kind: string;
  examId?: string | null;
  language: string;
  durationSec: number;
  wpm: number;
  rawWpm?: number;
  netWpm?: number | null;
  accuracy: number;
  consistency?: number | null;
  passed?: boolean | null;
  problemKeys?: Record<string, number>;
  createdAt: string;
}
export interface Daily { _id: string; tests: number; avgWpm: number; bestWpm: number; avgAcc: number; seconds: number; open?: number; close?: number; low?: number }
export interface ModernData {
  daily: Daily[];
  byKind: { _id: string; tests: number; avgWpm: number; avgAcc?: number; seconds?: number }[];
  hours?: { _id: { d: number; h: number }; tests: number; avgWpm: number }[];
  recent?: Recent[];
  problemKeys: Record<string, number>;
}

const KIND_LABEL: Record<string, string> = { practice: "Practice", exam: "Exam", drill: "Drill", daily: "Daily", game: "Game" };
const KIND_C: Record<string, string> = { practice: "var(--th-indigo)", exam: "var(--th-marigold)", drill: "var(--th-leaf)", daily: "#8b5cf6", game: "#ec4899" };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const dayLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const speed = (r: Recent) => Math.round(r.netWpm ?? r.wpm);

export function AnalyticsModern({ data, user, days }: { data: ModernData; user: PublicUser; days: number }) {
  const recentAll = useMemo(() => data.recent ?? [], [data.recent]);
  const [kind, setKind] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [trendView, setTrendView] = useState<"line" | "candles">("line");
  const recent = kind ? recentAll.filter((r) => r.kind === kind) : recentAll;
  const lvl = levelFromXp(user.xp);
  const daily = data.daily;
  const [now] = useState(() => Date.now());

  const calendar = useMemo(() => {
    const map = new Map(daily.map((d) => [d._id, d]));
    const out: { day: string; n: number; extra?: string }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const k = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(now - i * 86400000));
      const d = map.get(k);
      out.push({ day: k, n: d?.tests ?? 0, extra: d ? `avg ${Math.round(d.avgWpm)} WPM · best ${Math.round(d.bestWpm)} · ${Math.round(d.avgAcc)}%` : undefined });
    }
    return out;
  }, [daily, days, now]);

  // first half vs second half of the period
  const halves = useMemo(() => {
    if (recentAll.length < 4) return null;
    const mid = Math.floor(recentAll.length / 2);
    const a = recentAll.slice(0, mid);
    const b = recentAll.slice(mid);
    const m = (xs: Recent[], f: (r: Recent) => number) => Math.round(avg(xs.map(f)) * 10) / 10;
    return [
      { id: "wpm", label: "Speed", a: m(a, speed), b: m(b, speed), unit: "" },
      { id: "acc", label: "Accuracy", a: m(a, (r) => r.accuracy), b: m(b, (r) => r.accuracy), unit: "%" },
      { id: "con", label: "Consistency", a: m(a.filter((r) => r.consistency != null), (r) => r.consistency!), b: m(b.filter((r) => r.consistency != null), (r) => r.consistency!), unit: "%" },
      { id: "dur", label: "Test length", a: m(a, (r) => r.durationSec / 60), b: m(b, (r) => r.durationSec / 60), unit: " min" },
    ];
  }, [recentAll]);

  // weekly change waterfall
  const weekly = useMemo(() => {
    const weeks = new Map<string, number[]>();
    for (const r of recentAll) {
      // Monday of the week, in India time, as YYYY-MM-DD
      const local = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(r.createdAt))}T00:00:00Z`);
      local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
      const k = local.toISOString().slice(0, 10);
      weeks.set(k, [...(weeks.get(k) ?? []), speed(r)]);
    }
    const list = [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ k, v: Math.round(avg(v)) })).slice(-6);
    if (list.length < 2) return null;
    return [
      { id: "s", label: dayLabel(list[0]!.k), value: list[0]!.v, kind: "start" as const, hint: `Week of ${dayLabel(list[0]!.k)} — your average speed` },
      ...list.slice(1).map((w, i) => ({ id: w.k, label: dayLabel(w.k), value: w.v - list[i]!.v, kind: "delta" as const, hint: `Week of ${dayLabel(w.k)} · avg ${w.v} WPM` })),
      { id: "now", label: "Now", value: list[list.length - 1]!.v, kind: "total" as const },
    ];
  }, [recentAll]);

  // weak-key ranking over the last tests that stored keys
  const bump = useMemo(() => {
    const runs = recentAll.filter((r) => r.problemKeys && Object.keys(r.problemKeys).length).slice(-8);
    if (runs.length < 3) return null;
    const rankOf = (k: Record<string, number>) => Object.entries(k).sort((x, y) => y[1] - x[1]).map(([key]) => key);
    const top = rankOf(data.problemKeys).slice(0, 6);
    return {
      x: runs.map((_, i) => (i === runs.length - 1 ? "Latest" : `−${runs.length - 1 - i}`)),
      items: top.map((k) => ({ id: k, label: k, ranks: runs.map((r) => { const i = rankOf(r.problemKeys!).indexOf(k); return i >= 0 && i < 8 ? i + 1 : null; }) })),
    };
  }, [recentAll, data.problemKeys]);

  // exams: average and best against the requirement
  const exams = useMemo(() => {
    const by = new Map<string, Recent[]>();
    for (const r of recentAll) if (r.kind === "exam" && r.examId) by.set(`${r.examId}|${r.language}`, [...(by.get(`${r.examId}|${r.language}`) ?? []), r]);
    return [...by.entries()]
      .map(([k, rs]) => {
        const [id, lang] = k.split("|") as [string, string];
        const ex = examById(id);
        const req = (ex?.languages as Record<string, { wpm: number } | undefined> | undefined)?.[lang]?.wpm;
        return ex && req ? { id: k, label: `${ex.shortName}${lang === "hindi" ? " (हिंदी)" : ""}`, value: Math.round(avg(rs.map(speed))), best: Math.max(...rs.map(speed)), target: req, n: rs.length, passed: rs.filter((r) => r.passed).length } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .slice(0, 8);
  }, [recentAll]);

  const kinds = data.byKind.filter((k) => k.tests > 0).sort((a, b) => b.tests - a.tests);
  const totalTests = kinds.reduce((a, k) => a + k.tests, 0);
  const weak = Object.entries(data.problemKeys).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const drill = weak.map(([k]) => k).filter((k) => /^[a-z;,./']$/i.test(k)).slice(0, 8).join("");
  const sparkDays = daily.slice(-14);
  const periodAvg = Math.round(avg(recentAll.map(speed)));
  const periodAcc = Math.round(avg(recentAll.map((r) => r.accuracy)) * 10) / 10;
  const dayTests = day ? recentAll.filter((r) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(r.createdAt)) === day) : [];

  const profile = [
    { id: "speed", label: "Speed", hint: "Average speed vs 80 WPM", v: Math.min(100, (periodAvg / 80) * 100) },
    { id: "acc", label: "Accuracy", hint: "Average accuracy (90% → 0, 100% → 100)", v: Math.max(0, (periodAcc - 90) * 10) },
    { id: "con", label: "Consistency", hint: "Average consistency", v: avg(recentAll.filter((r) => r.consistency != null).map((r) => r.consistency!)) },
    { id: "habit", label: "Habit", hint: "Days practised in this period", v: Math.min(100, (daily.length / Math.min(days, 30)) * 100) },
    { id: "stamina", label: "Stamina", hint: "Average test length vs 10 minutes", v: Math.min(100, (avg(recentAll.map((r) => r.durationSec)) / 600) * 100) },
    { id: "variety", label: "Variety", hint: "Different kinds of practice used", v: (kinds.length / 5) * 100 },
  ];

  if (!recentAll.length && !daily.length) {
    return <div className="th-empty">No tests in this period yet. <Link href="/">Take a test</Link> and your dashboard fills up here.</div>;
  }

  return (
    <div className="th-vdash">
      <div className="th-kpi2-row">
        <Kpi label="Average speed" value={periodAvg} unit="WPM" icon={<GaugeIcon size={13} />} spark={sparkDays.map((d) => Math.round(d.avgWpm))} hint={`Last ${days === 365 ? "year" : `${days} days`}`} />
        <Kpi label="Best ever" value={user.bestWPM} unit="WPM" c="var(--th-marigold)" icon={<Trophy size={13} />} spark={sparkDays.map((d) => Math.round(d.bestWpm))} />
        <Kpi label="Accuracy" value={periodAcc} unit="%" decimals={1} c="var(--th-leaf)" icon={<Target size={13} />} spark={sparkDays.map((d) => Math.round(d.avgAcc))} />
        <Kpi label="Tests" value={totalTests} c="#8b5cf6" icon={<Activity size={13} />} spark={sparkDays.map((d) => d.tests)} hint={`${user.totalTests} all time`} />
        <Kpi label="Streak" value={user.streak.current} unit="days" c="var(--th-ribbon)" icon={<Flame size={13} />} hint={`Longest ${user.streak.longest}`} />
        <Kpi label="Practised" value={Math.round((user.totalTime / 3600) * 10) / 10} unit="h" decimals={1} c="#0ea5e9" icon={<Clock size={13} />} spark={sparkDays.map((d) => Math.round(d.seconds / 60))} />
      </div>

      {kind && (
        <p className="th-dash-filter">
          <Filter size={14} /> Showing only <b>{KIND_LABEL[kind] ?? kind}</b> tests in the charts that support it.{" "}
          <button type="button" className="th-linkbtn" onClick={() => setKind(null)}>Show all</button>
        </p>
      )}

      <div className="th-viz-grid2">
        <VizCard
          span="full"
          name="speed-trend"
          icon={<TrendingUp size={17} />}
          title="Speed and accuracy over time"
          subtitle={trendView === "line" ? "Drag to zoom · double-click to reset · click the legend to hide a line" : "Each candle is one day: first test → last test, whiskers = slowest and fastest"}
          info="Line view: daily average and best speed, with accuracy on the right axis. Candle view: green candles are days you finished faster than you started."
          actions={<Seg label="View" value={trendView} onChange={setTrendView} options={[{ id: "line", label: "Lines" }, { id: "candles", label: "Candles" }]} />}
        >
          {({ width, expanded }) =>
            daily.length < 2 ? (
              <VizEmpty>Practise on two different days to see a trend.</VizEmpty>
            ) : trendView === "line" ? (
              <LineChart
                width={width}
                height={expanded ? 460 : 280}
                x={daily.map((d) => d._id)}
                xLabel={(v) => dayLabel(String(v))}
                rightDomain={[Math.max(0, Math.floor(Math.min(...daily.map((d) => d.avgAcc)) - 5)), 100]}
                series={[
                  { id: "avg", label: "Average speed", c: "var(--th-indigo)", values: daily.map((d) => Math.round(d.avgWpm)), area: true, unit: " WPM" },
                  { id: "best", label: "Best speed", c: "var(--th-marigold)", values: daily.map((d) => Math.round(d.bestWpm)), dashed: true, unit: " WPM" },
                  { id: "acc", label: "Accuracy", c: "var(--th-leaf)", values: daily.map((d) => Math.round(d.avgAcc * 10) / 10), right: true, unit: "%" },
                ]}
              />
            ) : (
              <Candles width={width} height={expanded ? 460 : 280} days={daily.map((d) => ({ day: d._id, open: Math.round(d.open ?? d.avgWpm), close: Math.round(d.close ?? d.avgWpm), high: Math.round(d.bestWpm), low: Math.round(d.low ?? d.avgWpm), n: d.tests }))} />
            )
          }
        </VizCard>

        <VizCard span={2} name="practice-calendar" icon={<CalendarDays size={17} />} title="Practice calendar" subtitle="Darker = more tests · click a day to see its tests" info="Every square is a day. A full row of green is a habit — short daily practice beats one long weekend session.">
          {({ width }) => (
            <>
              <CalendarHeat width={width} days={calendar} onSelect={(d) => setDay(day === d ? null : d)} />
              {day && (
                <div className="th-dash-day">
                  <b>{new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</b>
                  {dayTests.length ? (
                    <ul>
                      {dayTests.map((r) => (
                        <li key={r._id}>
                          <i style={{ background: KIND_C[r.kind] }} />
                          {new Date(r.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} · {r.kind === "exam" ? examById(r.examId || "")?.shortName ?? "Exam" : KIND_LABEL[r.kind] ?? r.kind} · <b>{speed(r)} WPM</b> · {Math.round(r.accuracy)}%
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="th-muted"> — no tests</span>
                  )}
                </div>
              )}
              <p className="th-small th-muted" style={{ marginTop: "0.6rem" }}>This week: {user.weeklyGoal.done}/{user.weeklyGoal.target} tests toward your weekly goal.</p>
            </>
          )}
        </VizCard>

        <VizCard name="level" icon={<Star size={17} />} title={`Level ${lvl.level}`} subtitle={`${lvl.intoLevel} / ${lvl.needed} XP to the next level`} info="You earn XP for every finished test, more for longer and more accurate ones.">
          {() => (
            <div style={{ display: "grid", placeItems: "center", gap: "0.6rem" }}>
              <Gauge value={lvl.intoLevel} max={lvl.needed} label="XP" unit="" c="var(--th-marigold)" />
              <Bullet width={260} rows={[{ id: "goal", label: "Weekly goal", value: user.weeklyGoal.done, target: user.weeklyGoal.target, max: Math.max(user.weeklyGoal.target * 1.4, user.weeklyGoal.done), ranges: [user.weeklyGoal.target * 0.5, user.weeklyGoal.target, 999], unit: " tests" }]} />
            </div>
          )}
        </VizCard>

        <VizCard name="kinds" icon={<Layers size={17} />} title="What you practise" subtitle="Click a slice to filter the charts below" info="Split of your tests by type. Clicking a slice filters the scatter, distribution and parallel charts.">
          {() =>
            kinds.length ? (
              <Donut data={kinds.map((k) => ({ id: k._id, label: KIND_LABEL[k._id] ?? k._id, value: k.tests, c: KIND_C[k._id], hint: `avg ${Math.round(k.avgWpm)} WPM` }))} center={{ value: String(totalTests), label: "tests" }} selected={kind} onSelect={setKind} />
            ) : (
              <VizEmpty>No tests yet.</VizEmpty>
            )
          }
        </VizCard>

        <VizCard name="profile" icon={<Sparkles size={17} />} title="Your progress profile" subtitle="Six habits of fast, accurate typists (0–100)" info="Speed, accuracy and consistency come from your tests; habit is how many days you practised; stamina is how long your tests are; variety is how many kinds of practice you use.">
          {({ width }) => <Radar size={Math.min(width, 330)} axes={profile.map((p) => ({ id: p.id, label: p.label, hint: p.hint }))} series={[{ id: "me", label: "You", c: "var(--th-indigo)", values: profile.map((p) => Math.round(p.v)) }]} />}
        </VizCard>

        <VizCard name="when" icon={<Clock size={17} />} title="When you practise" subtitle="Weekday × hour (India time) · darker = more tests" info="Find your best time slot — many people are faster in the morning.">
          {({ width }) => {
            const h = data.hours ?? [];
            if (!h.length) return <VizEmpty>No data yet.</VizEmpty>;
            const get = (d: number, hr: number) => h.find((x) => x._id.d === d + 1 && x._id.h === hr);
            return (
              <Heatmap
                width={width}
                rows={DOW}
                cols={Array.from({ length: 24 }, (_, i) => (i % 6 === 0 ? `${i}h` : ""))}
                cell={16}
                c="#8b5cf6"
                unit=" tests"
                value={(r, c) => get(r, c)?.tests ?? 0}
                label={(r, c) => { const x = get(r, c); return `${DOW[r]} ${c}:00–${c + 1}:00 · ${x ? `${x.tests} test${x.tests === 1 ? "" : "s"}, avg ${Math.round(x.avgWpm)} WPM` : "no tests"}`; }}
              />
            );
          }}
        </VizCard>

        <VizCard name="weak-keys" icon={<KeyboardIcon size={17} />} title="Keys you miss most" subtitle="All-time mistakes per key" info="Keys you got wrong most often across all your tests.">
          {({ width }) =>
            weak.length ? (
              <>
                <Bars width={width} valueLabel="Mistakes" data={weak.slice(0, 8).map(([k, n]) => ({ id: k, label: k === " " ? "Space" : k, value: n, c: "var(--th-ribbon)" }))} />
                <HandGuide nextChar="" showHands={false} showZones={false} heat={data.problemKeys} className="th-hands-mini" />
                {drill && <Link className="th-btn th-btn-sm" href={`/drills?keys=${encodeURIComponent(drill)}`}>Drill these keys <ArrowRight size={14} /></Link>}
              </>
            ) : (
              <VizEmpty>Finish a few tests and your weak keys show here.</VizEmpty>
            )
          }
        </VizCard>

        <VizCard span={2} name="tests-scatter" icon={<Activity size={17} />} title="Every test" subtitle="Length vs speed · bigger = more accurate · colour = type" info="Each bubble is one test. Look for big bubbles high up — fast and accurate. Click a slice in “What you practise” to filter.">
          {({ width, expanded }) =>
            recent.length > 2 ? (
              <Bubble
                width={width}
                height={expanded ? 460 : 280}
                xLabel="Minutes"
                yLabel="WPM"
                points={recent.map((r) => ({ id: r._id, x: Math.round((r.durationSec / 60) * 10) / 10, y: speed(r), r: Math.max(1, r.accuracy - 80), c: KIND_C[r.kind], label: `${new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${r.kind === "exam" ? examById(r.examId || "")?.shortName ?? "Exam" : KIND_LABEL[r.kind] ?? r.kind}`, hint: `${speed(r)} WPM · ${Math.round(r.accuracy)}% · ${Math.round(r.durationSec)} s` }))}
              />
            ) : (
              <VizEmpty>Needs a few more tests.</VizEmpty>
            )
          }
        </VizCard>

        <VizCard name="speed-spread" icon={<Waves size={17} />} title="Speed spread by type" subtitle="Violin = how your speeds are spread; switch to box" info="A tall, thin shape means your speed is steady. A wide spread means some tests go much better than others.">
          {({ width, expanded }) => {
            const groups = kinds.map((k) => ({ id: k._id, label: KIND_LABEL[k._id] ?? k._id, c: KIND_C[k._id], values: recentAll.filter((r) => r.kind === k._id).map(speed) })).filter((g) => g.values.length > 2);
            return groups.length ? <Violin width={width} height={expanded ? 420 : 260} unit=" WPM" groups={groups} /> : <VizEmpty>Needs at least 3 tests of one type.</VizEmpty>;
          }}
        </VizCard>

        <VizCard span="full" name="parallel" icon={<GitCompareArrows size={17} />} title="All your numbers, test by test" subtitle="Drag on any axis to filter · each line is one test" info="Parallel coordinates: brush a range on one axis (e.g. accuracy above 97%) and see what speed and length those tests had.">
          {({ width, expanded }) =>
            recent.length > 2 ? (
              <Parallel
                width={width}
                height={expanded ? 460 : 280}
                axes={[{ id: "wpm", label: "Speed", unit: " WPM" }, { id: "raw", label: "Raw", unit: " WPM" }, { id: "acc", label: "Accuracy", unit: "%" }, { id: "con", label: "Consistency", unit: "%" }, { id: "min", label: "Length", unit: " min" }]}
                rows={recent.slice(-80).map((r) => ({ id: r._id, label: `${new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${KIND_LABEL[r.kind] ?? r.kind}`, c: KIND_C[r.kind], values: { wpm: speed(r), raw: Math.round(r.rawWpm ?? r.wpm), acc: Math.round(r.accuracy), con: Math.round(r.consistency ?? 0), min: Math.round((r.durationSec / 60) * 10) / 10 } }))}
              />
            ) : (
              <VizEmpty>Needs a few more tests.</VizEmpty>
            )
          }
        </VizCard>

        <VizCard span={2} name="tests-stream" icon={<Waves size={17} />} title="Practice volume by type" subtitle="Tests per day, stacked" info="How your practice mix changes over time.">
          {({ width, expanded }) => {
            if (daily.length < 3) return <VizEmpty>Practise on a few more days.</VizEmpty>;
            const ids = kinds.map((k) => k._id);
            const per = (k: string) => daily.map((d) => recentAll.filter((r) => r.kind === k && new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(r.createdAt)) === d._id).length);
            return <Stream width={width} height={expanded ? 380 : 220} x={daily.map((d) => d._id)} xLabel={(v) => dayLabel(String(v))} layers={ids.map((k) => ({ id: k, label: KIND_LABEL[k] ?? k, c: KIND_C[k] ?? "var(--th-indigo)", values: per(k) }))} />;
          }}
        </VizCard>

        <VizCard name="time-split" icon={<Layers size={17} />} title="Where your time goes" subtitle="Minutes by type and language · click to zoom" info="Block size = minutes practised.">
          {({ width, expanded }) => {
            const tree = {
              id: "all",
              label: "All practice",
              children: kinds.map((k) => ({
                id: k._id,
                label: KIND_LABEL[k._id] ?? k._id,
                c: KIND_C[k._id],
                children: ["english", "hindi"].map((l) => ({ id: `${k._id}-${l}`, label: l === "hindi" ? "हिंदी" : "English", value: Math.round(recentAll.filter((r) => r.kind === k._id && (l === "hindi") === (r.language === "hindi")).reduce((a, r) => a + r.durationSec, 0) / 60) })).filter((x) => x.value > 0),
              })).filter((k) => k.children.length),
            };
            return tree.children.length ? <Treemap root={tree} width={width} height={expanded ? 460 : 240} unit=" min" /> : <VizEmpty>No time recorded.</VizEmpty>;
          }}
        </VizCard>

        {exams.length > 0 && (
          <VizCard span={2} name="exam-readiness" icon={<Medal size={17} />} title="Exam readiness" subtitle="Your average net speed vs each exam's requirement" info="The black tick is the required speed. Green zone = safe margin, amber = borderline, red = not there yet.">
            {({ width }) => <Bullet width={width} rows={exams.map((e) => ({ id: e.id, label: `${e.label} · ${e.n}×`, value: e.value, target: e.target, max: Math.max(e.target * 1.6, e.best * 1.05), ranges: [e.target * 0.8, e.target, 999], unit: " WPM" }))} />}
          </VizCard>
        )}

        {exams.length > 0 && (
          <VizCard name="exam-results" icon={<Medal size={17} />} title="Exam attempts → result" subtitle="Width = number of attempts" info="How many of your exam-style attempts passed.">
            {({ width }) => <Sankey width={width} height={Math.max(180, exams.length * 34)} leftTitle="Exam" rightTitle="Result" links={exams.flatMap((e) => [{ from: e.label, to: "Passed", n: e.passed }, { from: e.label, to: "Not yet", n: e.n - e.passed }]).filter((l) => l.n > 0)} />}
          </VizCard>
        )}

        {halves && (
          <VizCard name="halves" icon={<TrendingUp size={17} />} title="Earlier vs recent" subtitle="First half of this period → second half" info="Green = got better, red = got worse.">
            {({ width }) => <Slope width={width} left="Earlier" right="Recent" rows={halves} />}
          </VizCard>
        )}

        {weekly && (
          <VizCard name="weekly" icon={<TrendingUp size={17} />} title="Week by week" subtitle="How much your average speed moved each week" info="Starts at your first week's average; each bar is the gain or loss that week.">
            {({ width }) => <Waterfall width={width} unit=" WPM" steps={weekly} />}
          </VizCard>
        )}

        {kinds.length > 1 && (
          <VizCard name="kind-compare" icon={<GitCompareArrows size={17} />} title="First vs latest, per type" subtitle="Average of your first 3 vs last 3 tests" info="A long green bar pointing right is real progress.">
            {({ width }) => {
              const rows = kinds
                .map((k) => {
                  const rs = recentAll.filter((r) => r.kind === k._id);
                  return rs.length >= 4 ? { id: k._id, label: KIND_LABEL[k._id] ?? k._id, a: Math.round(avg(rs.slice(0, 3).map(speed))), b: Math.round(avg(rs.slice(-3).map(speed))) } : null;
                })
                .filter((x): x is NonNullable<typeof x> => !!x);
              return rows.length ? <Dumbbell width={width} rows={rows} a={{ label: "First tests", c: "var(--th-text-3)" }} b={{ label: "Latest tests", c: "var(--th-indigo)" }} unit=" WPM" /> : <VizEmpty>Needs 4+ tests of a type.</VizEmpty>;
            }}
          </VizCard>
        )}

        {kinds.length > 0 && (
          <VizCard name="kind-language" icon={<Layers size={17} />} title="Type × language" subtitle="Column width = share of tests" info="How your tests split across practice types and languages.">
            {({ width }) => (
              <Marimekko
                width={width}
                columns={kinds.map((k) => ({ id: k._id, label: KIND_LABEL[k._id] ?? k._id, values: { english: recentAll.filter((r) => r.kind === k._id && r.language !== "hindi").length, hindi: recentAll.filter((r) => r.kind === k._id && r.language === "hindi").length } }))}
                rows={[{ id: "english", label: "English", c: "var(--th-indigo)" }, { id: "hindi", label: "हिंदी", c: "var(--th-marigold)" }]}
              />
            )}
          </VizCard>
        )}

        {bump && bump.items.length > 1 && (
          <VizCard span={2} name="weak-key-ranking" icon={<KeyboardIcon size={17} />} title="Weak-key ranking over your last tests" subtitle="#1 = the key with most mistakes in that test · −7 … Latest = your last tests" info="A key that falls down the ranking is getting better.">
            {({ width }) => <Bump width={width} x={bump.x} items={bump.items} />}
          </VizCard>
        )}
      </div>
      {totalTests > 0 && <p className="th-small th-muted" style={{ marginTop: "0.75rem" }}>{fmt(totalTests)} tests in this period. Charts update after every test.</p>}
    </div>
  );
}
