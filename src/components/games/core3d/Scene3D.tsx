"use client";

import { useEffect, useRef, useState } from "react";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { gfxLevel } from "@/lib/client/arcadePrefs";
import { A11Y_EVENT, prefersCalm } from "@/lib/client/a11y";
import type { CharName, KitName } from "./assets";
import type { Stage3D } from "./stage";

/** A 3D view driven by props: `build` creates the scene and returns its per-frame update. */
export interface SceneDef<T> { kits: KitName[]; chars: CharName[]; build: (st: Stage3D, first: T) => (live: T, dt: number) => void }

/**
 * Shows a 3D scene over a 2D fallback. The fallback is what you see while the models load, on devices without WebGL,
 * and when "Classic 2D" is chosen, so the game is playable from the first moment.
 */
export function Scene3D<T>({ load, live, children }: { load: () => Promise<SceneDef<T>>; live: T; children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cur = useRef(live);
  const loader = useRef(load);
  const [prefs] = useArcadePrefs();
  const [on, setOn] = useState(false);
  const level = gfxLevel(prefs.gfx);
  useEffect(() => {
    cur.current = live;
  });
  useEffect(() => {
    if (level === "2d") return;
    let dead = false;
    let raf = 0;
    let stage: Stage3D | null = null;
    let ro: ResizeObserver | null = null;
    const calm = () => { if (stage) stage.calm = prefersCalm(); };
    void (async () => {
      try {
        const [def, { Stage3D: Stage }, { loadAssets }] = await Promise.all([loader.current(), import("./stage"), import("./assets")]);
        const assets = await loadAssets(def.kits, def.chars);
        if (dead || !canvas.current || !wrap.current) return;
        const st = (stage = new Stage(canvas.current, level));
        if (!st.renderer) throw new Error("no webgl");
        calm();
        const size = () => { const r = wrap.current?.getBoundingClientRect(); if (r) st.resize(r.width, r.height); };
        size();
        ro = new ResizeObserver(size);
        ro.observe(wrap.current);
        st.useAssets(assets);
        const update = def.build(st, cur.current);
        window.addEventListener(A11Y_EVENT, calm);
        let last = performance.now();
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          const real = Math.min(0.2, (now - last) / 1000);
          last = now;
          const dt = Math.min(0.05, real);
          update(cur.current, dt);
          st.tick(dt);
          st.render(real);
        };
        raf = requestAnimationFrame(frame);
        setOn(true);
      } catch {
        stage?.dispose();
        stage = null;
      }
    })();
    return () => {
      dead = true;
      setOn(false);
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener(A11Y_EVENT, calm);
      stage?.dispose();
    };
  }, [level]);
  return (
    <div className="th-scene3d" ref={wrap}>
      {!on && children}
      <canvas key={level} ref={canvas} className="th-game-canvas3d" aria-hidden="true" style={{ visibility: on ? "visible" : "hidden" }} />
    </div>
  );
}
