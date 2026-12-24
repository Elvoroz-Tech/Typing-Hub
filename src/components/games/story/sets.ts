import type { Stage3D } from "../core3d/stage";
import type { Actor } from "../core3d/stage";
import type { Director, Foe } from "./engine";
import { dress, type Outfit } from "../core3d/looks";

/** Scenery and enemies shared by the story games. */
export const rnd = (seed: number) => Math.abs(Math.sin(seed * 57.3 + 9.7) * 43758.5453) % 1;

/** A stone hall running along -z. Returns nothing; everything goes into st.world. */
export function hall(st: Stage3D, o: { len: number; w?: number; z0?: number; torches?: boolean; lampColor?: string; rubble?: boolean; banners?: boolean; shelves?: boolean; end?: "wall" | "door" | "gate" | "open"; floor?: string; seed?: number }) {
  const w = o.w ?? 3; // tiles
  const z0 = o.z0 ?? 6;
  const seed = o.seed ?? 1;
  const half = (w * 4) / 2;
  const n = Math.ceil(o.len / 4);
  const main: { x: number; z: number; ry: number }[] = [];
  const odd: { x: number; z: number; ry: number }[] = [];
  for (let i = -1; i < n; i++) for (let k = 0; k < w; k++) (rnd(seed + i * 7 + k * 3) > 0.84 ? odd : main).push({ x: -half + 2 + k * 4, z: z0 - i * 4 - 2, ry: 0 });
  st.scatter("dungeon", o.floor ?? "floor_tile_large", main, { shadow: false });
  st.scatter("dungeon", o.floor ? o.floor : "floor_tile_large_rocks", odd, { shadow: false });
  const walls: Record<string, { x: number; z: number; ry: number }[]> = {};
  for (let i = -1; i < n; i++) for (const s of [-1, 1]) {
    const r = rnd(seed + i * 3 + s * 11);
    const name = o.shelves && r > 0.35 ? "wall_shelves" : r > 0.86 ? "wall_cracked" : r > 0.74 ? "wall_arched" : r > 0.68 && o.rubble ? "wall_broken" : "wall";
    (walls[name] ??= []).push({ x: s * half, z: z0 - i * 4 - 2, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  }
  for (const [name, p] of Object.entries(walls)) st.scatter("dungeon", name, p);
  const end = o.end ?? "wall";
  if (end !== "open") for (let k = 0; k < w; k++) {
    const mid = k === Math.floor(w / 2);
    st.prop("dungeon", mid && end === "door" ? "wall_doorway" : mid && end === "gate" ? "wall_gated" : "wall", -half + 2 + k * 4, z0 - n * 4);
  }
  for (let i = 0; i < n; i += 2) for (const s of [-1, 1]) {
    st.prop("dungeon", o.banners && i % 4 ? "banner_patternA_red" : "pillar", s * (half - 0.7), z0 - i * 4 - 4, { ry: o.banners && i % 4 ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : 0 });
    if (o.torches !== false && (i / 2 + (s > 0 ? 1 : 0)) % 2 === 0) {
      st.prop("dungeon", "torch_mounted", s * (half - 0.35), z0 - i * 4 - 2, { y: 2.4, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, shadow: false });
      st.lamp(s * (half - 1), 3, z0 - i * 4 - 2, o.lampColor ?? "#ff9a4a", 24, { flicker: 0.45, glow: 1.9 });
    }
  }
}
/** Loose furniture against the walls of a hall. */
export function clutter(st: Stage3D, spots: [string, number, number, number?, number?][], kit: "dungeon" | "spooky" | "kitchen" | "hex" | "space" | "city" = "dungeon") {
  for (const [n, x, z, ry, s] of spots) st.prop(kit, n, x, z, { ry: ry ?? 0, s: s ?? 1 });
}

export type Bones = "minion" | "warrior" | "rogue" | "mage";
/** A skeleton enemy of a given type, ready for Director.battle. */
export function bones(kind: Bones, from: [number, number], o: Partial<Foe> & { k?: number } = {}): Foe {
  const base: Record<Bones, Partial<Foe>> = {
    minion: { speed: 1.25, walk: "Walking_D_Skeletons", len: [3, 5], power: 8 },
    rogue: { speed: 2.1, walk: "Running_A", len: [3, 4], power: 7, attack: "1H_Melee_Attack_Stab" },
    warrior: { speed: 1, walk: "Walking_A", len: [5, 8], power: 14, hp: 2, attack: "1H_Melee_Attack_Chop" },
    mage: { speed: 0.8, walk: "Walking_A", len: [6, 10], power: 16, attack: "Spellcast_Shoot" },
  };
  return {
    from,
    make: (d: Director): Actor => {
      const a = d.st.actor(`skeleton-${kind}`);
      const g = { minion: null, rogue: "Skeleton_Blade", warrior: "Skeleton_Axe", mage: "Skeleton_Staff" }[kind];
      if (g) a.hold(d.st.lib!.prop("arms", g));
      if (kind === "warrior") a.hold(d.st.lib!.prop("arms", "Skeleton_Shield_Small_A"), "l");
      a.scale(o.k ?? (kind === "warrior" ? 1.12 : 1));
      return a;
    },
    ...base[kind],
    ...o,
  };
}
/** A few enemies coming from the far end, spread over time. */
export function wave(kinds: Bones[], z: number, o: { gap?: number; spread?: number; x?: number } = {}): Foe[] {
  return kinds.map((k, i) => bones(k, [(o.x ?? 0) + (rnd(i * 5 + z) - 0.5) * (o.spread ?? 7), z - rnd(i + 2) * 2], { delay: i * (o.gap ?? 2.4) }));
}
export const person = (d: Director, who: string, o: Outfit, x: number, z: number, ry = 0, gear: string[] = []): Actor => d.as(who, dress(d.st, o, gear).at(x, z, ry));
