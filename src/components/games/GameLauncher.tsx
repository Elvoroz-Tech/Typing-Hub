"use client";

import { useEffect, useMemo, useState } from "react";
import { openA11yPanel } from "@/lib/client/a11y";
import Link from "next/link";
import { Play, GraduationCap, Infinity as InfinityIcon, BookOpen, ArrowLeft, Gauge } from "lucide-react";
import { gameBySlug, gameCover } from "@/data/games";
import { EXAMS, examById } from "@/data/exams";
import { gameWords } from "@/lib/shared/textgen";
import { WORD_GAMES } from "./registry";
import { WordGame, type GameOptions } from "./core/WordGame";
import { RaceGame } from "./RaceGame";
import { DuelGame } from "./DuelGame";
import { DetectiveGame } from "./DetectiveGame";
import { StoryGame } from "./story/StoryGame";
import { useInterstitial } from "@/components/ads/Interstitial";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { PACES, type GamePace } from "./core/deck";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { gfxLevel } from "@/lib/client/arcadePrefs";
import { ArcadeSettings } from "./ArcadeSettings";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { useI18n } from "@/components/providers/I18nProvider";

const PREFS_KEY = "th.game.prefs.v1";
type GamePrefs = { difficulty?: GameOptions["difficulty"]; pace?: GamePace };
import { GameArt } from "./GameArt";

export function GameLauncher({ slug }: { slug: string }) {
  const meta = gameBySlug(slug)!;
  const [difficulty, setDifficulty] = useState<GameOptions["difficulty"]>("normal");
  const [mode, setMode] = useState<GameOptions["mode"]>("story");
  const [examId, setExamId] = useState("ssc_chsl");
  const [hindi, setHindi] = useState(false);
  const [pace, setPace] = useState<GamePace>("normal");
  const [playing, setPlaying] = useState<GameOptions | null>(null);
  const { L } = useI18n();
  // Classic 2D graphics chosen (or this device has no 3D): show the live 2D scene instead of the 3D screenshot.
  const [prefs] = useArcadePrefs();
  const [classic, setClassic] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setClassic(gfxLevel(prefs.gfx) === "2d" && meta.engine !== "story"));
    return () => cancelAnimationFrame(id);
  }, [prefs.gfx, meta.engine]);
  // Remember difficulty + speed across games; default language follows the typing preference.
  useEffect(() => {
    const p = lsGet<GamePrefs>(PREFS_KEY, {});
    if (p.difficulty) setDifficulty(p.difficulty);
    if (p.pace && PACES.some((x) => x.id === p.pace)) setPace(p.pace);
  }, []);
  useEffect(() => lsSet(PREFS_KEY, { difficulty, pace } satisfies GamePrefs), [difficulty, pace]);
  useTypingLangPref((l) => setHindi(l === "hindi"));
  const { gate, modal } = useInterstitial("game.start");
  const best = useMemo(() => (typeof window === "undefined" ? {} : lsGet<Record<string, number>>(LS.games, {})), [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const exam = examById(examId)!;
  const examLangs = Object.keys(exam.languages);

  const buildOptions = (): GameOptions => {
    const lang = mode === "exam" ? (hindi && exam.languages.hindi ? "hindi" : "english") : hindi ? "hindi" : "english";
    const style = mode === "exam" ? (exam.passageStyle === "news" ? "general" : exam.passageStyle) : undefined;
    if (meta.engine === "story") return { difficulty, mode: "story", words: gameWords({ language: "english", minLen: 3, maxLen: 11 }), hindi: false };
    const words = gameWords({ language: lang, style: style as "general" | "legal" | "official" | "data" | undefined, minLen: 2, maxLen: 12 });
    const rule = exam.languages[lang] || exam.languages.english || exam.languages.hindi!;
    return {
      difficulty,
      mode,
      words: words.length > 30 ? words : gameWords({ language: lang }),
      hindi: lang === "hindi",
      targetWpm: mode === "exam" ? rule.wpm : undefined,
      sessionSec: mode === "exam" ? 180 : undefined,
      examId: mode === "exam" ? exam.id : null,
      examName: exam.shortName,
      pace,
    };
  };

  if (playing) {
    const exit = () => setPlaying(null);
    if (meta.engine === "race") return <RaceGame options={playing} onExit={exit} />;
    if (meta.engine === "duel") return <DuelGame variant={slug === "wizard-duel" ? "wizard" : "brawler"} options={playing} onExit={exit} />;
    if (meta.engine === "story") return <StoryGame slug={slug} title={meta.title} options={playing} onExit={exit} />;
    if (meta.engine === "mystery") return <DetectiveGame options={playing} onExit={exit} />;
    return <WordGame def={WORD_GAMES[slug]} title={meta.title} options={playing} onExit={exit} />;
  }

  const isStory = meta.engine === "story";
  const supportsStory = meta.engine !== "race" && meta.engine !== "mystery" && !isStory;
  const myBest = best[`${slug}:${mode}:${difficulty}`];

  return (
    <div className="th-launcher" style={{ ["--g1" as string]: meta.colors[0], ["--g2" as string]: meta.colors[1] }}>
      {modal}
      <div className="th-launcher-art">
        {classic ? (
          <GameArt slug={slug} words={meta.skills.map((k) => k.split(" ")[0].toLowerCase())} live />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- small pre-sized WebP in public/
          <img className="th-launcher-cover" src={gameCover(slug)} alt={`${meta.title} — screenshot`} width={640} height={400} fetchPriority="high" />
        )}
      </div>
      <div className="th-launcher-body">
        <Link href="/games" className="th-btn th-btn-ghost th-btn-sm"><ArrowLeft size={16} aria-hidden="true" /> All games</Link>
        <h1>{meta.title}</h1>
        <p className="th-launcher-tag">{meta.tagline}</p>
        <p className="th-muted">{meta.description}</p>
        <ul className="th-cast">
          {meta.cast.map((c) => <li key={c.name}><strong>{c.name}</strong> <span className="th-faint">— {c.role}</span></li>)}
        </ul>

        {meta.engine !== "mystery" && (
          <div className="th-exam-setup">
            {!isStory && <fieldset className="th-ctl">
              <legend className="th-ctl-label">Mode</legend>
              <div className="th-chips">
                {supportsStory && <button className="th-chip" aria-pressed={mode === "story"} onClick={() => setMode("story")}><BookOpen size={14} aria-hidden="true" /> Story</button>}
                {meta.engine === "race" && <button className="th-chip" aria-pressed={mode === "story"} onClick={() => setMode("story")}>Grand Prix</button>}
                {meta.engine !== "duel" && meta.engine !== "race" && <button className="th-chip" aria-pressed={mode === "endless"} onClick={() => setMode("endless")}><InfinityIcon size={14} aria-hidden="true" /> Endless</button>}
                {meta.examLinked && <button className="th-chip" aria-pressed={mode === "exam"} onClick={() => setMode("exam")}><GraduationCap size={14} aria-hidden="true" /> Exam mode</button>}
              </div>
            </fieldset>}
            {mode === "exam" && (
              <label className="th-ctl">
                <span className="th-ctl-label">Exam (vocabulary + target speed)</span>
                <select className="th-select" value={examId} onChange={(e) => setExamId(e.target.value)}>
                  {EXAMS.filter((e) => e.id !== "custom").map((e) => <option key={e.id} value={e.id}>{e.shortName} — {e.languages.english?.wpm ?? e.languages.hindi?.wpm} WPM</option>)}
                </select>
              </label>
            )}
            <div className="th-exam-setup-row">
              {meta.engine !== "race" && (
                <fieldset className="th-ctl">
                  <legend className="th-ctl-label">Difficulty</legend>
                  <div className="th-chips">
                    {(["easy", "normal", "hard"] as const).map((d) => <button key={d} className="th-chip" aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>{d[0].toUpperCase() + d.slice(1)}</button>)}
                  </div>
                </fieldset>
              )}
              {meta.engine !== "race" && !isStory && mode !== "exam" && (
                <fieldset className="th-ctl">
                  <legend className="th-ctl-label"><Gauge size={13} aria-hidden="true" /> {L("Speed", "गति")}</legend>
                  <div className="th-chips">
                    {PACES.map((p) => <button key={p.id} className="th-chip" aria-pressed={pace === p.id} onClick={() => setPace(p.id)}>{L(p.label, p.hi)}</button>)}
                  </div>
                </fieldset>
              )}
              {meta.engine !== "duel" && !isStory && (mode !== "exam" || examLangs.includes("hindi")) && (
                <fieldset className="th-ctl">
                  <legend className="th-ctl-label">Language</legend>
                  <div className="th-chips">
                    <button className="th-chip" aria-pressed={!hindi} onClick={() => setHindi(false)}>English</button>
                    <button className="th-chip th-hindi" aria-pressed={hindi} onClick={() => setHindi(true)}>हिंदी</button>
                  </div>
                </fieldset>
              )}
            </div>
            {mode === "exam" && <p className="th-small th-muted" style={{ margin: 0 }}>3-minute session paced at {exam.shortName}’s required speed. Keep up with 90%+ accuracy to clear it.</p>}
          </div>
        )}
        <div className="th-results-actions" style={{ marginTop: "1rem" }}>
          <button className="th-btn th-btn-marigold th-btn-lg" onClick={() => gate(() => setPlaying(buildOptions()))}>
            <Play size={18} aria-hidden="true" /> Play {meta.title}
          </button>
          <ArcadeSettings />
          {myBest ? <span className="th-badge">Your best: {myBest.toLocaleString("en-IN")}</span> : null}
        </div>
        <p className="th-small th-faint">Works with any keyboard. Phones: connect a keyboard for the best experience — on-screen keyboards cover most of the game.</p>
        <p className="th-small th-faint">
          Screen shake, particles and word size follow your{" "}
          <button type="button" className="th-linkbtn" onClick={openA11yPanel}>accessibility settings</button>. Choose reduced animations for a calmer game.
        </p>
      </div>
    </div>
  );
}
