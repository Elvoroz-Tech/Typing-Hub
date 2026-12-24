"use client";

import { useEffect, useRef, useState } from "react";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";
import { gfxLevel, type GfxLevel } from "@/lib/client/arcadePrefs";
import type { GameState } from "../core/types";
import type { Skin } from "./skins";
import type { Stage3D } from "./stage";

export interface LiveSkin { stage: Stage3D; skin: Skin }

/**
 * Loads a word game's 3D scene (three.js + models are only downloaded here, when a game is opened with 3D on).
 * Any failure — no WebGL, a lost connection, an old browser — quietly leaves the classic 2D art in place.
 */
export function useSkin(slug: string, wrap: React.RefObject<HTMLElement | null>, canvas: React.RefObject<HTMLCanvasElement | null>) {
  const live = useRef<LiveSkin | null>(null);
  const [prefs] = useArcadePrefs();
  const [level, setLevel] = useState<GfxLevel | null>(null);
  const [status, setStatus] = useState<"off" | "loading" | "on">("loading");
  const [progress, setProgress] = useState(0);
  useEffect(() => setLevel(gfxLevel(prefs.gfx)), [prefs.gfx]);
  useEffect(() => {
    if (!level) return;
    if (level === "2d") {
      setStatus("off");
      return;
    }
    let dead = false;
    let stage: Stage3D | null = null;
    setStatus("loading");
    setProgress(0);
    void (async () => {
      try {
        const [{ SKINS }, { Stage3D: Stage }, { loadAssets }] = await Promise.all([import("./skins"), import("./stage"), import("./assets")]);
        const def = SKINS[slug];
        if (!def || dead) return void (dead || setStatus("off"));
        const assets = await loadAssets(def.kits, def.chars, (d, t) => !dead && setProgress(d / t));
        if (dead || !canvas.current || !wrap.current) return;
        stage = new Stage(canvas.current, level);
        if (!stage.renderer) throw new Error("no webgl");
        const r = wrap.current.getBoundingClientRect();
        stage.resize(r.width, r.height);
        stage.useAssets(assets);
        const skin = def.build(stage);
        stage.tick(0);
        live.current = { stage, skin };
        setStatus("on");
      } catch {
        stage?.dispose();
        stage = null;
        if (!dead) setStatus("off");
      }
    })();
    return () => {
      dead = true;
      live.current = null;
      stage?.dispose();
    };
  }, [slug, level, wrap, canvas]);
  /** Changing quality needs a fresh canvas (a WebGL context cannot be recreated on the same one). */
  return { live, status, progress, key: level ?? "auto" };
}

/** One frame: move the camera, place every entity, draw. */
export function drawSkin(l: LiveSkin, s: GameState, dt: number, realDt: number) {
  l.stage.calm = s.calm;
  l.stage.tick(dt);
  l.skin.update(s, dt);
  l.stage.render(realDt);
}
