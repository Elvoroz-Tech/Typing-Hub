"use client";

import { useEffect, useRef, useState } from "react";
import { Rocket, Skull, Castle, Orbit, CarFront, Footprints, Building2, WandSparkles, Swords, ChefHat, CircleDot, Candy, Smile, Search, type LucideIcon } from "lucide-react";
import { WORD_GAMES } from "./registry";
import { createState, drawScene, makeFxApi, tickEffects } from "./core/WordGame";
import { SoundBank } from "./core/sfx";
import type { GameDef, GameState, GameApi } from "./core/types";
import { drawRacePoster } from "./RaceScene";
import { drawDuelPoster } from "./DuelScene";
import { drawDetectivePoster } from "./DetectiveScene";
import { prefersCalm } from "@/lib/client/a11y";

const ICON: Record<string, LucideIcon> = {
  "word-invasion": Rocket,
  "zombie-survival": Skull,
  "word-tower-defense": Castle,
  "gravity-typer": Orbit,
  "type-racer": CarFront,
  "runner-rush": Footprints,
  "type-runner": Building2,
  "wizard-duel": WandSparkles,
  "spell-brawler": Swords,
  "typing-restaurant": ChefHat,
  "bubble-buffet": CircleDot,
  "falling-feast": Candy,
  "word-muncher": Smile,
  "typing-detective": Search,
};

const SAMPLE = ["type", "exam", "speed", "clerk", "focus", "notice", "ledger", "quick", "stamp", "file", "verify", "draft", "register", "memo", "order", "jump"];

type Painter = { draw: (c: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void };

/**
 * A live "attract mode" for word games: the real game scene, simulated with
 * an auto-typist so posters show characters moving, words being cleared and
 * the environment animating.
 */
function wordGamePainter(def: GameDef, words: string[]): Painter {
  let s: GameState | null = null;
  let api: GameApi | null = null;
  const sfx = new SoundBank();
  sfx.enabled = false;
  const pool = [...words, ...SAMPLE].filter((x) => /^[a-z]+$/.test(x));
  const idRef = { current: 1 };
  let spawnT = 0;
  let typeT = 0;
  const pick = (min = 3, max = 8) => {
    const used = new Set(s?.entities.map((e) => e.word[0]));
    const ok = pool.filter((p) => p.length >= min && p.length <= max && !used.has(p[0]));
    return ok[Math.floor(Math.random() * ok.length)] || pool[Math.floor(Math.random() * pool.length)] || "type";
  };
  const step = (dt: number) => {
    if (!s || !api) return;
    s.t += dt;
    s.dt = dt;
    def.update?.(s, dt, api);
    spawnT -= dt;
    if (spawnT <= 0 && s.entities.length < Math.min(5, def.maxAlive(s))) {
      def.spawnOne(s, api);
      spawnT = Math.max(0.7, def.spawnEvery(s));
    }
    for (const e of s.entities) if (!e.dead && def.move(e, s, dt, api)) e.dead = true;
    // auto-typist: lock the most dangerous target and type ~9 chars/second
    typeT -= dt;
    if (typeT <= 0) {
      typeT = 0.11;
      let tgt = s.entities.find((e) => e.id === s!.targetId && !e.dead);
      if (!tgt) {
        const danger = def.danger || ((e: { y: number }) => e.y);
        // let targets travel on screen for a while first so the scene stays busy
        const cand = s.entities.filter((e) => !e.dead && e.word.trim() && !e.d.cleared && !e.d.trap && !e.d.bad && s!.t - e.born > 2.6 && e.x > 0 && e.x < s!.w && e.y > 0 && e.y < s!.h);
        tgt = cand.sort((a, b) => danger(b, s!) - danger(a, s!))[0];
        if (tgt) s.targetId = tgt.id;
      }
      if (tgt) {
        tgt.typed++;
        tgt.d.hitAt = s.t;
        s.shotAt = s.t;
        def.onType?.(tgt, s, api);
        if (tgt.typed >= tgt.word.length) {
          if (tgt.chain?.length) {
            tgt.word = tgt.chain.shift()!;
            tgt.typed = 0;
          } else {
            tgt.dead = true;
            s.targetId = null;
            s.combo++;
            s.kills++;
            api.ring(tgt.x, tgt.y, def.accent, 40);
            def.onKill(tgt, s, api);
          }
        }
      }
    }
    for (const e of s.entities) if (e.dead) s.dying.push({ e, at: s.t, style: def.deathStyle ? def.deathStyle(e) : "pop", dir: 1 });
    s.entities = s.entities.filter((e) => !e.dead);
    s.dying = s.dying.filter((d) => s!.t - d.at < 0.8 && d.style !== "none");
    s.lives = s.maxLives; // posters never lose
    s.banner = null;
    tickEffects(s, dt);
  };
  return {
    draw: (c, w, h, t, dt) => {
      if (!s || s.w !== w || s.h !== h) {
        s = createState(def, w, h, { difficulty: "normal", hindi: false });
        s.phase = "play";
        s.calm = prefersCalm();
        s.textScale = 0.85;
        api = makeFxApi(() => s!, sfx, pick, idRef);
        def.setup?.(s, api);
        // warm up so the scene is already busy
        for (let i = 0; i < 240; i++) step(1 / 30);
      }
      if (dt > 0) step(dt);
      drawScene(c, def, s, { labels: true });
      void t;
    },
  };
}

function painterFor(slug: string, words: string[]): Painter | null {
  const def = WORD_GAMES[slug];
  if (def) return wordGamePainter(def, words);
  if (slug === "type-racer") return { draw: (c, w, h, t) => drawRacePoster(c, w, h, t) };
  if (slug === "wizard-duel") return { draw: (c, w, h, t) => drawDuelPoster(c, w, h, t, "wizard") };
  if (slug === "spell-brawler") return { draw: (c, w, h, t) => drawDuelPoster(c, w, h, t, "brawler") };
  if (slug === "typing-detective") return { draw: (c, w, h, t) => drawDetectivePoster(c, w, h, t) };
  return null;
}

/**
 * Poster art for a game: a live preview of the real scene. Static on the
 * games hub until hovered (cheap with 14 cards); always animated in the
 * launcher (`live`). Falls back to the themed icon before the canvas paints.
 */
export function GameArt({ slug, words = [], live = false }: { slug: string; words?: string[]; live?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [painted, setPainted] = useState(false);
  const wordsKey = words.join(",");

  useEffect(() => {
    const cv = canvasRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const painter = painterFor(slug, wordsKey ? wordsKey.split(",") : []);
    if (!painter) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let running = false;
    let visible = true;
    let hovering = false;
    let t = 2.4;
    let last = 0;
    let w = 0;
    let h = 0;
    const size = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const paint = (dt: number) => {
      try {
        ctx.clearRect(0, 0, w, h);
        painter.draw(ctx, w, h, t, dt);
      } catch {
        /* a poster must never break the page */
      }
    };
    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      paint(dt);
      if (running) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running || prefersCalm()) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const update = () => ((live || hovering) && visible ? start() : stop());
    size();
    paint(0);
    setPainted(true);
    const ro = new ResizeObserver(() => {
      size();
      paint(0);
    });
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      update();
    });
    io.observe(wrap);
    const host = wrap.closest("a, .th-launcher-art") ?? wrap;
    const enter = () => {
      hovering = true;
      update();
    };
    const leave = () => {
      hovering = false;
      update();
    };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("focusin", enter);
    host.addEventListener("focusout", leave);
    update();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointerenter", enter);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("focusin", enter);
      host.removeEventListener("focusout", leave);
    };
  }, [slug, wordsKey, live]);

  const I = ICON[slug] || Rocket;
  return (
    <span className="th-gameart" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} className="th-gameart-canvas" />
      {!painted && <I className="th-gameart-icon" strokeWidth={1.6} />}
    </span>
  );
}
