"use client";

import { lsGet, lsSet } from "./storage";

/** Arcade settings shared by every game: graphics quality, sounds and music. Stored per browser. */
export type GfxPref = "auto" | "high" | "medium" | "lite" | "2d";
export type GfxLevel = Exclude<GfxPref, "auto">;
export interface ArcadePrefs { gfx: GfxPref; sound: boolean; music: boolean; volume: number; musicVolume: number }

const KEY = "th.arcade.prefs.v1";
export const ARCADE_PREFS_EVENT = "th:arcade-prefs";
export const ARCADE_DEFAULTS: ArcadePrefs = { gfx: "auto", sound: true, music: true, volume: 0.7, musicVolume: 0.45 };

const num = (v: unknown, d: number) => (typeof v === "number" && v >= 0 && v <= 1 ? v : d);
export function normalizeArcadePrefs(raw: unknown): ArcadePrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    gfx: ["auto", "high", "medium", "lite", "2d"].includes(r.gfx as string) ? (r.gfx as GfxPref) : "auto",
    sound: typeof r.sound === "boolean" ? r.sound : true,
    music: typeof r.music === "boolean" ? r.music : true,
    volume: num(r.volume, ARCADE_DEFAULTS.volume),
    musicVolume: num(r.musicVolume, ARCADE_DEFAULTS.musicVolume),
  };
}
export const getArcadePrefs = (): ArcadePrefs => (typeof window === "undefined" ? ARCADE_DEFAULTS : normalizeArcadePrefs(lsGet<unknown>(KEY, null)));
export function setArcadePrefs(patch: Partial<ArcadePrefs>) {
  lsSet(KEY, normalizeArcadePrefs({ ...getArcadePrefs(), ...patch }));
  window.dispatchEvent(new Event(ARCADE_PREFS_EVENT));
}

let detected: GfxLevel | null = null;
/**
 * What this device can draw comfortably. Many visitors are on low-cost phones: no graphics chip or very little
 * memory means the classic 2D art (nothing extra to download); phones get medium; computers get high.
 */
export function detectGfx(): GfxLevel {
  if (detected) return detected;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return (detected = "2d");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return (detected = "2d");
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
    const mem = nav.deviceMemory ?? 4;
    const cores = nav.hardwareConcurrency ?? 4;
    if (nav.connection?.saveData || /2g/.test(nav.connection?.effectiveType ?? "")) return (detected = "2d");
    const phone = window.matchMedia?.("(pointer: coarse)").matches;
    if (mem <= 2 || cores <= 2) return (detected = "lite");
    if (phone || mem <= 4 || cores <= 4) return (detected = "medium");
    return (detected = "high");
  } catch {
    return (detected = "2d");
  }
}
export const gfxLevel = (p: GfxPref = getArcadePrefs().gfx): GfxLevel => (p === "auto" ? detectGfx() : p);
