"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openA11yPanel } from "@/lib/client/a11y";
import { SlidersHorizontal, RotateCcw, Hand, X, Volume2, VolumeX, Minus, Plus, Accessibility } from "lucide-react";
import { useTypingEngine, type EngineResult } from "@/hooks/useTypingEngine";
import { useSaveResult, type SaveOutcome } from "@/hooks/useSaveResult";
import { generateText, CONTENT_MODES, type ContentMode, type TypingLanguage } from "@/lib/shared/textgen";
import { LANG_INFO, TYPING_LANGS, isIndic } from "@/lib/shared/languages";
import { lsGet, lsSet, LS } from "@/lib/client/storage";
import { useClickSound } from "@/hooks/useClickSound";
import { TypingStage } from "./TypingStage";
import { ExamView } from "./ExamView";
import { LiveStats } from "./LiveStats";
import { HandGuide } from "./HandGuide";
import { ResultsPanel } from "./ResultsPanel";
import { keyForChar } from "@/data/keyboard";
import { AdSlot } from "@/components/ads/AdSlot";
import { CoachPanel } from "./CoachPanel";
import { ReplayPlayer } from "./ReplayPlayer";
import { GkQuiz, useCurrentAffairs } from "./GkQuiz";
import { countPauses } from "@/lib/shared/coach/coach";
import { OtgTip } from "./OtgTip";
import { useInputDevice } from "@/hooks/useInputDevice";
import { useTypingLangPref } from "@/hooks/useTypingLangPref";
import { getTypingLang, hasTypingLangPref } from "@/lib/client/typingLang";

interface Settings {
  duration: number | 0; // 0 = passage mode (no timer)
  language: TypingLanguage;
  mode: ContentMode;
  capitals: boolean;
  punctuation: boolean;
  view: "focus" | "exam";
  hands: boolean;
  zones: boolean;
  sound: boolean;
  fontSize: number;
}

const DEFAULTS: Settings = {
  duration: 60,
  language: "english",
  mode: "words",
  capitals: false,
  punctuation: false,
  view: "focus",
  hands: true,
  zones: true,
  sound: false,
  fontSize: 22,
};

const DURATIONS = [
  { v: 15, l: "15s" },
  { v: 30, l: "30s" },
  { v: 60, l: "1 min" },
  { v: 120, l: "2 min" },
  { v: 300, l: "5 min" },
  { v: 600, l: "10 min" },
  { v: 0, l: "Passage" },
];

const wordsFor = (s: Settings) => (s.duration ? Math.max(40, Math.round((s.duration / 60) * 70)) : 55);

export function TypingTest() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [saved, setSaved] = useState<SaveOutcome | null>(null);
  const [flash, setFlash] = useState<{ code: string; id: number } | null>(null);
  const flashId = useRef(0);
  const save = useSaveResult();
  const click = useClickSound(s.sound);
  const sRef = useRef(s);
  sRef.current = s;
  const { likelyPhoneOnly } = useInputDevice(true);

  useEffect(() => {
    const saved = lsGet<Partial<Settings>>(LS.settings, {});
    // First visit after choosing "type in Hindi" in the language dialog: start in Hindi.
    const pref = !saved.language && hasTypingLangPref() ? { language: getTypingLang() as TypingLanguage } : {};
    setS({ ...DEFAULTS, ...pref, ...saved });
    setReady(true);
  }, []);
  // The dialog was answered while this page is open → switch now.
  useTypingLangPref(
    (lang) =>
      setS((p) => (p.language === lang ? p : { ...p, language: lang, mode: lang === "hindi" && !CONTENT_MODES.find((m) => m.id === p.mode)?.hindi ? "words" : p.mode })),
    { initial: false },
  );
  useEffect(() => {
    if (ready) lsSet(LS.settings, s);
  }, [s, ready]);

  const makeText = useCallback(
    (st: Settings) => generateText({ mode: st.mode, language: st.language, targetWords: wordsFor(st), capitals: st.capitals, punctuation: st.punctuation }),
    [],
  );
  const [text, setText] = useState("");
  useEffect(() => {
    if (ready) setText(makeText(s));
    // regenerate only when content-affecting settings change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, s.mode, s.language, s.capitals, s.punctuation, s.duration]);

  const onFinish = useCallback(
    async (r: EngineResult) => {
      setResult(r);
      setSaved(null);
      const st = sRef.current;
      setSaved(await save(r, { kind: "practice", mode: `${st.mode}${st.duration ? `-${st.duration}s` : "-passage"}`, language: st.language }));
    },
    [save],
  );

  const engine = useTypingEngine({
    text,
    durationSec: s.duration || null,
    onFinish,
    extend: () => makeText(sRef.current),
    onKey: ({ expected, correct }) => {
      click(correct);
      if (!correct && expected) {
        const k = keyForChar(expected, sRef.current.language === "hindi" ? "inscript" : "qwerty");
        if (k) setFlash({ code: k.code, id: ++flashId.current });
      }
    },
  });

  const update = (patch: Partial<Settings>) => {
    setResult(null);
    setS((prev) => ({ ...prev, ...patch }));
  };

  const restart = useCallback(
    (same = false) => {
      setResult(null);
      setSaved(null);
      if (same) engine.reset(engine.text);
      else setText(makeText(sRef.current));
    },
    [engine, makeText],
  );

  // Tab+Enter (or Esc) restarts, like most typing sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && engine.status !== "idle") {
        e.preventDefault();
        restart(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [engine.status, restart]);

  const hindi = isIndic(s.language);
  useCurrentAffairs(s.language === "hindi" ? "hindi" : "english", s.mode === "gk");
  const modes = useMemo(() => CONTENT_MODES.filter((m) => !hindi || m.hindi), [hindi]);
  const running = engine.status === "running";
  // v2.9.5: Focus view on a desktop — while typing, the two settings rows fold away so the text and the hand guide
  // move up; if the hand guide is still cut off at the bottom, scroll once so it fits (stats stay visible).
  const focusTyping = running && s.view === "focus";
  const testRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusTyping || typeof window === "undefined" || !window.matchMedia("(min-width: 861px)").matches) return;
    const t = window.setTimeout(() => {
      const root = testRef.current;
      const hands = root?.querySelector<HTMLElement>(".th-hands-main");
      const stats = root?.querySelector<HTMLElement>(".th-live");
      if (!root || !hands) return;
      const cut = hands.getBoundingClientRect().bottom - window.innerHeight + 12;
      if (cut <= 0) return;
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--th-header-h")) * 16 || 60;
      const room = (stats || root).getBoundingClientRect().top - header - 8;
      const by = Math.min(cut, Math.max(0, room));
      if (by > 0) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: by, behavior: reduce ? "auto" : "smooth" });
      }
    }, 260); // after the settings rows have folded
    return () => window.clearTimeout(t);
  }, [focusTyping]);
  const modeLabel = CONTENT_MODES.find((m) => m.id === s.mode)?.label;

  const primaryControls = (
    <>
      <fieldset className="th-ctl">
        <legend className="th-ctl-label">Time</legend>
        <div className="th-chips">
          {DURATIONS.map((d) => (
            <button key={d.v} className="th-chip" aria-pressed={s.duration === d.v} onClick={() => update({ duration: d.v })}>
              {d.l}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="th-ctl">
        <legend className="th-ctl-label">Language</legend>
        <div className="th-chips">
          <button className="th-chip" aria-pressed={s.language === "english"} onClick={() => update({ language: "english" })}>English</button>
          <button className="th-chip th-hindi" aria-pressed={s.language === "hindi"} onClick={() => update({ language: "hindi", mode: CONTENT_MODES.find((m) => m.id === s.mode)?.hindi ? s.mode : "words" })}>
            हिंदी
          </button>
          <select
            className="th-select th-select-sm th-hindi"
            aria-label="Other Indian languages"
            value={s.language !== "english" && s.language !== "hindi" ? s.language : ""}
            onChange={(e) => e.target.value && update({ language: e.target.value as TypingLanguage, mode: e.target.value ? (s.mode === "words" ? "words" : "sentences") : s.mode })}
          >
            <option value="">+ मराठी · ਪੰਜਾਬੀ · ગુજરાતી · বাংলা</option>
            {TYPING_LANGS.filter((l) => l !== "english" && l !== "hindi").map((l) => <option key={l} value={l}>{LANG_INFO[l].native} ({LANG_INFO[l].label})</option>)}
          </select>
        </div>
      </fieldset>
      <fieldset className="th-ctl th-ctl-wide">
        <legend className="th-ctl-label">Text</legend>
        <select className="th-select th-select-sm" value={s.mode} onChange={(e) => update({ mode: e.target.value as ContentMode })} aria-label="Text type">
          {["Text", "Exam style", "Special", "Professional"].map((g) => (
            <optgroup key={g} label={g}>
              {modes.filter((m) => m.group === g).map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {s.mode === "words" && !hindi && (
          <div className="th-chips">
            <button className="th-chip" aria-pressed={s.capitals} onClick={() => update({ capitals: !s.capitals })}>Aa capitals</button>
            <button className="th-chip" aria-pressed={s.punctuation} onClick={() => update({ punctuation: !s.punctuation })}>,. punctuation</button>
          </div>
        )}
      </fieldset>
      <fieldset className="th-ctl">
        <legend className="th-ctl-label">View</legend>
        <div className="th-chips">
          <button className="th-chip" aria-pressed={s.view === "focus"} onClick={() => update({ view: "focus" })}>Focus</button>
          <button className="th-chip" aria-pressed={s.view === "exam"} onClick={() => update({ view: "exam" })}>Exam hall</button>
        </div>
      </fieldset>
    </>
  );

  const secondaryControls = (
    <>
      <fieldset className="th-ctl">
        <legend className="th-ctl-label">Guide & sound</legend>
        <div className="th-chips">
          <button className="th-chip" aria-pressed={s.hands} onClick={() => setS((p) => ({ ...p, hands: !p.hands }))}>
            <Hand size={14} aria-hidden="true" /> Hands
          </button>
          <button className="th-chip" aria-pressed={s.zones} onClick={() => setS((p) => ({ ...p, zones: !p.zones }))}>Finger colours</button>
          <button className="th-chip" aria-pressed={s.sound} onClick={() => setS((p) => ({ ...p, sound: !p.sound }))} aria-label="Key sounds">
            {s.sound ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />} Sound
          </button>
        </div>
      </fieldset>
      <fieldset className="th-ctl">
        <legend className="th-ctl-label">Text size</legend>
        <div className="th-chips">
          <button className="th-chip" onClick={() => setS((p) => ({ ...p, fontSize: Math.max(16, p.fontSize - 2) }))} aria-label="Smaller text"><Minus size={14} /></button>
          <span className="th-ctl-num">{s.fontSize}px</span>
          <button className="th-chip" onClick={() => setS((p) => ({ ...p, fontSize: Math.min(40, p.fontSize + 2) }))} aria-label="Larger text"><Plus size={14} /></button>
        </div>
      </fieldset>
    </>
  );

  if (!ready || !text) return <div className="th-test-skel" aria-busy="true" />;

  return (
    <div ref={testRef} className={`th-test${running ? " is-running" : ""}`}>
      {/* Desktop settings bar — folds away while typing in Focus view, dims in Exam-hall view */}
      <div
        className={`th-test-controls${focusTyping ? " is-folded" : running ? " is-dimmed" : ""}`}
        aria-label="Test settings"
        aria-hidden={focusTyping || undefined}
        inert={focusTyping || undefined}
      >
        {primaryControls}
        <button className="th-btn th-btn-sm th-test-more" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={15} aria-hidden="true" /> Display
        </button>
      </div>
      {/* Mobile summary + sheet */}
      <div className="th-test-summary">
        <button className="th-btn th-btn-sm" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={15} aria-hidden="true" /> Settings
        </button>
        <span className="th-test-summary-text">
          {s.duration ? DURATIONS.find((d) => d.v === s.duration)?.l : "Passage"} · {LANG_INFO[s.language].native} · {modeLabel}
        </span>
        <button className="th-icon-btn" onClick={() => restart(false)} aria-label="New text"><RotateCcw size={18} /></button>
      </div>
      {sheet && (
        <div className="th-sheet-backdrop" onClick={() => setSheet(false)} role="presentation">
          <div className="th-sheet" role="dialog" aria-modal="true" aria-label="Test settings" onClick={(e) => e.stopPropagation()}>
            <div className="th-sheet-head">
              <strong>Test settings</strong>
              <button className="th-icon-btn" onClick={() => setSheet(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="th-sheet-body">
              <div className="th-sheet-primary">{primaryControls}</div>
              {secondaryControls}
              <button type="button" className="th-btn th-btn-ghost th-a11y-inline" onClick={() => { setSheet(false); openA11yPanel(); }}>
                <Accessibility size={16} aria-hidden="true" /> Text size, fonts and colours for the whole site
              </button>
            </div>
            <button className="th-btn th-btn-primary th-btn-block" onClick={() => setSheet(false)}>Done</button>
          </div>
        </div>
      )}

      {result ? (
        <>
          <ResultsPanel
            result={result}
            saved={saved?.saved ?? null}
            resultId={saved?.resultId}
            xp={saved?.xp}
            layout={hindi ? "inscript" : "qwerty"}
            onRetry={() => restart(true)}
            onNext={() => restart(false)}
          >
            <CoachPanel input={{ hindiTyping: hindi, wpm: result.wpm, rawWpm: result.rawWpm, accuracy: result.accuracy, consistency: result.consistency, backspaces: result.backspaces, totalKeystrokes: result.totalKeystrokes, errorKeystrokes: result.errorKeystrokes, elapsedSec: result.elapsedSec, samples: result.samples, problemKeys: result.problemKeys, confusions: result.confusions, typed: result.typed, pauses: countPauses(result.timeline) }} />
            {s.mode === "gk" && (s.language === "english" || s.language === "hindi") && <GkQuiz text={result.text} typedLength={result.typed.length} lang={s.language} />}
            {result.timeline && result.timeline.length > 5 && <ReplayPlayer timeline={result.timeline} text={result.text} hindi={hindi} />}
          </ResultsPanel>
          <AdSlot placement="results" />
        </>
      ) : (
        <>
          <OtgTip show={likelyPhoneOnly} />
          <LiveStats engine={engine} />
          {s.view === "exam" ? (
            <ExamView engine={engine} hindi={hindi} highlight fontSize={Math.max(16, s.fontSize - 4)} />
          ) : (
            <TypingStage engine={engine} hindi={hindi} fontSize={s.fontSize} lines={3} />
          )}
          <div className="th-test-belt">
            <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => restart(false)}>
              <RotateCcw size={15} aria-hidden="true" /> New text <span className="th-kbd">Esc</span>
            </button>
            {running && (
              <button className="th-btn th-btn-ghost th-btn-sm" onClick={() => engine.finish()}>
                Finish now
              </button>
            )}
          </div>
          {s.hands && (
            <HandGuide
              nextChar={engine.nextChar}
              afterChar={engine.text[engine.typed.length + 1]}
              layout={hindi ? "inscript" : "qwerty"}
              showZones={s.zones}
              flash={flash}
              className="th-hands-main"
            />
          )}
        </>
      )}
    </div>
  );
}
