"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Square, Volume2, Mic, BookOpen, CircleCheck, CircleX, ArrowRight, Lock, Send } from "lucide-react";
import { STENO_PRESETS, stenoById, type StenoPreset } from "@/data/steno";
import { buildPassage } from "@/lib/shared/content/generator";
import { Dictation, listVoices, onVoicesReady, speakSample, speechSupported } from "@/lib/client/dictation";
import { scoreSteno, type StenoScore } from "@/lib/shared/steno";
import { allowanceFor } from "@/lib/shared/categories";
import { useTypingEngine } from "@/hooks/useTypingEngine";
import { useCategory } from "@/hooks/usePracticeOptions";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { ExamView } from "@/components/typing/ExamView";
import { CategoryPicker, ChipGroup, Switch, Help } from "@/components/ui/SimpleControls";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, lsSet } from "@/lib/client/storage";
import { usePrint } from "@/components/ui/PrintPortal";

type Phase = "setup" | "dictation" | "break" | "transcription" | "done";
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function StenoClient() {
  const { L, t } = useI18n();
  const [preset, setPreset] = useState<StenoPreset>(STENO_PRESETS[1]!);
  const [lang, setLang] = useState<"english" | "hindi">("english");
  const stenoPhase = useRef<string>("setup");
  useTypingLangPref((l) => stenoPhase.current === "setup" && setLang(l));
  const [wpm, setWpm] = useState(preset.wpm);
  const [minutes, setMinutes] = useState(preset.dictationMin);
  const [mode, setMode] = useState<"voice" | "reader">("voice");
  const [allowPause, setAllowPause] = useState(false);
  const [lockSubmit, setLockSubmit] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("setup");
  useEffect(() => {
    stenoPhase.current = phase;
  }, [phase]);
  const [passage, setPassage] = useState("");
  const [wordIdx, setWordIdx] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState<StenoScore | null>(null);
  const [history, setHistory] = useState<{ at: number; wpm: number; err: number; ok: boolean }[]>([]);
  const dict = useRef<Dictation | null>(null);
  const { category, setCategory } = useCategory();
  const { print, portal } = usePrint();
  const supported = typeof window !== "undefined" && speechSupported();

  useEffect(() => setHistory(lsGet("th.steno.history", [])), []);
  useEffect(() => onVoicesReady(() => setVoices(listVoices(lang))), [lang]);
  useEffect(() => {
    setWpm(preset.wpm);
    setMinutes(preset.dictationMin);
  }, [preset]);
  useEffect(() => () => dict.current?.stop(), []);

  const transcriptionSec = Math.round((preset.id === "steno_custom" ? Math.max(5, minutes * (lang === "hindi" ? 6.5 : 5)) : preset.transcriptionMin[lang] * (minutes / preset.dictationMin)) * 60);
  const allowance = preset.allowance ? allowanceFor({ errorAllowancePct: preset.allowance.UR ?? null, allowanceByCategory: preset.allowance }, category) : null;
  const words = wpm * minutes;

  const onFinish = useCallback(
    (r: { typed: string }) => {
      const s = scoreSteno(r.typed, passage, allowance);
      setScore(s);
      setPhase("done");
      const h = [...lsGet<{ at: number; wpm: number; err: number; ok: boolean }[]>("th.steno.history", []), { at: Date.now(), wpm, err: s.errorPct, ok: s.passed }].slice(-50);
      lsSet("th.steno.history", h);
      setHistory(h);
    },
    [passage, allowance, wpm],
  );
  const engine = useTypingEngine({ text: passage || " ", durationSec: transcriptionSec, allowBackspace: true, onFinish });

  const startDictation = () => {
    const text = buildPassage({ style: preset.style, language: lang, words });
    setPassage(text);
    setWordIdx(-1);
    setPaused(false);
    setScore(null);
    setPhase("dictation");
    dict.current?.stop();
    const d = new Dictation({
      text,
      wpm,
      lang,
      voiceURI,
      speak: mode === "voice" && supported,
      onWord: (i) => setWordIdx(i),
      onEnd: () => setPhase("break"),
    });
    dict.current = d;
    window.setTimeout(() => d.start(), 1200); // a moment to get the notebook ready
  };

  const togglePause = () => {
    if (!dict.current) return;
    if (paused) dict.current.resume();
    else dict.current.pause();
    setPaused(!paused);
  };

  const stopDictation = () => {
    dict.current?.stop();
    setPhase("break");
  };

  const passageWords = useMemo(() => passage.split(/\s+/), [passage]);
  const submitLocked = lockSubmit && engine.status === "running" && (engine.live.remaining ?? 0) > 0;

  return (
    <div className="th-steno">
      {portal}
      {phase === "setup" && (
        <div className="th-exam-setup">
          <fieldset className="th-ctl">
            <legend className="th-ctl-label">{L("Exam", "परीक्षा")}</legend>
            <div className="th-steno-presets">
              {STENO_PRESETS.map((p) => (
                <button key={p.id} type="button" className="th-preset" aria-pressed={preset.id === p.id} onClick={() => setPreset(stenoById(p.id)!)}>
                  <Mic size={22} aria-hidden="true" />
                  <strong>{L(p.name, p.nameHi)}</strong>
                  <span>{p.wpm} w.p.m. · {p.dictationMin} min</span>
                </button>
              ))}
            </div>
          </fieldset>
          <p className="th-small th-faint">{preset.note}</p>
          <div className="th-exam-setup-row">
            <ChipGroup label={t("run.language")} value={lang} options={[{ value: "english", label: "English" }, { value: "hindi", label: "हिंदी" }]} onChange={setLang} />
            <label className="th-ctl">
              <span className="th-ctl-label">{L("Dictation speed", "डिक्टेशन गति")}: <strong>{wpm} w.p.m.</strong></span>
              <input type="range" min={40} max={140} step={5} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} className="th-replay-range" />
            </label>
            <ChipGroup label={L("Dictation time", "डिक्टेशन समय")} value={minutes} options={[2, 3, 5, 10].map((m) => ({ value: m, label: `${m} min` }))} onChange={setMinutes} />
          </div>
          <div className="th-bundles">
            <section className="th-bundle">
              <ChipGroup
                label={L("How should it be dictated?", "डिक्टेशन कैसे हो?")}
                value={mode}
                options={[{ value: "voice", label: L("Computer voice", "कंप्यूटर की आवाज़") }, { value: "reader", label: L("A person reads (pacing guide)", "कोई व्यक्ति पढ़े (गति गाइड)") }]}
                onChange={setMode}
              />
              {mode === "voice" && (
                <div className="th-steno-voice">
                  {!supported ? (
                    <p className="th-toast-inline">{L("This browser has no speech voice. Use Chrome or Edge, or choose 'A person reads'.", "इस ब्राउज़र में आवाज़ नहीं है। Chrome या Edge इस्तेमाल करें, या 'कोई व्यक्ति पढ़े' चुनें।")}</p>
                  ) : (
                    <>
                      <label className="th-ctl">
                        <span className="th-ctl-label">{L("Voice", "आवाज़")}</span>
                        <select className="th-input" value={voiceURI || ""} onChange={(e) => setVoiceURI(e.target.value || null)}>
                          <option value="">{L("Best available", "सबसे अच्छी उपलब्ध")}</option>
                          {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                        </select>
                      </label>
                      <button className="th-btn th-btn-sm" onClick={() => speakSample(lang, voiceURI)}><Volume2 size={15} aria-hidden="true" /> {L("Listen to a sample", "नमूना सुनें")}</button>
                      {lang === "hindi" && voices.length === 0 && (
                        <p className="th-small th-faint">{L("No Hindi voice found. On Windows: Settings → Time & language → Speech → Add voices → Hindi. On Android: Google Speech Services → Hindi.", "हिंदी आवाज़ नहीं मिली। Windows: Settings → Time & language → Speech → Add voices → Hindi। Android: Google Speech Services → Hindi।")}</p>
                      )}
                    </>
                  )}
                </div>
              )}
              {mode === "reader" && <p className="th-small th-faint">{L("Words appear one by one at the exact speed. A friend reads them aloud while you write shorthand.", "शब्द सही गति से एक-एक करके आएँगे। कोई मित्र उन्हें पढ़े और आप शॉर्टहैंड लिखें।")}</p>}
            </section>
            <section className="th-bundle">
              <Switch checked={allowPause} label={L("Allow pause during dictation (practice only)", "डिक्टेशन के दौरान रोकने दें (केवल अभ्यास)")} onChange={setAllowPause} />
              <Switch checked={lockSubmit} label={t("opt.lockSubmit")} hint={t("opt.lockSubmitHint")} onChange={setLockSubmit} />
            </section>
          </div>
          {preset.allowance && <CategoryPicker value={category} onChange={setCategory} />}
          <div className="th-steno-summary">
            <span>{L("Passage", "अनुच्छेद")}: <strong>{words}</strong> {L("words", "शब्द")}</span>
            <span>{L("Transcription time", "ट्रांसक्रिप्शन समय")}: <strong>{Math.round(transcriptionSec / 60)} min</strong></span>
            {allowance != null && <span>{L("Mistake limit", "गलती सीमा")}: <strong>{allowance}%</strong></span>}
          </div>
          <button className="th-btn th-btn-primary th-btn-lg" onClick={startDictation}><Play size={18} aria-hidden="true" /> {L("Start dictation", "डिक्टेशन शुरू करें")}</button>
          {history.length > 0 && (
            <p className="th-small th-faint">
              {L("Recent", "हाल के")}: {history.slice(-5).reverse().map((h, i) => <span key={i} className={`th-badge ${h.ok ? "is-pass" : "is-fail"}`} style={{ marginRight: 4 }}>{h.wpm} wpm · {h.err}%</span>)}
            </p>
          )}
        </div>
      )}

      {phase === "dictation" && (
        <div className="th-panel th-steno-live">
          <div className="th-steno-head">
            <strong>{mode === "voice" ? L("Listen and write in shorthand", "सुनें और शॉर्टहैंड में लिखें") : L("Read aloud at this pace", "इस गति से पढ़ें")}</strong>
            <span className="th-badge">{wpm} w.p.m.</span>
          </div>
          <div className="th-kc-bar" aria-hidden="true"><span style={{ width: `${((wordIdx + 1) / Math.max(1, passageWords.length)) * 100}%` }} /></div>
          <p className="th-small">{wordIdx + 1} / {passageWords.length} {L("words", "शब्द")}</p>
          {mode === "reader" ? (
            <p className={`th-steno-reader${lang === "hindi" ? " th-hindi" : ""}`}>
              {passageWords.slice(Math.max(0, wordIdx - 12), wordIdx + 1).map((w, i, a) => <span key={i} className={i === a.length - 1 ? "is-now" : "th-faint"}>{w} </span>)}
            </p>
          ) : (
            <p className="th-steno-ear"><Mic size={40} aria-hidden="true" /> {L("Passage is hidden — write what you hear.", "अनुच्छेद छिपा है — जो सुनें वही लिखें।")}</p>
          )}
          <div className="th-results-actions">
            {allowPause && <button className="th-btn" onClick={togglePause}>{paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />} {paused ? L("Resume", "जारी रखें") : L("Pause", "रोकें")}</button>}
            <button className="th-btn th-btn-ghost" onClick={stopDictation}><Square size={16} aria-hidden="true" /> {L("End dictation", "डिक्टेशन समाप्त")}</button>
          </div>
        </div>
      )}

      {phase === "break" && (
        <div className="th-panel th-mockdone">
          <h3>{L("Dictation finished", "डिक्टेशन समाप्त")}</h3>
          <p>{L(`Now transcribe your shorthand notes on the computer. You have ${Math.round(transcriptionSec / 60)} minutes. The passage is not shown — type from your notes.`, `अब अपने शॉर्टहैंड नोट्स कंप्यूटर पर ट्रांसक्राइब करें। आपके पास ${Math.round(transcriptionSec / 60)} मिनट हैं। अनुच्छेद नहीं दिखेगा — अपने नोट्स से टाइप करें।`)}</p>
          <button className="th-btn th-btn-primary th-btn-lg" onClick={() => { engine.reset(passage); setPhase("transcription"); }}><ArrowRight size={18} aria-hidden="true" /> {L("Start transcription", "ट्रांसक्रिप्शन शुरू करें")}</button>
        </div>
      )}

      {phase === "transcription" && (
        <div className="th-test">
          <div className="th-tcs-bar">
            <span><strong>{L(preset.name, preset.nameHi)}</strong> · {L("Transcription", "ट्रांसक्रिप्शन")}</span>
            <span>{t("run.timeLeft")} <span className={`th-tcs-timer${(engine.live.remaining ?? 99) < 120 ? " is-low" : ""}`}>{fmt(engine.live.remaining ?? transcriptionSec)}</span></span>
          </div>
          <ExamView engine={engine} hindi={lang === "hindi"} hidePassage blockShortcuts />
          <div className="th-tcs-foot">
            <span className="th-tcs-counts"><span>{t("run.words")}: {engine.typed.trim() ? engine.typed.trim().split(/\s+/).length : 0} / {passageWords.length}</span></span>
            <button className="th-btn th-btn-primary" disabled={submitLocked} onClick={() => engine.finish()}>
              {submitLocked ? <Lock size={15} aria-hidden="true" /> : <Send size={15} aria-hidden="true" />} {submitLocked ? t("run.submitLocked") : t("run.submit")}
            </button>
          </div>
        </div>
      )}

      {phase === "done" && score && (
        <div className="th-results">
          <div className={`th-verdict ${score.passed ? "is-pass" : "is-fail"}`}>
            {score.passed ? <CircleCheck size={28} aria-hidden="true" /> : <CircleX size={28} aria-hidden="true" />}
            <div>
              <strong>{score.passed ? t("res.pass") : t("res.fail")} — {L(preset.name, preset.nameHi)} @ {wpm} w.p.m.</strong>
              <p>
                {L(`Mistakes ${score.errorPct}%`, `गलतियाँ ${score.errorPct}%`)}{score.allowance != null ? ` (${L("limit", "सीमा")} ${score.allowance}%)` : ""} · {score.full} {L("full", "पूरी")}, {Math.round(score.half / 0.5)} {L("half", "आधी")}
                {score.untyped ? ` · ${score.untyped} ${L("words not transcribed", "शब्द ट्रांसक्राइब नहीं हुए")}` : ""}
              </p>
            </div>
          </div>
          <div className="th-panel">
            <h3 style={{ marginTop: 0 }}>{L("Word-by-word check", "शब्द-दर-शब्द जाँच")} <Help text={L("Red = full mistake (missing, extra or wrong word). Amber = half mistake (spelling, capital, punctuation).", "लाल = पूरी गलती (छूटा, अतिरिक्त या गलत शब्द)। पीला = आधी गलती (वर्तनी, बड़ा अक्षर, विराम चिह्न)।")} /></h3>
            <p className={`th-review${lang === "hindi" ? " th-hindi" : ""}`}>
              {score.review.slice(0, 1500).map((w, i) =>
                w.verdict === "ok" ? <span key={i}>{w.target} </span> : (
                  <span key={i} className={`th-review-${w.verdict}`} title={w.typed ? `You typed: ${w.typed}` : "Missing word"}>
                    {w.target ? <del>{w.typed || "—"}</del> : null} <ins>{w.target || `+${w.typed}`}</ins>{" "}
                  </span>
                ),
              )}
            </p>
          </div>
          <div className="th-results-actions">
            <button className="th-btn th-btn-primary th-btn-lg" onClick={() => setPhase("setup")}>{L("New dictation", "नया डिक्टेशन")} <ArrowRight size={18} aria-hidden="true" /></button>
            <button className="th-btn th-btn-lg" onClick={() => print(<div className="th-print-doc"><h1>{L(preset.name, preset.nameHi)} — {wpm} w.p.m.</h1><h2>{L("Dictated passage", "डिक्टेट किया अनुच्छेद")}</h2><p className={`th-print-passage${lang === "hindi" ? " th-hindi" : ""}`}>{passage}</p><h2>{L("Your transcription", "आपका ट्रांसक्रिप्शन")}</h2><p className="th-print-passage">{engine.typed}</p><p>{L("Mistakes", "गलतियाँ")}: {score.errorPct}%</p></div>, "Steno result")}>
              <BookOpen size={18} aria-hidden="true" /> {L("Print passage & result", "अनुच्छेद और परिणाम प्रिंट करें")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
