"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Play, Timer, Flame, ArrowLeft, Lock, Send, TriangleAlert, Keyboard } from "lucide-react";
import { examById, examLanguages, type Lang } from "@/data/exams";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult, type SaveOutcome } from "@/hooks/useSaveResult";
import { usePracticeOptions, useCategory } from "@/hooks/usePracticeOptions";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { DEFAULT_HINDI_LAYOUT } from "@/lib/client/typingLang";
import { useHindiEmulator } from "@/hooks/useHindiEmulator";
import { useInputDevice } from "@/hooks/useInputDevice";
import { useClickSound } from "@/hooks/useClickSound";
import { examPassage, gkText } from "@/lib/shared/textgen";
import { rngFrom } from "@/lib/shared/content/generator";
import { GkQuiz, useCurrentAffairs } from "@/components/typing/GkQuiz";
import { useApprovedPassages } from "@/hooks/useApprovedPassages";
import { WeakPracticeButton } from "@/components/typing/WeakPracticeButton";
import { scoreExam, verdictFor, type ExamScore } from "@/lib/shared/scoring";
import { allowanceFor, hasCategorySplit } from "@/lib/shared/categories";
import { REAL_EXAM_BUNDLE, LEARNING_BUNDLE, type HindiLayout } from "@/lib/shared/examOptions";
import { countPauses } from "@/lib/shared/coach/coach";
import { recordAttempt } from "@/lib/client/examHistory";
import { keyForChar } from "@/data/keyboard";
import { TypingStage } from "@/components/typing/TypingStage";
import { ExamView } from "@/components/typing/ExamView";
import { LiveStats } from "@/components/typing/LiveStats";
import { HandGuide } from "@/components/typing/HandGuide";
import { ResultsPanel } from "@/components/typing/ResultsPanel";
import { ScoringReport } from "@/components/typing/ScoringReport";
import { CoachPanel } from "@/components/typing/CoachPanel";
import { ReplayPlayer } from "@/components/typing/ReplayPlayer";
import { OtgTip } from "@/components/typing/OtgTip";
import { KeyboardCheck } from "@/components/keyboard/KeyboardCheck";
import { PaperTools } from "@/components/exams/PaperTools";
import { ReadinessCard } from "@/components/exams/ReadinessCard";
import { CertificateButton } from "@/components/certificates/CertificateButton";
import { PresetPicker, OptionBundle, Switch, CategoryPicker, ChipGroup, Help } from "@/components/ui/SimpleControls";
import { useI18n } from "@/components/providers/I18nProvider";
import { LANG_INFO, isIndic } from "@/lib/shared/languages";
import { useInterstitial } from "@/components/ads/Interstitial";
import { AdSlot } from "@/components/ads/AdSlot";

type Phase = "setup" | "check" | "mock" | "mockDone" | "running" | "done";

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const MOCK_SEC = 300;


export function ExamRunner({ examId }: { examId: string }) {
  const exam = examById(examId)!;
  const langs = examLanguages(exam);
  const isCustom = exam.id === "custom";
  const { t, L } = useI18n();

  const [lang, setLang] = useState<Lang>(langs[0]!);
  const rule = exam.languages[lang]!;
  const [durationSec, setDurationSec] = useState(rule.durationSec);
  const [customWpm, setCustomWpm] = useState(rule.wpm);
  const [backspace, setBackspace] = useState(exam.backspace);
  const { opts, update, applyPreset } = usePracticeOptions("exam", { paperMode: exam.id === "delhi_police_hcm" });
  // Preferred typing language (set from the "type in Hindi too?" dialog): pick it
  // when this exam offers it — only on the setup screen, never mid-test.
  const phaseRef = useRef<Phase>("setup");
  useTypingLangPref((pref) => {
    if (phaseRef.current !== "setup" || !exam.languages[pref]) return;
    setLang(pref);
    setDurationSec(exam.languages[pref]!.durationSec);
    if (pref === "hindi") update({ hindiLayout: DEFAULT_HINDI_LAYOUT, emulator: true });
  });
  const { category, setCategory } = useCategory();
  const [phase, setPhase] = useState<Phase>("setup");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const [text, setText] = useState("");
  const [seed, setSeed] = useState(0);
  const [isMock, setIsMock] = useState(false);
  const [result, setResult] = useState<{ r: EngineResult; score: ExamScore; real: boolean } | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const [flash, setFlash] = useState<{ code: string; id: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const flashId = useRef(0);
  const extendN = useRef(0);
  const save = useSaveResult();
  const click = useClickSound(opts.sound);
  const { gate, modal } = useInterstitial("exam-start");
  const { likelyPhoneOnly, device } = useInputDevice(phase === "running" || phase === "mock");

  const required = isCustom ? customWpm : rule.wpm;
  const official = durationSec === rule.durationSec;
  /** Any Indic script (per-word rendering, Indic fonts, on-page keyboard). */
  const hindi = isIndic(lang);
  const langInfo = LANG_INFO[lang];
  const realExam = opts.strictScreen && opts.lockSubmit && opts.blockShortcuts;
  const allowance = opts.categoryVerdict ? allowanceFor(exam, category) : allowanceFor(exam, null);
  const split = hasCategorySplit(exam);
  const hindiLayout: HindiLayout = langInfo.remington ? opts.hindiLayout : "inscript";

  const words = useMemo(
    () => Math.round(Math.max(rule.wpm, required) * (opts.paperMode ? 2.2 : 1.6) * (durationSec / 60)) + 20,
    [rule.wpm, required, durationSec, opts.paperMode],
  );

  const onFinish = useCallback(
    async (r: EngineResult) => {
      if (isMock) {
        setPhase("mockDone");
        return;
      }
      const score = scoreExam({
        model: exam.errorModel,
        typed: r.typed,
        target: r.text,
        elapsedSec: Math.max(r.elapsedSec, 1),
        requiredWpm: required,
        errorAllowancePct: allowance,
        minAccuracy: exam.minAccuracy,
        charAccuracy: r.accuracy,
        minWords: exam.id === "rrb_ntpc" && official ? (hindi ? 250 : 300) : undefined,
      });
      setResult({ r, score, real: realExam });
      setPhase("done");
      setSaved(null);
      recordAttempt({ examId: exam.id, lang, at: Date.now(), official, realExam, passed: score.passed, netWpm: score.netWpm, required, errorPct: score.errorPct, allowance });
      setHistoryTick((n) => n + 1);
      const s = await save(r, {
        kind: "exam",
        examId: exam.id,
        mode: `${official ? "official" : `practice-${durationSec}s`}${realExam ? "-real" : ""}`,
        language: lang,
        netWpm: score.netWpm,
        passed: official ? score.passed : null,
        mistakes: { full: score.full, half: score.half },
      });
      setSaved(s);
    },
    [isMock, exam, required, allowance, official, hindi, realExam, lang, durationSec, save],
  );

  const engine = useTypingEngine({
    text,
    durationSec: isMock ? MOCK_SEC : durationSec,
    allowBackspace: backspace,
    onFinish,
    extend: () => passageFor(120, seed ? seed + ++extendN.current : undefined),
    onKey: ({ expected, correct }) => {
      click(correct);
      if (!correct && expected && opts.handGuide) {
        const k = keyForChar(expected, hindi ? (opts.hindiLayout === "inscript" ? "inscript" : "remington") : "qwerty");
        if (k) setFlash({ code: k.code, id: ++flashId.current });
      }
    },
  });

  const gkOk = opts.gkMode && (lang === "english" || lang === "hindi");
  useCurrentAffairs(lang === "hindi" ? "hindi" : "english", gkOk);
  const nextApproved = useApprovedPassages(exam.passageStyle, lang, !opts.paperMode);
  const passageFor = (n: number, s?: number) => {
    if (gkOk) return gkText(lang as "english" | "hindi", n, s ? rngFrom(s) : Math.random);
    // Paper mode needs a seed the phone can rebuild, so only generator text there.
    const db = !s && n > 60 ? nextApproved() : null;
    if (db) {
      const have = db.split(/\s+/).length;
      return have >= n ? db : `${db} ${examPassage(exam.passageStyle, lang, n - have)}`;
    }
    return examPassage(exam.passageStyle, lang, n, s);
  };

  const emu = useHindiEmulator(engine, { enabled: hindi && opts.emulator, layout: hindiLayout, allowBackspace: backspace, script: langInfo.script === "latin" ? "devanagari" : langInfo.script });

  // Real Exam Mode: leaving the window is noted (the real exam forbids it).
  useEffect(() => {
    if (phase !== "running" || !opts.blockShortcuts) return;
    const onVis = () => {
      if (document.visibilityState === "hidden") setNotice(t("run.tabWarn"));
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase, opts.blockShortcuts, t]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const begin = (mock: boolean, warmup = false) => {
    const s = opts.paperMode ? Math.floor(Math.random() * 2 ** 31) + 1 : 0;
    extendN.current = 0;
    setSeed(s);
    setIsMock(mock);
    setResult(null);
    setText(passageFor(warmup ? 80 : mock ? Math.round(required * 1.6 * (MOCK_SEC / 60)) : words, s || undefined));
    setPhase(mock ? "mock" : "running");
    window.scrollTo({ top: (document.getElementById("th-exam-run")?.offsetTop || 0) - 80, behavior: "smooth" });
  };

  const start = (warmup = false) => {
    if (warmup) setDurationSec(60);
    gate(() => {
      if (warmup) return begin(false, true);
      if (opts.keyboardCheck) return setPhase("check");
      if (opts.mockRound) return begin(true);
      begin(false);
    });
  };

  const afterCheck = () => (opts.mockRound ? begin(true) : begin(false));

  const durations = Array.from(new Set([rule.durationSec, 60, 120, 300, 600, 900])).sort((a, b) => a - b);
  const strict = opts.strictScreen;
  const running = phase === "running" || phase === "mock";
  const submitLocked = opts.lockSubmit && running && engine.status === "running" && (engine.live.remaining ?? 0) > 0;
  const readUrl = `/read?e=${exam.id}&l=${lang}&s=${seed}&w=${words}&st=${gkOk ? "gk" : exam.passageStyle === "data" && hindi ? "official" : exam.passageStyle}`;


  const submit = () => {
    if (submitLocked) return;
    emu.flush();
    engine.finish();
  };

  return (
    <section id="th-exam-run" className="th-exam-runner" aria-label={`${exam.shortName} test`}>
      {modal}
      {phase === "setup" && (
        <div className="th-exam-setup">
          <ReadinessCard examId={exam.id} lang={lang} refresh={historyTick} />
          <div className="th-exam-setup-row">
            {langs.length > 1 && (
              <ChipGroup
                label={t("run.language")}
                value={lang}
                options={langs.map((l) => ({ value: l, label: `${LANG_INFO[l].native} · ${exam.languages[l]!.wpm} WPM` }))}
                onChange={(l) => { setLang(l); setDurationSec(exam.languages[l]!.durationSec); }}
              />
            )}
            <ChipGroup
              label={t("run.duration")}
              value={durationSec}
              options={durations.map((d) => ({ value: d, label: `${d < 60 ? `${d}s` : `${d / 60} min`}${d === rule.durationSec ? ` (${t("run.exam")})` : ""}` }))}
              onChange={setDurationSec}
            />
            {isCustom && (
              <label className="th-ctl">
                <span className="th-ctl-label">Target WPM</span>
                <input className="th-input" type="number" min={10} max={120} value={customWpm} onChange={(e) => setCustomWpm(Math.max(10, Math.min(120, Number(e.target.value) || 10)))} style={{ width: 110 }} />
              </label>
            )}
          </div>

          <PresetPicker opts={opts} onPick={applyPreset} />

          <div className="th-bundles">
            <OptionBundle
              bundle={REAL_EXAM_BUNDLE}
              opts={opts}
              onChange={update}
              extra={
                <ChipGroup
                  label={t("opt.backspace")}
                  hint={exam.backspace ? undefined : L("This exam does not allow corrections.", "इस परीक्षा में सुधार की अनुमति नहीं है।")}
                  value={backspace ? "on" : "off"}
                  options={[{ value: "on", label: t("opt.backspaceOn") }, { value: "off", label: t("opt.backspaceOff") }]}
                  onChange={(v) => setBackspace(v === "on")}
                />
              }
            />
            <OptionBundle bundle={LEARNING_BUNDLE} opts={opts} onChange={update} />
            {hindi && (
              <section className={`th-bundle is-${opts.emulator ? "on" : "off"}`} aria-label={t("bundle.hindi")}>
                <Switch big checked={opts.emulator} label={t("opt.emulator")} hint={t("opt.emulatorHint")} onChange={(v) => update({ emulator: v })} />
                <div className="th-bundle-list">
                  {langInfo.remington ? (
                    <ChipGroup
                      label={t("opt.layout")}
                      value={hindiLayout}
                      options={[
                        { value: "remington", label: "Remington GAIL" },
                        { value: "inscript", label: "Inscript" },
                        { value: "krutidev", label: "Kruti Dev" },
                      ]}
                      onChange={(v) => update({ hindiLayout: v })}
                    />
                  ) : (
                    <p className="th-small" style={{ margin: 0 }}>{L(`${langInfo.label} uses the Inscript layout (same key positions as Hindi Inscript).`, `${langInfo.native} इनस्क्रिप्ट लेआउट पर टाइप होती है (हिंदी इनस्क्रिप्ट जैसी कुंजियाँ)।`)}</p>
                  )}
                  <p className="th-small th-faint" style={{ margin: 0 }}>
                    {opts.emulator
                      ? L("Turn OFF your computer's own Hindi keyboard, or keys will be converted twice.", "अपने कंप्यूटर का हिंदी कीबोर्ड बंद रखें, नहीं तो कुंजियाँ दो बार बदलेंगी।")
                      : L("Using your computer's Hindi keyboard (Windows: Win + Space).", "कंप्यूटर का हिंदी कीबोर्ड इस्तेमाल हो रहा है (Windows: Win + Space)।")}{" "}
                    <Link href="/hindi-keyboard">{L("See key chart", "कुंजी चार्ट देखें")}</Link>
                  </p>
                </div>
              </section>
            )}
            <section className={`th-bundle is-${opts.paperMode || opts.gkMode ? "on" : "off"}`} aria-label={t("opt.paperMode")}>
              <Switch big checked={opts.paperMode} label={t("opt.paperMode")} hint={t("opt.paperModeHint")} onChange={(v) => update({ paperMode: v })} />
              {(lang === "english" || lang === "hindi") && (
                <Switch checked={opts.gkMode} label={L("Typing + GK revision", "टाइपिंग + GK दोहराई")} hint={L("Passages are general-knowledge notes (polity, history, science). A 3-question quiz follows the test.", "अनुच्छेद सामान्य ज्ञान के नोट्स होंगे (राजव्यवस्था, इतिहास, विज्ञान)। टेस्ट के बाद 3 प्रश्नों की छोटी जाँच होगी।")} onChange={(v) => update({ gkMode: v })} />
              )}
            </section>
          </div>

          {opts.categoryVerdict && split && <CategoryPicker value={category} onChange={setCategory} />}
          {!official && <p className="th-small th-muted" style={{ margin: 0 }}>{t("run.practiceDuration")}</p>}
          <div className="th-results-actions">
            <button className="th-btn th-btn-primary th-btn-lg" onClick={() => start(false)}>
              <Play size={18} aria-hidden="true" /> {t("run.startMin", { n: Math.round(durationSec / 60) || 1 })}
            </button>
            <button className="th-btn th-btn-lg" onClick={() => start(true)}>
              <Flame size={18} aria-hidden="true" /> {t("run.warmup")}
            </button>
            <Link className="th-btn th-btn-ghost th-btn-lg" href="/keyboard-check"><Keyboard size={18} aria-hidden="true" /> {t("nav.keyboardCheck")}</Link>
          </div>
        </div>
      )}

      {phase === "check" && (
        <div className="th-panel">
          <KeyboardCheck compact onContinue={afterCheck} onSkip={afterCheck} />
        </div>
      )}

      {phase === "mockDone" && (
        <div className="th-panel th-mockdone">
          <h3>{t("run.mockTitle")} ✓</h3>
          <p>{t("run.mockDone")}</p>
          <button className="th-btn th-btn-primary th-btn-lg" onClick={() => begin(false)}><Play size={18} aria-hidden="true" /> {t("run.mainStart")}</button>
        </div>
      )}

      {running && (
        <div className="th-test">
          <OtgTip show={likelyPhoneOnly} />
          {phase === "mock" && (
            <div className="th-mockbar" role="note">
              <strong>{t("run.mockTitle")}</strong> — {t("run.mockText")}
              <button className="th-btn th-btn-sm" onClick={() => { engine.reset(); begin(false); }}>{t("run.mockSkip")}</button>
            </div>
          )}
          {strict ? (
            <div className="th-tcs-bar">
              <span><strong>{exam.shortName}</strong> · {langInfo.native} · {L("Skill Test", "कौशल परीक्षा")}</span>
              <span>
                {t("run.timeLeft")}{" "}
                <span className={`th-tcs-timer${(engine.live.remaining ?? 99) < 60 ? " is-low" : ""}`}>{fmt(engine.live.remaining ?? (isMock ? MOCK_SEC : durationSec))}</span>
              </span>
            </div>
          ) : (
            <>
              <div className="th-exam-run-head">
                <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => { engine.reset(); setPhase("setup"); }}>
                  <ArrowLeft size={16} aria-hidden="true" /> {t("run.back")}
                </button>
                <span className="th-badge"><Timer size={13} aria-hidden="true" /> Target {required} WPM · {backspace ? "backspace on" : "no backspace"}</span>
              </div>
              <LiveStats engine={engine} target={required} />
            </>
          )}
          {opts.paperMode && <PaperTools text={engine.text} title={`${exam.shortName} — ${langInfo.native}`} hindi={hindi} readUrl={readUrl} />}
          {emu.osImeWarning && opts.emulator && (
            <p className="th-toast-inline"><TriangleAlert size={16} aria-hidden="true" /> {L("Your computer's Hindi keyboard is on. Turn it off (Win + Space) or switch off 'Type Hindi without installing'.", "आपके कंप्यूटर का हिंदी कीबोर्ड चालू है। इसे बंद करें (Win + Space) या 'बिना इंस्टॉल हिंदी' बंद करें।")}</p>
          )}
          {strict || !opts.highlight ? (
            <ExamView
              engine={engine}
              hindi={hindi}
              strict={strict}
              highlight={opts.highlight || exam.wordHighlight}
              autoScroll={opts.autoScroll}
              blockShortcuts={opts.blockShortcuts}
              hidePassage={opts.paperMode}
              onBlocked={() => setNotice(t("run.shortcutBlocked"))}
              emu={emu}
            />
          ) : opts.paperMode ? (
            <ExamView engine={engine} hindi={hindi} hidePassage blockShortcuts={opts.blockShortcuts} emu={emu} />
          ) : (
            <TypingStage engine={engine} hindi={hindi} fontSize={22} lines={4} emu={emu} />
          )}
          {notice && <p className="th-toast-inline" role="alert">{notice}</p>}
          {engine.status === "running" && (
            <div className={strict ? "th-tcs-foot" : "th-test-belt"}>
              {strict && (
                <span className="th-tcs-counts">
                  <span>{t("run.words")}: {engine.typed.trim() ? engine.typed.trim().split(/\s+/).length : 0}</span>
                  <span>{t("run.keys")}: {engine.typed.length}</span>
                </span>
              )}
              <button className={`th-btn ${strict ? "th-btn-primary" : "th-btn-ghost th-btn-sm"}`} onClick={submit} disabled={submitLocked} title={submitLocked ? t("run.submitLocked") : undefined}>
                {submitLocked ? <Lock size={15} aria-hidden="true" /> : <Send size={15} aria-hidden="true" />} {submitLocked ? t("run.submitLocked") : t("run.submit")}
              </button>
            </div>
          )}
          {opts.handGuide && !strict && <HandGuide nextChar={engine.nextChar} afterChar={engine.text[engine.typed.length + 1]} layout={hindi ? (hindiLayout === "inscript" ? "inscript" : "remington") : "qwerty"} flash={flash} className="th-hands-main" />}
        </div>
      )}

      {phase === "done" && result && (
        <>
          <ResultsPanel
            result={result.r}
            exam={{ score: result.score, requiredWpm: required, name: exam.shortName }}
            saved={saved?.saved ?? null}
            xp={saved?.xp}
            layout={hindi ? "inscript" : "qwerty"}
            onRetry={() => { engine.reset(text); setPhase("running"); setIsMock(false); }}
            onNext={() => setPhase("setup")}
            nextLabel={t("res.newPassage")}
            verdictExtra={
              split && opts.categoryVerdict ? (
                <p className="th-small" style={{ margin: "0.3rem 0 0" }}>
                  {(["UR", category].filter((c, i, a) => c && a.indexOf(c) === i) as string[]).map((c) => {
                    const lim = exam.allowanceByCategory?.[c as keyof typeof exam.allowanceByCategory] ?? null;
                    const pass = verdictFor(result.score, lim);
                    return <span key={c} className={`th-badge ${pass ? "is-pass" : "is-fail"}`} style={{ marginRight: 6 }}>{pass ? t("res.passFor", { cat: c, limit: lim ?? "—" }) : t("res.failFor", { cat: c, limit: lim ?? "—" })}</span>;
                  })}
                  {!category && <Help text={L("Pick your category before the test to see your own verdict.", "अपना परिणाम देखने के लिए टेस्ट से पहले अपनी श्रेणी चुनें।")} />}
                </p>
              ) : null
            }
          >
            <CoachPanel
              input={{
                hindiTyping: hindi,
                wpm: result.r.wpm,
                rawWpm: result.r.rawWpm,
                accuracy: result.r.accuracy,
                consistency: result.r.consistency,
                backspaces: result.r.backspaces,
                totalKeystrokes: result.r.totalKeystrokes,
                errorKeystrokes: result.r.errorKeystrokes,
                elapsedSec: result.r.elapsedSec,
                samples: result.r.samples,
                problemKeys: result.r.problemKeys,
                confusions: result.r.confusions,
                typed: result.r.typed,
                pauses: countPauses(result.r.timeline),
                backspaceAllowed: backspace,
                realExamMode: result.real,
                exam: { required, netWpm: result.score.netWpm, errorPct: result.score.errorPct, allowance, passed: result.score.passed, official, full: result.score.full, half: result.score.half, reasons: result.score.detail.reasons },
              }}
            />
            <ScoringReport score={result.score} result={result.r} model={exam.errorModel} examName={exam.shortName} requiredWpm={required} allowanceByCategory={exam.allowanceByCategory} category={category} hindi={hindi} />
            {result.r.timeline && result.r.timeline.length > 5 && <ReplayPlayer timeline={result.r.timeline} text={result.r.text} hindi={hindi} />}
            {(lang === "english" || lang === "hindi") && (
              <div className="th-results-actions" style={{ justifyContent: "flex-start" }}>
                <WeakPracticeButton
                  result={result.r}
                  lang={lang}
                  style={exam.passageStyle === "data" && lang === "hindi" ? "official" : exam.passageStyle}
                  onText={(t) => { setDurationSec(Math.min(120, rule.durationSec)); setIsMock(false); setSeed(0); setResult(null); setText(t); setPhase("running"); }}
                />
              </div>
            )}
            {gkOk && <GkQuiz text={result.r.text} typedLength={result.r.typed.length} lang={lang as "english" | "hindi"} />}
            <ReadinessCard examId={exam.id} lang={lang} refresh={historyTick} />
            {result.score.passed && official && result.real && <CertificateButton resultId={saved?.resultId} examName={exam.shortName} />}
            {device === "touch" && <p className="th-small th-faint">{L("Typed on a phone keyboard — exam speed on a real keyboard may differ.", "फोन कीबोर्ड पर टाइप किया — असली कीबोर्ड पर परीक्षा गति अलग हो सकती है।")}</p>}
          </ResultsPanel>
          <AdSlot placement="results" />
        </>
      )}
    </section>
  );
}
