"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { BookOpen, ChevronRight, LoaderCircle, Lock, LogOut, Pause, Play, RotateCcw, Star, Backpack, Target as TargetIcon } from "lucide-react";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { gfxLevel } from "@/lib/client/arcadePrefs";
import { prefersCalm, textScale } from "@/lib/client/a11y";
import { focusNoScroll } from "@/lib/client/typingFocus";
import { useModern } from "@/lib/client/vizPrefs";
import { round1 } from "@/lib/shared/scoring";
import { useGameFocus } from "@/hooks/useTypingFocus";
import { useSaveResult } from "@/hooks/useSaveResult";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { GameSummary } from "../GameSummary";
import { ArcadeSettings, FullscreenButton } from "../ArcadeSettings";
import type { EndStats, GameOptions } from "../core/WordGame";
import { SoundBank } from "../core/sfx";
import type { Director, StoryDef, Target } from "./engine";
import { loadStory, saveStory, starsFor, type StorySave } from "./save";

type Menu =
  | { kind: "map" }
  | { kind: "loading"; p: number }
  | { kind: "play" }
  | { kind: "defeat"; reason: string }
  | { kind: "done"; chapter: number; stars: number; end: EndStats }
  | { kind: "ending"; title: string; text: string }
  | { kind: "error" };

const LOADERS: Record<string, () => Promise<{ story: StoryDef }>> = {
  "akshar-quest": () => import("./stories/quest"),
  "haunted-haveli": () => import("./stories/haveli"),
  "mission-mangal": () => import("./stories/mars"),
  "dak-express": () => import("./stories/dak"),
  "rajya-kingdom": () => import("./stories/rajya"),
  "rasoi-royale": () => import("./stories/rasoi"),
};
export const STORY_SLUGS = Object.keys(LOADERS);

export function StoryGame({ slug, title, options, onExit }: { slug: string; title: string; options: GameOptions; onExit: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvas3d = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dir = useRef<Director | null>(null);
  const sfx = useRef(new SoundBank());
  const retry = useRef<((go: boolean) => void) | null>(null);
  const pausedRef = useRef(false);
  const run = useRef(0);
  const [story, setStory] = useState<StoryDef | null>(null);
  const [menu, setMenu] = useState<Menu>({ kind: "map" });
  const [save, setSave] = useState<StorySave>(() => loadStory(slug));
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(true);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [prefs] = useArcadePrefs();
  const [modern] = useModern();
  const saveResult = useSaveResult();
  const opts = useRef(options);
  const playing = menu.kind === "play" && !paused;
  useGameFocus({ rootRef, inputRef, playing });

  useEffect(() => {
    let live = true;
    void LOADERS[slug]!().then((m) => live && setStory(m.story), () => live && setMenu({ kind: "error" }));
    return () => { live = false; };
  }, [slug]);
  useEffect(() => void sfx.current.applyPrefs(), [prefs]);
  useEffect(() => {
    const s = sfx.current;
    return () => {
      run.current++;
      dir.current?.stop();
      dir.current?.st.dispose();
      dir.current = null;
      s.dispose();
    };
  }, []);

  // ── frame loop ────────────────────────────────────────
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const size = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      const o = overlay.current;
      if (!r || !o) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      o.width = Math.round(r.width * dpr);
      o.height = Math.round(r.height * dpr);
      o.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0);
      dir.current?.st.resize(r.width, r.height);
    };
    size();
    const ro = new ResizeObserver(size);
    if (wrapRef.current) ro.observe(wrapRef.current);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const real = Math.min(0.2, (now - last) / 1000);
      last = now;
      const d = dir.current;
      const c = overlay.current?.getContext("2d");
      if (!d || !c) return;
      const dt = pausedRef.current ? 0 : Math.min(0.05, real);
      d.st.calm = prefersCalm();
      if (dt) d.tick(dt);
      d.st.tick(dt);
      d.st.render(real);
      drawLabels(c, d);
    };
    raf = requestAnimationFrame(frame);
    const hide = () => { if (document.hidden && dir.current && !pausedRef.current) { pausedRef.current = true; setPaused(true); } };
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => {
    pausedRef.current = paused;
    sfx.current.pause(paused);
    if (!paused) focusNoScroll(inputRef.current);
  }, [paused]);

  const finish = useCallback(
    async (d: Director, chapter: number) => {
      const secs = Math.max(1, d.active);
      const wpm = round1(d.chars / 5 / (secs / 60));
      const accuracy = d.keys ? round1((Math.max(0, d.keys - d.errs) / d.keys) * 100) : 100;
      const stars = starsFor(accuracy, d.defeats);
      const score = Math.round(d.chars * 10 * (accuracy / 100) + d.bestCombo * 40 + stars * 500);
      const end: EndStats = { won: true, score, wpm, accuracy, kills: d.kills, maxCombo: d.bestCombo, wave: chapter + 1, seconds: Math.round(secs), best: false, trace: { ...d.trace } };
      const chars = d.chars;
      const keys = d.keys;
      const errs = d.errs;
      setSave((s) => {
        const list = [...s.stars];
        list[chapter] = Math.max(list[chapter] ?? 0, stars);
        const last = chapter + 1 >= d.def.chapters.length;
        const n: StorySave = { chapter: Math.max(s.chapter, last ? chapter : chapter + 1), scene: 0, stars: list, flags: { ...d.flags }, done: s.done || last };
        saveStory(slug, n);
        return n;
      });
      sfx.current.music?.stop();
      sfx.current.stopAmbience();
      sfx.current.play("win");
      setMenu({ kind: "done", chapter, stars, end });
      if (chars > 20) {
        await saveResult(
          { wpm, rawWpm: round1(keys / 5 / (secs / 60)), accuracy, consistency: 0, correctChars: chars, errorChars: errs, totalKeystrokes: keys, errorKeystrokes: errs, backspaces: 0, elapsedSec: secs, typed: "", text: "", samples: [], problemKeys: {}, confusions: {} },
          { kind: "game", mode: slug, language: "english" },
        );
      }
    },
    [saveResult, slug],
  );

  const play = useCallback(
    async (chapter: number, scene: number) => {
      if (!story) return;
      const me = ++run.current;
      const gone = () => run.current !== me;
      dir.current?.stop();
      setPaused(false);
      try {
        const eng = await import("./engine");
        let d = dir.current;
        if (d) {
          // same stage, new run
          const st = d.st;
          d = new eng.Director(story, st, sfx.current, opts.current.words, d.k);
        } else {
          setMenu({ kind: "loading", p: 0 });
          const { loadAssets } = await import("../core3d/assets");
          const assets = await loadAssets(story.kits, story.chars, (a, b) => !gone() && setMenu({ kind: "loading", p: a / b }));
          if (gone() || !canvas3d.current || !wrapRef.current) return;
          const lvl = gfxLevel();
          d = eng.openStory(story, canvas3d.current, assets, lvl === "2d" ? "lite" : lvl, sfx.current, opts.current.words, opts.current.difficulty);
          const r = wrapRef.current.getBoundingClientRect();
          d.st.resize(r.width, r.height);
        }
        dir.current = d;
        if (process.env.NODE_ENV !== "production") (window as unknown as { __thStory?: unknown }).__thStory = d;
        const saved = loadStory(slug);
        d.flags = chapter === 0 && scene === 0 ? {} : { ...saved.flags };
        d.ui.items = Object.keys(d.flags).filter((f) => f.startsWith("item:") && d.flags[f]).map((f) => f.slice(5));
        d.subscribe(redraw);
        setMenu({ kind: "play" });
        focusNoScroll(inputRef.current);
        const ch = story.chapters[chapter]!;
        for (let i = scene; i < ch.scenes.length; i++) {
          setSave((s) => {
            // replaying an old chapter never moves the bookmark back
            if (chapter < s.chapter || s.done) return s;
            const n = { ...s, chapter, scene: i, flags: { ...d.flags } };
            saveStory(slug, n);
            return n;
          });
          const flags = { ...d.flags };
          const meters = d.ui.meters.map((m) => ({ ...m }));
          for (;;) {
            d.resetScene();
            story.setup?.(d);
            try {
              await ch.scenes[i]!.run(d);
              break;
            } catch (e) {
              if (e instanceof eng.Stopped || gone()) return;
              if (!(e instanceof eng.Defeat)) throw e;
              d.defeats++;
              sfx.current.music?.stop();
              sfx.current.play("lose");
              setMenu({ kind: "defeat", reason: e.reason });
              const again = await new Promise<boolean>((ok) => (retry.current = ok));
              retry.current = null;
              if (!again || gone()) return;
              d.flags = flags;
              d.ui.meters = meters.map((m) => ({ ...m, value: Math.max(m.value, m.max * 0.8) }));
              setMenu({ kind: "play" });
              focusNoScroll(inputRef.current);
            }
          }
          if (gone()) return;
        }
        await finish(d, chapter);
      } catch (e) {
        if (process.env.NODE_ENV !== "production") console.error(e);
        if (!gone()) setMenu({ kind: "error" });
      }
    },
    [finish, slug, story],
  );

  const toMap = () => {
    run.current++;
    retry.current?.(false);
    dir.current?.stop();
    sfx.current.music?.stop();
    sfx.current.stopAmbience();
    setPaused(false);
    setMenu({ kind: "map" });
  };
  const afterChapter = (chapter: number) => {
    if (!story) return;
    if (chapter + 1 < story.chapters.length) void play(chapter + 1, 0);
    else {
      const e = story.ending(loadStory(slug).flags);
      setMenu({ kind: "ending", ...e });
    }
  };

  const d = dir.current;
  const ui = menu.kind === "play" || menu.kind === "defeat" ? d?.ui : undefined;
  const phrase = d?.targets.find((t) => t.kind === "phrase");
  const total = useMemo(() => save.stars.reduce((a, b) => a + (b || 0), 0), [save.stars]);
  const refocus = () => focusNoScroll(inputRef.current);

  return (
    <div ref={rootRef} className="th-story" style={{ ["--acc" as string]: story?.accent ?? "#f2a93b" }} data-typing-zone>
      <div className="th-game-hud th-story-hud">
        <span className="th-game-hud-item th-story-name"><BookOpen size={16} aria-hidden="true" /> <strong>{title}</strong></span>
        {ui?.meters.map((m) => (
          <span key={m.id} className={`th-story-meter${m.low && m.value <= m.low ? " is-low" : ""}`}>
            <span>{m.label}</span>
            <span className="th-story-bar" role="meter" aria-label={m.label} aria-valuenow={Math.round(m.value)} aria-valuemin={0} aria-valuemax={m.max}><span style={{ width: `${(m.value / m.max) * 100}%`, background: m.color }} /></span>
            <strong>{Math.round(m.value)}</strong>
          </span>
        ))}
        {ui && ui.items.length > 0 && <span className="th-game-hud-item th-story-items" title={ui.items.join(", ")}><Backpack size={15} aria-hidden="true" /> {ui.items.join(", ")}</span>}
        <span className="th-game-hud-actions">
          <ArcadeSettings />
          <FullscreenButton target={rootRef} />
          {menu.kind === "play" && <button className="th-icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume" : "Pause"}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>}
          <button className="th-icon-btn" onClick={onExit} aria-label="Quit game"><LogOut size={18} /></button>
        </span>
      </div>

      <div className="th-game-stage th-story-stage" ref={wrapRef} onMouseDown={(e) => { if ((e.target as HTMLElement).closest("button,select,input,a,.th-arcset")) return; e.preventDefault(); refocus(); if (menu.kind === "play" && !paused) dir.current?.next(); }}>
        <canvas ref={canvas3d} className="th-game-canvas3d" aria-hidden="true" />
        <canvas ref={overlay} className="th-game-canvas" role="img" aria-label={`${title} scene`} />
        <input
          ref={inputRef}
          className="th-game-input"
          aria-label="Type the words on screen"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onInput={(e) => {
            const v = e.currentTarget.value;
            e.currentTarget.value = "";
            if (!playing) return;
            for (const ch of v) dir.current?.type(ch);
          }}
          onKeyDown={(e) => {
            if (!playing) return;
            if (e.key === "Enter") { e.preventDefault(); dir.current?.next(); }
            else if (e.key === "Escape") { e.preventDefault(); if (dir.current?.lock) dir.current.release(); else setPaused(true); }
          }}
        />
        {ui && (
          <>
            <div className={`th-story-bars${ui.bars ? " is-on" : ""}`} aria-hidden="true" />
            <div className="th-story-dark" style={{ opacity: ui.dark }} aria-hidden="true" />
            {ui.objective && !ui.title && <p className="th-story-goal"><TargetIcon size={14} aria-hidden="true" /> {ui.objective}</p>}
            {ui.toast && <p className="th-story-toast" key={ui.toast} role="status">{ui.toast}</p>}
            {ui.title && (
              <div className="th-story-title" key={ui.title.text}>
                <span>{ui.title.over}</span>
                <strong>{ui.title.text}</strong>
                {ui.title.sub && <em>{ui.title.sub}</em>}
              </div>
            )}
            <div className="th-story-dock">
              {ui.line && (
                <button type="button" className="th-story-line" onClick={() => { dir.current?.next(); refocus(); }} aria-live="polite">
                  <span className="th-story-face" style={{ borderColor: ui.line.color, background: ui.line.color }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL drawn from the 3D scene */}
                    {ui.line.face ? <img src={ui.line.face} alt="" /> : ui.line.who[0]}
                  </span>
                  <span className="th-story-say">
                    <strong style={{ color: ui.line.color }}>{ui.line.who}</strong>
                    <span key={ui.line.text} className="th-story-text">{ui.line.text}</span>
                  </span>
                  <span className="th-story-next">Enter <ChevronRight size={16} aria-hidden="true" /></span>
                </button>
              )}
              {ui.choices && (
                <div className="th-story-choices">
                  {ui.choices.prompt && <p>{ui.choices.prompt}{ui.choices.left !== undefined && <b className="th-story-clock">{ui.choices.left}s</b>}</p>}
                  {ui.choices.list.map((c, i) => {
                    const t = d?.targets.find((x) => x.kind === "choice" && x.word === c.word);
                    return (
                      <button type="button" key={c.word} className={t?.typed ? "is-on" : ""} onClick={() => { dir.current?.pick(i); refocus(); }}>
                        <span className="th-story-key">{i + 1}</span>
                        <code><i>{c.word.slice(0, t?.typed ?? 0)}</i>{c.word.slice(t?.typed ?? 0)}</code>
                        <span>{c.label}{c.hint && <small>{c.hint}</small>}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {ui.phrase && phrase && (
                <div className="th-story-phrase">
                  <p>{ui.phrase.label}{ui.phrase.left !== undefined && <b className={`th-story-clock${ui.phrase.left <= 5 ? " is-low" : ""}`}>{ui.phrase.left}s</b>}</p>
                  <div className="th-story-type"><i>{ui.phrase.text.slice(0, phrase.typed)}</i><u>{ui.phrase.text[phrase.typed] === " " ? "\u00a0" : ui.phrase.text[phrase.typed]}</u>{ui.phrase.text.slice(phrase.typed + 1)}</div>
                </div>
              )}
            </div>
          </>
        )}
        {menu.kind === "play" && !focused && !paused && <button className="th-game-veil" onClick={refocus}>Tap or click to keep typing</button>}

        {menu.kind === "map" && (
          <div className="th-story-menu">
            {!story ? <p className="th-game-loading"><LoaderCircle size={16} className="th-spin" aria-hidden="true" /> Opening the book…</p> : (
              <>
                <div className="th-story-menu-head">
                  <h2>{save.done ? "Replay any chapter" : save.chapter || save.scene ? "Continue your story" : "Chapters"}</h2>
                  <span className="th-badge"><Star size={13} fill="currentColor" aria-hidden="true" /> {total}/{story.chapters.length * 3}</span>
                </div>
                <p className="th-small">{story.howto}</p>
                <ol className="th-story-map">
                  {story.chapters.map((c, i) => {
                    const open = i <= save.chapter || save.done;
                    const here = i === save.chapter && !save.done;
                    return (
                      <li key={c.title}>
                        <button type="button" disabled={!open} className={here ? "is-here" : ""} onClick={() => void play(i, here ? save.scene : 0)}>
                          <span className="th-story-num">{open ? i + 1 : <Lock size={15} aria-label="Locked" />}</span>
                          <span className="th-story-ch"><strong>{c.title}</strong><small>{c.place} — {c.blurb}</small></span>
                          <span className="th-story-stars" aria-label={`${save.stars[i] ?? 0} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={15} fill={(save.stars[i] ?? 0) >= n ? "currentColor" : "none"} aria-hidden="true" />)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="th-game-card-actions">
                  {(save.chapter > 0 || save.scene > 0 || save.done) && <button className="th-btn th-btn-ghost" onClick={() => { const n: StorySave = { chapter: 0, scene: 0, stars: save.stars, flags: {} }; saveStory(slug, n); setSave(n); void play(0, 0); }}><RotateCcw size={16} aria-hidden="true" /> New story</button>}
                  <button className="th-btn th-btn-marigold th-btn-lg" onClick={() => void play(save.done ? 0 : save.chapter, save.done ? 0 : save.scene)}><Play size={18} aria-hidden="true" /> {save.done ? "Play again" : save.chapter || save.scene ? `Continue: chapter ${save.chapter + 1}` : "Begin the story"}</button>
                </div>
              </>
            )}
          </div>
        )}
        {menu.kind === "loading" && <div className="th-game-overlay"><div className="th-game-card"><p className="th-game-line"><LoaderCircle size={18} className="th-spin" aria-hidden="true" /> Building the world… {Math.round(menu.p * 100)}%</p><div className="th-story-bar" style={{ width: "100%" }}><span style={{ width: `${menu.p * 100}%`, background: "var(--acc)" }} /></div></div></div>}
        {menu.kind === "error" && <div className="th-game-overlay"><div className="th-game-card"><p className="th-game-line">This story could not be opened. Check your connection and try again.</p><div className="th-game-card-actions"><button className="th-btn" onClick={onExit}>Back</button><button className="th-btn th-btn-primary" onClick={() => window.location.reload()}>Reload</button></div></div></div>}
        {paused && menu.kind === "play" && <div className="th-game-overlay"><div className="th-game-card"><p className="th-game-line">Paused. Your progress is saved at the start of this scene.</p><div className="th-game-card-actions"><button className="th-btn" onClick={toMap}>Chapters</button><button className="th-btn th-btn-primary" autoFocus onClick={() => setPaused(false)}><Play size={18} aria-hidden="true" /> Resume</button></div></div></div>}
        {menu.kind === "defeat" && <div className="th-game-overlay"><div className="th-game-card"><h2>Not this time</h2><p className="th-game-line">{menu.reason}</p><div className="th-game-card-actions"><button className="th-btn" onClick={toMap}>Chapters</button><button className="th-btn th-btn-primary" autoFocus onClick={() => retry.current?.(true)}><RotateCcw size={16} aria-hidden="true" /> Try this scene again</button></div></div></div>}
        {menu.kind === "done" && story && (
          <div className="th-game-overlay">
            <div className="th-game-card th-game-end">
              <p className="th-story-over">Chapter {menu.chapter + 1} complete</p>
              <h2>{story.chapters[menu.chapter]!.title}</h2>
              <p className="th-story-stars is-big" aria-label={`${menu.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={34} fill={menu.stars >= n ? "currentColor" : "none"} aria-hidden="true" />)}</p>
              {modern && menu.end.trace && menu.end.trace.ok.length > 0 && <ErrorBoundary label="Game summary"><GameSummary end={menu.end} /></ErrorBoundary>}
              <dl className="th-game-stats">
                <div><dt>Speed</dt><dd>{menu.end.wpm} WPM</dd></div>
                <div><dt>Accuracy</dt><dd>{menu.end.accuracy}%</dd></div>
                <div><dt>Best combo</dt><dd>{menu.end.maxCombo}</dd></div>
              </dl>
              {menu.stars < 3 && <p className="th-small th-muted">{menu.stars === 1 ? "90% accuracy earns two stars." : "95% accuracy without a defeat earns three stars."}</p>}
              <div className="th-game-card-actions">
                <button className="th-btn" onClick={toMap}>Chapters</button>
                <button className="th-btn th-btn-primary th-btn-lg" autoFocus onClick={() => afterChapter(menu.chapter)}>{menu.chapter + 1 < story.chapters.length ? "Next chapter" : "See the ending"} <ChevronRight size={18} aria-hidden="true" /></button>
              </div>
            </div>
          </div>
        )}
        {menu.kind === "ending" && <div className="th-game-overlay th-story-ending"><div className="th-game-card"><p className="th-story-over">The end</p><h2>{menu.title}</h2><p className="th-game-line">{menu.text}</p><p className="th-small th-muted">Different choices lead to a different ending.</p><div className="th-game-card-actions"><button className="th-btn" onClick={toMap}>Chapters</button><button className="th-btn th-btn-primary" onClick={onExit}>More games</button></div></div></div>}
      </div>
    </div>
  );
}

// ── words floating in the world ─────────────────────────────────────────
function pill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, h / 2);
}
function drawLabels(c: CanvasRenderingContext2D, d: Director) {
  const { w, h } = d.st;
  c.clearRect(0, 0, w, h);
  if (d.hurtFlash > 0) {
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, "rgba(255,40,70,0)");
    g.addColorStop(1, `rgba(255,40,70,${0.6 * d.hurtFlash})`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  const scale = Math.min(1.5, textScale()) * (w < 520 ? 0.95 : w > 1100 ? 1.15 : 1);
  const list = d.targets.filter((t): t is Target & { at: NonNullable<Target["at"]> } => t.kind === "world" && !!t.at);
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  // nearest words are drawn last and keep their place; others move up out of the way
  for (const t of [...list].sort((a, b) => b.danger - a.danger)) {
    const p = d.st.project(t.at());
    const on = d.lock === t;
    const fs = Math.round(18 * scale * (on ? 1.12 : 1));
    c.font = `700 ${fs}px "Atkinson Hyperlegible Mono", monospace`;
    const tw = c.measureText(t.word).width;
    const bw = tw + fs * 1.1;
    const bh = fs * 1.6;
    let x = Math.max(6, Math.min(w - bw - 6, p.x - bw / 2));
    let y = Math.max(44, Math.min(h - 120, p.y - bh));
    if (!p.ok) { x = Math.max(6, w - bw - 10); y = h * 0.4; }
    for (let i = 0; i < 6; i++) {
      const hit = boxes.find((b) => x < b.x + b.w + 4 && x + bw + 4 > b.x && y < b.y + b.h + 3 && y + bh + 3 > b.y);
      if (!hit) break;
      y = hit.y > bh + 50 ? hit.y - bh - 5 : hit.y + hit.h + 5;
    }
    boxes.push({ x, y, w: bw, h: bh });
    c.fillStyle = "rgba(0,0,0,0.3)";
    pill(c, x + 1, y + 3, bw, bh);
    c.fill();
    c.fillStyle = on ? "rgba(255,255,255,0.97)" : "rgba(12,15,32,0.84)";
    pill(c, x, y, bw, bh);
    c.fill();
    const col = t.color ?? "#ffffff";
    c.strokeStyle = on ? d.def.accent : t.color ? `${t.color}` : "rgba(255,255,255,0.18)";
    c.lineWidth = on ? 2.5 : 1.3;
    c.stroke();
    if (t.life && t.left !== undefined) {
      c.save();
      pill(c, x, y, bw, bh);
      c.clip();
      const k = Math.max(0, t.left / t.life);
      c.fillStyle = k < 0.3 ? "#ff5c74" : d.def.accent;
      c.fillRect(x, y + bh - 4, bw * k, 4);
      c.restore();
    }
    const done = t.word.slice(0, t.typed);
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillStyle = on ? "#c26a00" : "#f2a93b";
    c.fillText(done, x + fs * 0.55, y + bh / 2 + 1);
    c.fillStyle = on ? "#141a33" : col;
    c.fillText(t.word.slice(t.typed), x + fs * 0.55 + c.measureText(done).width, y + bh / 2 + 1);
  }
  c.textAlign = "center";
  for (const f of d.floaters) {
    c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    c.font = `800 ${f.size}px "Bricolage Grotesque Variable", sans-serif`;
    c.lineWidth = 4;
    c.strokeStyle = "rgba(0,0,0,0.55)";
    c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;
}
