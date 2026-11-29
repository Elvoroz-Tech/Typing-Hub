"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Gauge as GaugeIcon, Target, Zap, Activity, AlertTriangle, Undo2, Keyboard as KeyboardIcon, Timer, Trophy, TrendingUp, Hand, Waves, Brain, Dumbbell, SearchCheck, Sparkles, ArrowRight } from "lucide-react";
import type { EngineResult } from "@/hooks/useTypingEngine";
import type { ExamScore } from "@/lib/shared/scoring";
import { analyze, MISTAKE_LABEL, MISTAKE_HINT, type MistakeType, type WordReview } from "@/lib/shared/analysis/deep";
import { pushHistory, type HistoryItem } from "@/lib/client/history";
import { FINGER_NAMES, KEYS, keyForChar, type GuideLayout } from "@/data/keyboard";
import { HandGuide } from "./HandGuide";
import { VizCard, Seg, VizEmpty, fmt } from "@/components/viz/core";
import { LineChart } from "@/components/viz/LineChart";
import { Gauge, Donut, Radar, Sunburst, type Node } from "@/components/viz/Radial";
import { Bars, Bullet, Dumbbell as DumbbellChart, Slope, Waterfall, Treemap, Marimekko } from "@/components/viz/Rect";
import { Sankey, Chord, Network } from "@/components/viz/Flow";
import { Violin, Bubble, Heatmap, Stream, Bump, WordCloud, Kpi } from "@/components/viz/Dist";

const TYPE_COLOR: Record<MistakeType, string> = {
  spelling: "var(--th-ribbon)",
  capital: "var(--th-marigold)",
  punctuation: "#8b5cf6",
  space: "#0ea5e9",
  missing: "#ec4899",
  extra: "#14b8a6",
};

interface Props {
  result: EngineResult;
  exam?: { score: ExamScore; requiredWpm: number; name: string } | null;
  layout: GuideLayout;
  kind?: string;
  verdictExtra?: React.ReactNode;
}

export default function ResultsDashboard({ result: r, exam, layout, kind = "practice", verdictExtra }: Props) {
  const a = useMemo(() => {
    const base = analyze(r, layout);
    if (!exam) return base;
    // Exams: use the official word alignment (handles skipped / extra words).
    const RULE: Record<string, MistakeType> = { omission: "missing", addition: "extra", substitution: "spelling", spelling: "spelling", punctuation: "punctuation", capitalization: "capital" };
    const words: WordReview[] = exam.score.review.map((w, i) => {
      const type = w.verdict === "ok" ? null : (RULE[w.rule] ?? "spelling");
      return { i, target: w.target || `+${w.typed}`, typed: w.typed, ok: !type, type, ms: base.words[i]?.target === w.target ? base.words[i]!.ms : 0, wpm: base.words[i]?.target === w.target ? base.words[i]!.wpm : 0, start: 0 };
    });
    const mistakes = { spelling: 0, capital: 0, punctuation: 0, space: 0, missing: 0, extra: 0 } as Record<MistakeType, number>;
    for (const w of words) if (w.type) mistakes[w.type]++;
    return { ...base, words, mistakes };
  }, [r, layout, exam]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  // Save this result to the local history once, and read the earlier ones for comparisons.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage must happen after mount
  useEffect(() => setHistory(pushHistory(r, a, kind, Date.now())), [r, a, kind]);

  const [filter, setFilter] = useState<MistakeType | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const flashWord = (text: string | null) => {
    setFlash(text);
    if (text) reviewRef.current?.querySelector(`[data-w="${CSS.escape(text)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const prev = history[history.length - 1] ?? null;
  const recent = history.slice(-9);
  const best = history.length ? Math.max(...history.map((h) => h.wpm)) : 0;
  const net = exam ? exam.score.netWpm : Math.round(r.wpm);
  const isPb = history.length >= 2 && Math.round(r.wpm) > best;
  const bad = a.words.filter((w) => !w.ok);
  const target = exam?.requiredWpm ?? (prev ? Math.max(prev.wpm, 10) : undefined);

  // hierarchy: hand → finger → key (errors)
  const handTree: Node = useMemo(() => {
    const byFinger = new Map<string, { label: string; keys: Node[] }>();
    for (const k of a.keys) {
      if (!k.errors || !k.finger) continue;
      const f = byFinger.get(k.finger) ?? { label: FINGER_NAMES[k.finger], keys: [] };
      f.keys.push({ id: `k-${k.key}`, label: k.key, value: k.errors, hint: `${k.accuracy}% correct · ${k.hits} presses` });
      byFinger.set(k.finger, f);
    }
    const hand = (h: "l" | "r", label: string, c: string): Node => ({
      id: h,
      label,
      c,
      children: [...byFinger.entries()].filter(([f]) => f.startsWith(h)).map(([f, v]) => ({ id: f, label: v.label.replace(/^(Left|Right) /, ""), children: v.keys })),
    });
    return { id: "root", label: "All mistakes", children: [hand("l", "Left hand", "var(--th-indigo)"), hand("r", "Right hand", "var(--th-marigold)")].filter((h) => h.children!.length) };
  }, [a.keys]);
  const [handView, setHandView] = useState<"treemap" | "sunburst">("treemap");
  const [flowView, setFlowView] = useState<"sankey" | "chord">("sankey");

  // mistakes by hand × type (Marimekko)
  const handType = useMemo(() => {
    const cols: Record<string, Record<string, number>> = { left: {}, right: {}, thumbs: {} };
    for (const w of bad) {
      let k = 0;
      while (k < w.target.length && w.typed[k] === w.target[k]) k++;
      const ch = w.target[k] ?? w.target[w.target.length - 1] ?? " ";
      const hit = keyForChar(ch, layout);
      const f = ch === " " ? "rt" : hit ? KEYS.find((x) => x.code === hit.code)?.finger : undefined;
      const col = !f ? "thumbs" : f.endsWith("t") ? "thumbs" : f.startsWith("l") ? "left" : "right";
      cols[col]![w.type!] = (cols[col]![w.type!] ?? 0) + 1;
    }
    return cols;
  }, [bad, layout]);

  // keyboard rows × fingers reaction time (heatmap)
  const rowFinger = useMemo(() => {
    const rows = ["Number row", "Top row", "Home row", "Bottom row"];
    const fingers = ["lp", "lr", "lm", "li", "ri", "rm", "rr", "rp"] as const;
    const grid = rows.map(() => fingers.map(() => [] as number[]));
    for (const k of a.keys) {
      if (!k.ms || !k.finger || k.key === "␣") continue;
      const hit = keyForChar(k.key, layout);
      const def = hit ? KEYS.find((x) => x.code === hit.code) : undefined;
      const fi = fingers.indexOf(k.finger as (typeof fingers)[number]);
      if (!def || fi < 0 || def.y > 3) continue;
      grid[def.y]![fi]!.push(k.ms);
    }
    return { rows, cols: fingers.map((f) => `${f[0]!.toUpperCase()}${f[1]!.toUpperCase()}`), names: fingers.map((f) => FINGER_NAMES[f]), grid: grid.map((r) => r.map((v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0))) };
  }, [a.keys, layout]);

  // intervals by hand
  const handIntervals = useMemo(() => {
    const out = { left: [] as number[], right: [] as number[], space: [] as number[] };
    const tl = r.timeline ?? [];
    let len = 0;
    let prevT = 0;
    for (const [t, ch] of tl) {
      if (typeof ch === "number") { len = Math.max(0, len + ch); prevT = t; continue; }
      for (const c of ch) {
        const dt = t - prevT;
        const exp = r.text[len];
        if (dt > 15 && dt < 2500 && exp) {
          if (exp === " ") out.space.push(dt);
          else {
            const hit = keyForChar(exp, layout);
            const f = hit ? KEYS.find((x) => x.code === hit.code)?.finger : undefined;
            if (f?.startsWith("l")) out.left.push(dt);
            else if (f) out.right.push(dt);
          }
        }
        len++;
        void c;
      }
      prevT = t;
    }
    return out;
  }, [r.timeline, r.text, layout]);

  // weak-key ranks across recent tests (bump)
  const bump = useMemo(() => {
    const runs = [...recent.slice(-5).map((h) => h.keys), r.problemKeys];
    const rankOf = (keys: Record<string, number>) => Object.entries(keys).sort((x, y) => y[1] - x[1]).map(([k]) => k);
    const top = rankOf(r.problemKeys).slice(0, 5);
    const extra = runs.flatMap((k) => rankOf(k).slice(0, 2)).filter((k) => !top.includes(k));
    const ids = [...top, ...new Set(extra)].slice(0, 6);
    return {
      x: runs.map((_, i) => (i === runs.length - 1 ? "Now" : `−${runs.length - 1 - i}`)),
      items: ids.map((k) => ({ id: k, label: k, ranks: runs.map((ks) => { const i = rankOf(ks).indexOf(k); return i >= 0 && i < 8 ? i + 1 : null; }) })),
    };
  }, [recent, r.problemKeys]);

  const avgSkills = recent.length >= 2 ? a.skills.map((s) => Math.round(recent.reduce((acc, h) => acc + (h.skills[s.id] ?? s.value), 0) / recent.length)) : null;
  const mistakeTotal = Object.values(a.mistakes).reduce((x, y) => x + y, 0);
  const topFixes = (Object.entries(a.mistakes) as [MistakeType, number][]).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
  const wrongWords = Object.values(
    bad.reduce<Record<string, { text: string; n: number; type: MistakeType }>>((acc, w) => {
      acc[w.target] = { text: w.target, n: (acc[w.target]?.n ?? 0) + 1, type: w.type! };
      return acc;
    }, {}),
  );
  const weakKeys = a.keys.filter((k) => k.errors > 0).slice(0, 40).sort((x, y) => y.errors - x.errors);
  const drillKeys = weakKeys.map((k) => k.key).filter((k) => /^[a-z;,./']$/i.test(k)).slice(0, 8).join("");

  const headline = exam
    ? exam.score.passed
      ? `Passed — ${exam.name}`
      : `Not yet — ${exam.name}`
    : isPb
      ? "New personal best!"
      : r.accuracy >= 97
        ? "Clean and controlled"
        : r.accuracy >= 92
          ? "Good run — a few fixes to go"
          : "Speed is there — accuracy needs attention";
  const summary = exam
    ? exam.score.passed
      ? `Net ${exam.score.netWpm} WPM against the required ${exam.requiredWpm}, with ${exam.score.errorPct}% mistakes.`
      : exam.score.verdictReasons.join(". ") + "."
    : `${fmt(r.wpm)} WPM at ${r.accuracy}% accuracy over ${fmt(r.elapsedSec)} s. ${bad.length ? `${bad.length} word${bad.length === 1 ? "" : "s"} had mistakes — the biggest cause was ${MISTAKE_LABEL[topFixes[0]![0]].toLowerCase()}.` : "Not a single word wrong."}`;

  const secLabels = a.seconds.map((s) => s.t);
  const errorMarkers = a.seconds.filter((s) => s.errors > 0).map((s) => ({ i: s.t - 1, label: `${s.errors} wrong key${s.errors === 1 ? "" : "s"} in second ${s.t}` }));

  return (
    <div className="th-vdash">
      {/* ── Hero ── */}
      <div className={`th-dash-hero${exam ? (exam.score.passed ? " is-pass" : " is-fail") : ""}`}>
        <Gauge
          value={net}
          max={Math.max(60, Math.ceil((Math.max(net, target ?? 0) * 1.25) / 10) * 10)}
          label={exam ? "net WPM" : "WPM"}
          target={target ? { value: target, label: exam ? "Required" : "Last test" } : undefined}
          bands={exam ? [{ to: exam.requiredWpm * 0.8, c: "#ff8a9a", label: "Well below the requirement" }, { to: exam.requiredWpm, c: "#ffd77a", label: "Close to the requirement" }, { to: 999, c: "#6ee7b7", label: "Meets the requirement" }] : undefined}
          c="#fff"
        />
        <div>
          <h2>{headline}</h2>
          <p>{summary}</p>
          {verdictExtra}
          <div className="th-dash-badges">
            <span className="th-dash-badge"><Target size={13} /> {r.accuracy}% accuracy</span>
            <span className="th-dash-badge"><Timer size={13} /> {fmt(r.elapsedSec)} s</span>
            <span className="th-dash-badge"><AlertTriangle size={13} /> {bad.length} word{bad.length === 1 ? "" : "s"} wrong</span>
            {a.bestWord && <span className="th-dash-badge"><Zap size={13} /> fastest word “{a.bestWord.target}” {a.bestWord.wpm} WPM</span>}
            {isPb && <span className="th-dash-badge"><Trophy size={13} /> personal best</span>}
          </div>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="th-kpi2-row">
        <Kpi label={exam ? "Net speed" : "Speed"} value={net} unit="WPM" icon={<GaugeIcon size={13} />} spark={[...recent.map((h) => h.wpm), Math.round(r.wpm)]} delta={prev ? { value: Math.round(r.wpm) - prev.wpm, good: r.wpm >= prev.wpm, label: "vs last test" } : null} />
        <Kpi label="Accuracy" value={r.accuracy} unit="%" decimals={1} c="var(--th-leaf)" icon={<Target size={13} />} spark={[...recent.map((h) => h.accuracy), r.accuracy]} delta={prev ? { value: Math.round((r.accuracy - prev.accuracy) * 10) / 10, good: r.accuracy >= prev.accuracy } : null} />
        <Kpi label="Raw speed" value={Math.round(r.rawWpm)} unit="WPM" c="#8b5cf6" icon={<Zap size={13} />} spark={[...recent.map((h) => h.raw), Math.round(r.rawWpm)]} hint="Every key, right or wrong" />
        <Kpi label="Consistency" value={r.consistency} unit="%" c="var(--th-marigold)" icon={<Activity size={13} />} spark={[...recent.map((h) => h.consistency), r.consistency]} delta={prev ? { value: r.consistency - prev.consistency, good: r.consistency >= prev.consistency } : null} />
        <Kpi label="Words wrong" value={bad.length} c="var(--th-ribbon)" icon={<AlertTriangle size={13} />} hint={`${r.errorChars} wrong characters`} />
        <Kpi label="Corrections" value={r.backspaces} c="#0ea5e9" icon={<Undo2 size={13} />} spark={[...recent.map((h) => h.backspaces), r.backspaces]} hint="Backspace presses" />
      </div>

      <div className="th-viz-grid2">
        {/* Speed over time */}
        <VizCard span="full" name="speed-over-time" icon={<TrendingUp size={17} />} title="Speed, second by second" subtitle="Hover for exact numbers · drag to zoom · click to pin · red dots = wrong keys" info="The thick line is your speed at that moment (last 3 seconds). The dashed line is your average from the start — that is the number on your result. Dips usually come right after a mistake.">
          {({ width, expanded }) =>
            a.seconds.length > 1 ? (
              <LineChart
                width={width}
                height={expanded ? 460 : 260}
                x={secLabels}
                xLabel={(v) => `${v}s`}
                target={exam ? { value: exam.requiredWpm, label: `Required ${exam.requiredWpm}` } : undefined}
                markers={errorMarkers}
                series={[
                  { id: "wpm", label: "Speed now", c: "var(--th-indigo)", values: a.seconds.map((s) => s.wpm), area: true, unit: " WPM" },
                  { id: "avg", label: "Average so far", c: "var(--th-leaf)", values: a.seconds.map((s) => s.avg), dashed: true, unit: " WPM" },
                  { id: "raw", label: "Raw (all keys)", c: "#8b5cf6", values: a.seconds.map((s) => s.raw), dashed: true, unit: " WPM" },
                ]}
              />
            ) : (
              <VizEmpty>Type for a few seconds longer to see your speed curve.</VizEmpty>
            )
          }
        </VizCard>

        {/* Word by word + filters */}
        <VizCard span="full" name="word-review" icon={<SearchCheck size={17} />} title="Exactly where you went wrong" subtitle={filter ? `Showing: ${MISTAKE_LABEL[filter]} — click again to show all` : "Every word you typed. Red = wrong word, amber = capital/punctuation. Hover a word for details."} info="Struck-through text is what you typed; green is what was expected. Click a mistake type in the donut below (or a word in the cloud) to highlight just those words.">
          {() => (
            <>
              <div className="th-chips" style={{ marginBottom: "0.6rem" }} role="group" aria-label="Filter by mistake type">
                <button type="button" className="th-chip" aria-pressed={!filter} onClick={() => setFilter(null)}>All ({a.words.length})</button>
                {topFixes.map(([t, n]) => (
                  <button key={t} type="button" className="th-chip" aria-pressed={filter === t} onClick={() => setFilter(filter === t ? null : t)}>
                    <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 3, background: TYPE_COLOR[t], marginRight: 4 }} />
                    {MISTAKE_LABEL[t]} ({n})
                  </button>
                ))}
              </div>
              <div className="th-wr" ref={reviewRef}>
                {a.words.slice(0, 600).map((w) => <WordChip key={w.i} w={w} dim={!!filter && w.type !== filter} flash={flash === w.target} />)}
              </div>
            </>
          )}
        </VizCard>

        {/* What to fix */}
        <VizCard name="what-to-fix" icon={<Brain size={17} />} title="What to correct first" subtitle="Ranked by how many words each problem cost you" info="Each line is one kind of mistake, how often it happened in this test and the quickest way to fix it.">
          {() =>
            topFixes.length ? (
              <ul className="th-fixlist">
                {topFixes.slice(0, 5).map(([t, n]) => (
                  <li key={t}>
                    <span className="th-fix-n" style={{ background: `color-mix(in srgb, ${TYPE_COLOR[t]} 16%, transparent)`, color: TYPE_COLOR[t] }}>{n}</span>
                    <div>
                      <b>{MISTAKE_LABEL[t]}</b>
                      <span>{MISTAKE_HINT[t]}</span>
                    </div>
                  </li>
                ))}
                {weakKeys.length > 0 && (
                  <li>
                    <span className="th-fix-n"><KeyboardIcon size={15} /></span>
                    <div>
                      <b>Keys to drill: {weakKeys.slice(0, 6).map((k) => k.key).join(" ")}</b>
                      <span>{drillKeys ? <Link href={`/drills?keys=${encodeURIComponent(drillKeys)}`}>Start a 2-minute drill on these keys <ArrowRight size={12} /></Link> : "Practise these slowly until they feel automatic."}</span>
                    </div>
                  </li>
                )}
              </ul>
            ) : (
              <VizEmpty>Nothing to fix in this test — try a longer passage or exam-style text.</VizEmpty>
            )
          }
        </VizCard>

        {/* Mistake types donut */}
        <VizCard name="mistake-types" icon={<AlertTriangle size={17} />} title="Kinds of mistakes" subtitle="Click a slice to filter the word review" info="Each wrong word is put in one group. The biggest slice is your first thing to work on.">
          {() =>
            mistakeTotal ? (
              <Donut
                data={topFixes.map(([t, n]) => ({ id: t, label: MISTAKE_LABEL[t], value: n, c: TYPE_COLOR[t], hint: MISTAKE_HINT[t] }))}
                center={{ value: String(mistakeTotal), label: "wrong words" }}
                selected={filter}
                onSelect={(id) => setFilter(id as MistakeType | null)}
              />
            ) : (
              <VizEmpty>No wrong words. 🎯</VizEmpty>
            )
          }
        </VizCard>

        {/* Skill radar */}
        <VizCard name="skills" icon={<Sparkles size={17} />} title="Your typing profile" subtitle={avgSkills ? "This test vs your recent average — toggle in the legend" : "Six skills on a 0–100 scale"} info="Speed, accuracy, consistency, rhythm (how even the gap between keys is), endurance (end speed vs start speed) and clean typing (few corrections). A balanced shape is the goal.">
          {({ width }) => (
            <Radar
              size={Math.min(340, width)}
              axes={a.skills.map((s) => ({ id: s.id, label: s.label, hint: s.hint }))}
              series={[{ id: "now", label: "This test", c: "var(--th-indigo)", values: a.skills.map((s) => s.value) }, ...(avgSkills ? [{ id: "avg", label: "Recent average", c: "var(--th-marigold)", values: avgSkills }] : [])]}
            />
          )}
        </VizCard>

        {/* Keys with most errors */}
        <VizCard name="weak-keys" icon={<KeyboardIcon size={17} />} title="Keys that went wrong" subtitle="Hover for accuracy and reaction time · sort with the button" info="How many times each key was wrong in this test. Keys with the most errors are the best ones to drill.">
          {({ width }) =>
            weakKeys.length ? (
              <>
                <Bars width={width} valueLabel="Wrong" data={weakKeys.slice(0, 10).map((k) => ({ id: k.key, label: k.key === "␣" ? "Space" : k.key, value: k.errors, c: "var(--th-ribbon)", sub: `${k.accuracy}% correct of ${k.hits} presses`, hint: k.finger ? `${FINGER_NAMES[k.finger]} · ${k.ms ? `${k.ms} ms to press` : ""}` : undefined }))} />
                <HandGuide nextChar="" layout={layout} showHands={false} showZones={false} heat={Object.fromEntries(weakKeys.map((k) => [k.key, k.errors]))} className="th-hands-mini" />
              </>
            ) : (
              <VizEmpty>No wrong keys.</VizEmpty>
            )
          }
        </VizCard>

        {/* Confusions flow */}
        <VizCard
          name="key-mixups"
          icon={<Waves size={17} />}
          title="Which key you hit instead"
          subtitle="Expected key → the key you actually pressed"
          info="Thick bands are mix-ups that happen often — usually neighbouring keys or the same finger on the other hand."
          actions={<Seg label="View" value={flowView} onChange={setFlowView} options={[{ id: "sankey", label: "Flow" }, { id: "chord", label: "Circle" }]} />}
        >
          {({ width }) =>
            a.confusions.length ? (
              flowView === "sankey" ? (
                <Sankey width={width} links={a.confusions.slice(0, 10)} height={Math.max(200, a.confusions.slice(0, 10).length * 30)} />
              ) : (
                <Chord size={Math.min(width, 340)} links={a.confusions.slice(0, 12).map((c) => ({ a: c.from, b: c.to, n: c.n }))} />
              )
            ) : (
              <VizEmpty>No key mix-ups.</VizEmpty>
            )
          }
        </VizCard>

        {/* Hands / fingers */}
        <VizCard
          name="mistakes-by-finger"
          icon={<Hand size={17} />}
          title="Mistakes by hand and finger"
          subtitle="Click a hand to zoom in"
          info="Which hand, which finger and which key the mistakes came from. If one finger dominates, slow drills for that finger help most."
          actions={<Seg label="View" value={handView} onChange={setHandView} options={[{ id: "treemap", label: "Blocks" }, { id: "sunburst", label: "Rings" }]} />}
        >
          {({ width, expanded }) =>
            handTree.children?.length ? (
              handView === "treemap" ? <Treemap root={handTree} width={width} height={expanded ? 460 : 260} unit=" wrong" /> : <Sunburst root={handTree} size={Math.min(width, expanded ? 520 : 300)} unit="" />
            ) : (
              <VizEmpty>No finger mistakes to show.</VizEmpty>
            )
          }
        </VizCard>

        {/* Finger speed dumbbell */}
        <VizCard name="finger-speed" icon={<Timer size={17} />} title="Finger reaction time" subtitle="Each finger vs your overall typical gap (lower is faster)" info="Milliseconds before each key, grouped by the finger that should press it. A finger far to the right of the grey dot is your slow finger.">
          {({ width }) => {
            const overall = a.intervals.length ? [...a.intervals].sort((x, y) => x - y)[a.intervals.length >> 1]! : 0;
            const rows = a.fingers.filter((f) => f.ms > 0).map((f) => ({ id: f.finger, label: f.name.replace(" finger", ""), a: overall, b: f.ms }));
            return rows.length ? <DumbbellChart width={width} rows={rows} a={{ label: "Your typical", c: "var(--th-text-3)" }} b={{ label: "This finger", c: "var(--th-indigo)" }} unit=" ms" lowerIsBetter /> : <VizEmpty>Needs a longer test.</VizEmpty>;
          }}
        </VizCard>

        {/* Rhythm violin */}
        <VizCard name="rhythm" icon={<Activity size={17} />} title="Typing rhythm" subtitle="Time between keystrokes, by hand" info="A narrow, low shape means steady, fast typing. A tall shape or long tail means hesitation — often on keys you look for.">
          {({ width, expanded }) =>
            handIntervals.left.length + handIntervals.right.length > 10 ? (
              <Violin
                width={width}
                height={expanded ? 420 : 250}
                groups={[
                  { id: "l", label: "Left hand", values: handIntervals.left, c: "var(--th-indigo)" },
                  { id: "r", label: "Right hand", values: handIntervals.right, c: "var(--th-marigold)" },
                  { id: "s", label: "Space", values: handIntervals.space, c: "var(--th-leaf)" },
                ].filter((g) => g.values.length > 2)}
              />
            ) : (
              <VizEmpty>Needs a longer test.</VizEmpty>
            )
          }
        </VizCard>

        {/* Words bubble */}
        <VizCard name="words-scatter" icon={<Zap size={17} />} title="Every word: length vs time" subtitle="Bigger bubble = slower per letter · red = wrong · click to find it in the review" info="Words high on the chart took longest. Long words being slow is normal — short words being slow mean you hesitated.">
          {({ width, expanded }) => {
            const pts = a.words.filter((w) => w.ms > 0 && w.ms < 6000).slice(0, 220);
            return pts.length > 3 ? (
              <Bubble
                width={width}
                height={expanded ? 460 : 280}
                xLabel="Letters"
                yLabel="Milliseconds"
                selected={flash ? pts.find((w) => w.target === flash)?.target ?? null : null}
                onSelect={(id) => flashWord(id ? pts.find((w) => String(w.i) === id)?.target ?? null : null)}
                points={pts.map((w) => ({ id: String(w.i), x: w.target.length, y: w.ms, r: w.ms / Math.max(1, w.target.length), c: w.ok ? "var(--th-indigo)" : "var(--th-ribbon)", label: `“${w.target}”${w.ok ? "" : ` — typed “${w.typed}”`}`, hint: `${w.wpm} WPM on this word` }))}
              />
            ) : (
              <VizEmpty>Needs a longer test.</VizEmpty>
            );
          }}
        </VizCard>

        {/* Wrong words cloud */}
        <VizCard name="wrong-words" icon={<AlertTriangle size={17} />} title="Words you got wrong" subtitle="Bigger = more often · click a word to find it" info="The words that tripped you up. Practise them in isolation a few times.">
          {({ width }) =>
            wrongWords.length ? (
              <WordCloud width={width} height={200} words={wrongWords.map((w) => ({ text: w.text, n: w.n, c: TYPE_COLOR[w.type], hint: MISTAKE_LABEL[w.type] }))} selected={flash} onSelect={flashWord} />
            ) : (
              <VizEmpty>None!</VizEmpty>
            )
          }
        </VizCard>

        {/* Stream */}
        <VizCard span={2} name="activity-stream" icon={<Waves size={17} />} title="What happened each second" subtitle="Correct keys, wrong keys and corrections flowing through the test" info="Watch where the red and blue streams swell — those are the moments you lost speed.">
          {({ width, expanded }) =>
            a.seconds.length > 3 && r.timeline?.length ? (
              <Stream
                width={width}
                height={expanded ? 380 : 200}
                x={secLabels}
                xLabel={(v) => `${v}s`}
                layers={[
                  { id: "ok", label: "Correct keys", c: "var(--th-leaf)", values: a.seconds.map((s) => s.correct) },
                  { id: "err", label: "Wrong keys", c: "var(--th-ribbon)", values: a.seconds.map((s) => s.errors) },
                  { id: "fix", label: "Corrections", c: "#0ea5e9", values: a.seconds.map((s) => s.corrections) },
                ]}
              />
            ) : (
              <VizEmpty>Needs a longer test.</VizEmpty>
            )
          }
        </VizCard>

        {/* Waterfall */}
        <VizCard name="speed-breakdown" icon={<GaugeIcon size={17} />} title="From raw speed to your score" subtitle="How mistakes cost you" info={exam ? "Gross speed counts every word; each full mistake and half mistake is taken off to give the net speed the exam uses." : "Raw speed counts every key. Wrong keys don't count, which takes you to your net speed."}>
          {({ width }) => (
            <Waterfall
              width={width}
              unit=" WPM"
              steps={
                exam
                  ? [
                      { id: "g", label: "Gross", value: exam.score.grossWpm, kind: "start", hint: "All words typed" },
                      { id: "f", label: "Full mistakes", value: -Math.max(0, exam.score.grossWpm - exam.score.netWpm - (exam.score.half / Math.max(1, r.elapsedSec / 60))), kind: "delta", hint: `${exam.score.full} full mistakes` },
                      { id: "h", label: "Half mistakes", value: -(exam.score.half / Math.max(1, r.elapsedSec / 60)), kind: "delta", hint: `${exam.score.half / 0.5} half mistakes` },
                      { id: "n", label: "Net", value: exam.score.netWpm, kind: "total" },
                    ]
                  : [
                      { id: "raw", label: "Raw speed", value: a.flow.gross, kind: "start", hint: "Every key you pressed" },
                      { id: "err", label: "Wrong keys", value: -a.flow.errorPenalty, kind: "delta", hint: `${r.errorChars} wrong characters` },
                      { id: "net", label: "Net speed", value: a.flow.net, kind: "total" },
                    ]
              }
            />
          )}
        </VizCard>

        {/* Mistakes by hand × type */}
        <VizCard name="hand-x-type" icon={<Hand size={17} />} title="Mistake mix per hand" subtitle="Column width = share of mistakes · height = kind" info="Shows whether one hand makes more mistakes, and what kind.">
          {({ width }) => {
            const cols = (["left", "right", "thumbs"] as const).filter((c) => Object.values(handType[c] ?? {}).some(Boolean));
            return cols.length ? (
              <Marimekko
                width={width}
                columns={cols.map((c) => ({ id: c, label: c === "thumbs" ? "Space" : `${c[0]!.toUpperCase()}${c.slice(1)} hand`, values: handType[c]! }))}
                rows={(Object.keys(TYPE_COLOR) as MistakeType[]).map((t) => ({ id: t, label: MISTAKE_LABEL[t], c: TYPE_COLOR[t] }))}
              />
            ) : (
              <VizEmpty>No mistakes to split.</VizEmpty>
            );
          }}
        </VizCard>

        {/* Row x finger heatmap */}
        <VizCard name="row-finger-heat" icon={<KeyboardIcon size={17} />} title="Slow zones on the keyboard" subtitle="Avg ms per key by row × finger (LP = left pinky … RP = right pinky) · darker = slower" info="Dark cells are areas of the keyboard where you are slowest — often the number row and the far corners.">
          {({ width }) => (
            <Heatmap
              width={width}
              rows={rowFinger.rows}
              cols={rowFinger.cols}
              cell={26}
              unit=" ms"
              c="var(--th-marigold)"
              value={(ri, ci) => Math.round(rowFinger.grid[ri]![ci]!)}
              label={(ri, ci) => `${rowFinger.rows[ri]} · ${rowFinger.names[ci]}: ${Math.round(rowFinger.grid[ri]![ci]!) || "no keys"}${rowFinger.grid[ri]![ci] ? " ms" : ""}`}
            />
          )}
        </VizCard>

        {/* Slow bigrams network */}
        <VizCard name="slow-pairs" icon={<Waves size={17} />} title="Slow letter pairs" subtitle="Letters joined by thick lines took longest to type together · drag the dots" info="Pairs of letters you type slowly. Common slow pairs use the same finger twice or jump across rows.">
          {({ width, expanded }) => {
            if (a.bigrams.length < 2) return <VizEmpty>Needs a longer test.</VizEmpty>;
            const letters = [...new Set(a.bigrams.flatMap((b) => [...b.pair]))];
            return (
              <Network
                width={width}
                height={expanded ? 460 : 280}
                nodes={letters.map((l) => ({ id: l, label: l, size: a.bigrams.filter((b) => b.pair.includes(l)).length / a.bigrams.length, hint: `${a.keys.find((k) => k.key === l)?.ms ?? "?"} ms typical` }))}
                links={a.bigrams.map((b) => ({ a: b.pair[0]!, b: b.pair[1]!, w: b.ms, label: `“${b.pair}” (${b.n}×)` }))}
              />
            );
          }}
        </VizCard>

        {/* Exam bullets */}
        {exam && (
          <VizCard span={2} name="exam-requirements" icon={<Target size={17} />} title="Against the exam rules" subtitle={exam.name} info="The black line is the requirement; the bar is you. Green zone = safe, amber = borderline, red = fail.">
            {({ width }) => (
              <Bullet
                width={width}
                rows={[
                  { id: "net", label: "Net speed", value: exam.score.netWpm, target: exam.requiredWpm, max: Math.max(exam.requiredWpm * 1.6, exam.score.netWpm * 1.1), ranges: [exam.requiredWpm * 0.8, exam.requiredWpm, 999], unit: " WPM" },
                  ...(exam.score.detail.allowancePct != null ? [{ id: "err", label: "Mistakes", value: exam.score.errorPct, target: exam.score.detail.allowancePct!, max: Math.max(exam.score.detail.allowancePct! * 2.5, exam.score.errorPct * 1.1, 1), ranges: [exam.score.detail.allowancePct! * 0.6, exam.score.detail.allowancePct!, 999].reverse() as number[], unit: "%", better: "low" as const }] : []),
                  { id: "acc", label: "Accuracy", value: r.accuracy, target: 95, max: 100, ranges: [90, 95, 100], unit: "%" },
                ]}
              />
            )}
          </VizCard>
        )}

        {/* Vs last test */}
        {prev && (
          <VizCard name="vs-last-test" icon={<TrendingUp size={17} />} title="Compared with your last test" subtitle="Green = better, red = worse" info="Each line joins your last test (left) with this one (right).">
            {({ width }) => (
              <Slope
                width={width}
                left="Last test"
                right="This test"
                rows={[
                  { id: "wpm", label: "Speed", a: prev.wpm, b: Math.round(r.wpm), unit: "" },
                  { id: "acc", label: "Accuracy", a: prev.accuracy, b: r.accuracy, unit: "%" },
                  { id: "con", label: "Consistency", a: prev.consistency, b: r.consistency, unit: "%" },
                  { id: "bs", label: "Corrections", a: prev.backspaces, b: r.backspaces, lowerIsBetter: true },
                ]}
              />
            )}
          </VizCard>
        )}

        {/* Weak-key ranking over time */}
        {bump.x.length > 2 && bump.items.length > 1 && (
          <VizCard name="weak-key-ranking" icon={<Dumbbell size={17} />} title="Your weak keys over time" subtitle="#1 = most mistakes in that test · last 6 tests" info="A key that drops down the ranking is improving. A key that stays at #1 needs dedicated drills.">
            {({ width }) => <Bump width={width} x={bump.x} items={bump.items} />}
          </VizCard>
        )}
      </div>
    </div>
  );
}

function WordChip({ w, dim, flash }: { w: WordReview; dim: boolean; flash: boolean }) {
  const title = w.ok ? `${w.target}${w.wpm ? ` · ${w.wpm} WPM` : ""}` : `${MISTAKE_LABEL[w.type!]} — typed “${w.typed || "nothing"}”, expected “${w.target}”. ${MISTAKE_HINT[w.type!]}`;
  return (
    <span data-w={w.target} className={`th-wr-w ${w.ok ? "is-ok" : `is-bad t-${w.type}`}${dim ? " is-filtered" : ""}${flash ? " is-flash" : ""}`} title={title}>
      {w.ok ? (
        w.target
      ) : (
        <>
          <del>{w.typed || "—"}</del>
          <ins>{w.target}</ins>
        </>
      )}
    </span>
  );
}
