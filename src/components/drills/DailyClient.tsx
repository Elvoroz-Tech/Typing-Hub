"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { Flame, CalendarCheck } from "lucide-react";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult, type SaveOutcome } from "@/hooks/useSaveResult";
import { useAuth } from "@/components/providers/AuthProvider";
import { generateText, seedFrom } from "@/lib/shared/textgen";
import { dayKey } from "@/lib/shared/progress";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { TypingStage } from "@/components/typing/TypingStage";
import { LiveStats } from "@/components/typing/LiveStats";
import { ResultsPanel } from "@/components/typing/ResultsPanel";
import { useInterstitial } from "@/components/ads/Interstitial";

type DailyLog = Record<string, { wpm: number; acc: number }>;
const THEMES = ["official", "sentences", "legal", "sentences", "official", "data", "sentences"] as const;

export function DailyClient() {
  const { user } = useAuth();
  const [lang, setLang] = useState<"english" | "hindi">("english");
  const startedRef = useRef(false);
  useTypingLangPref((l) => !startedRef.current && setLang(l));
  const [today, setToday] = useState("");
  const [log, setLog] = useState<DailyLog>({});
  const [started, setStarted] = useState(false);
  useEffect(() => {
    startedRef.current = started;
  }, [started]);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const save = useSaveResult();
  const { gate, modal } = useInterstitial("daily-start");

  useEffect(() => {
    setToday(dayKey());
    setLog(lsGet<DailyLog>(LS.daily, {}));
  }, []);

  const text = useMemo(() => {
    if (!today) return "";
    const theme = THEMES[new Date(today).getDay()];
    const mode = lang === "hindi" && theme === "data" ? "official" : theme;
    return generateText({ mode, language: lang, targetWords: 70, seed: seedFrom(`${today}:${lang}`) });
  }, [today, lang]);

  const onFinish = useCallback(
    async (r: EngineResult) => {
      setResult(r);
      const key = `${today}:${lang}`;
      setLog((l) => {
        const prev = l[key];
        const n = { ...l, [key]: prev && prev.wpm >= r.wpm ? prev : { wpm: Math.round(r.wpm), acc: Math.round(r.accuracy) } };
        lsSet(LS.daily, n);
        return n;
      });
      setSaved(await save(r, { kind: "daily", mode: `daily-${today}`, language: lang }));
    },
    [today, lang, save],
  );
  const engine = useTypingEngine({ text, durationSec: null, onFinish });

  const localStreak = useMemo(() => {
    let n = 0;
    const d = new Date();
    for (;;) {
      const k = dayKey(d);
      if (log[`${k}:english`] || log[`${k}:hindi`]) n++;
      else if (n > 0 || k !== today) break;
      d.setDate(d.getDate() - 1);
      if (n > 400) break;
    }
    return n;
  }, [log, today]);
  const streak = Math.max(user?.dailyChallenge?.streak || 0, localStreak);
  const mine = log[`${today}:${lang}`];
  const yesterday = log[`${dayKey(new Date(Date.now() - 86400000))}:${lang}`];

  if (!today) return <div className="th-test-skel" />;
  const pretty = new Date(today).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="th-test">
      {modal}
      <div className="th-daily-hero">
        <div>
          <h1 style={{ marginBottom: "0.2em" }}>Daily challenge</h1>
          <p className="th-muted" style={{ margin: 0 }}>
            <CalendarCheck size={16} aria-hidden="true" /> {pretty} — everyone gets this same passage today.
          </p>
        </div>
        <div className="th-kpis" style={{ margin: 0, minWidth: "min(100%, 420px)" }}>
          <div className="th-kpi"><div className="th-kpi-val"><Flame size={22} aria-hidden="true" /> {streak}</div><div className="th-kpi-lbl">day streak</div></div>
          <div className="th-kpi"><div className="th-kpi-val">{mine ? mine.wpm : "—"}</div><div className="th-kpi-lbl">today’s best WPM</div></div>
          <div className="th-kpi"><div className="th-kpi-val">{yesterday ? yesterday.wpm : "—"}</div><div className="th-kpi-lbl">yesterday</div></div>
        </div>
      </div>
      <div className="th-chips">
        <button className="th-chip" aria-pressed={lang === "english"} onClick={() => { setLang("english"); setResult(null); }}>English</button>
        <button className="th-chip th-hindi" aria-pressed={lang === "hindi"} onClick={() => { setLang("hindi"); setResult(null); }}>हिंदी</button>
      </div>
      {result ? (
        <ResultsPanel kind="daily" result={result} saved={saved?.saved ?? null} resultId={saved?.resultId} xp={saved?.xp} layout={lang === "hindi" ? "inscript" : "qwerty"} onRetry={() => { setResult(null); engine.reset(text); }} onNext={() => setResult(null)} nextLabel="Back to the challenge" />
      ) : !started ? (
        <div className="th-exam-setup">
          <p style={{ margin: 0 }}>About 70 words. Your best attempt counts — and finishing keeps your streak going.</p>
          <div><button className="th-btn th-btn-primary th-btn-lg" onClick={() => gate(() => setStarted(true))}>Start today’s challenge</button></div>
        </div>
      ) : (
        <>
          <LiveStats engine={engine} />
          <TypingStage engine={engine} hindi={lang === "hindi"} fontSize={22} lines={3} />
        </>
      )}
    </div>
  );
}
