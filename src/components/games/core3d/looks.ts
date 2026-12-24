import type * as THREE from "three";
import { cell, SKIN_TINT, type Actor, type Stage3D } from "./stage";
import type { CharName, Tint } from "./assets";

/** Outfits: one rigged body + recoloured atlas cells = many different people. */
export interface Outfit {
  body: CharName;
  skin?: keyof typeof SKIN_TINT;
  hair?: string;
  /** Main cloth colour. */
  cloth?: string;
  cloth2?: string;
  /** Repaint armour (white = space suit). */
  metal?: string;
  hide?: string[];
  scale?: number;
}
const CLOTH: Partial<Record<CharName, [Tint["box"][], Tint["box"][]]>> = {
  knight: [[cell(0, 1), cell(2, 2)], [cell(1, 1)]],
  barbarian: [[cell(0, 1), cell(1, 1)], [cell(2, 2)]],
  mage: [[cell(0, 1), cell(1, 1), cell(7, 1)], [cell(2, 1), cell(1, 2)]],
  rogue: [[cell(0, 1), cell(1, 1), cell(1, 2)], [cell(2, 2)]],
  "rogue-hooded": [[cell(0, 1), cell(1, 1), cell(1, 2)], [cell(2, 2)]],
};
/** Everything a body can carry; hidden unless asked for. */
const GEAR: Partial<Record<CharName, string[]>> = {
  knight: ["1H_Sword_Offhand", "Badge_Shield", "Rectangle_Shield", "Round_Shield", "Spike_Shield", "1H_Sword", "2H_Sword"],
  barbarian: ["1H_Axe_Offhand", "Barbarian_Round_Shield", "1H_Axe", "2H_Axe", "Mug"],
  mage: ["Spellbook", "Spellbook_open", "1H_Wand", "2H_Staff"],
  rogue: ["Knife_Offhand", "1H_Crossbow", "2H_Crossbow", "Knife", "Throwable"],
  "rogue-hooded": ["Knife_Offhand", "1H_Crossbow", "2H_Crossbow", "Knife", "Throwable"],
};
export function dress(st: Stage3D, o: Outfit, gear: string[] = [], parent?: THREE.Object3D): Actor {
  const tints: Tint[] = [];
  if (o.skin) tints.push({ box: cell(0, 0), color: SKIN_TINT[o.skin] });
  if (o.hair) tints.push({ box: cell(1, 0), color: o.hair, mix: 0.86 });
  const c = CLOTH[o.body];
  if (c && o.cloth) for (const box of c[0]) tints.push({ box, color: o.cloth, mix: 0.78 });
  if (c && o.cloth2) for (const box of c[1]) tints.push({ box, color: o.cloth2, mix: 0.78 });
  if (o.metal) tints.push({ box: [2 / 8, 0, 1, 1 / 4], color: o.metal, mix: 0.72 });
  const hide = [...(o.hide ?? []), ...(GEAR[o.body] ?? []).filter((g) => !gear.includes(g))];
  const a = st.actor(o.body, { tints, hide, key: tints.length ? `${o.skin}${o.hair}${o.cloth}${o.cloth2}${o.metal}` : "", parent });
  if (o.scale) a.scale(o.scale);
  return a;
}

const DARK = "#241812";
export const CAST = {
  meera: { body: "mage", skin: "wheat", hair: DARK, cloth: "#3a4ea8", cloth2: "#d8dcf5", hide: ["Mage_Hat"] },
  raju: { body: "rogue", skin: "tan", hair: DARK, cloth: "#c9a24a", cloth2: "#5a4630" },
  veer: { body: "knight", skin: "tan", hair: DARK, cloth: "#d9862b", hide: ["Knight_Helmet"] },
  archer: { body: "rogue-hooded", skin: "wheat", hair: DARK, cloth: "#c96a2b" },
  pappu: { body: "barbarian", skin: "tan", hair: DARK, cloth: "#e8dcc4", cloth2: "#c0392b", hide: ["Barbarian_Hat", "Barbarian_Cape"] },
  kamla: { body: "mage", skin: "wheat", hair: DARK, cloth: "#c2417c", cloth2: "#f2b134", hide: ["Mage_Hat"] },
  guddu: { body: "rogue", skin: "wheat", hair: DARK, cloth: "#2f7fd1", cloth2: "#f2c14e", hide: ["Rogue_Cape"], scale: 0.85 },
  chotu: { body: "rogue", skin: "tan", hair: DARK, cloth: "#2a86c8", cloth2: "#f2e3c0", hide: ["Rogue_Cape"], scale: 0.92 },
  kiran: { body: "rogue", skin: "wheat", hair: DARK, cloth: "#8a3ab9", cloth2: "#ffb347" },
  ira: { body: "mage", skin: "wheat", hair: DARK, cloth: "#5b3fb8", cloth2: "#ffcf5c" },
  bholu: { body: "barbarian", skin: "tan", hair: DARK, cloth: "#c0392b", hide: ["Barbarian_Hat", "Barbarian_Cape"] },
  durga: { body: "knight", skin: "wheat", hair: DARK, cloth: "#6b5030", cloth2: "#b08a55", hide: ["Knight_Helmet"] },
} satisfies Record<string, Outfit>;

const FOLK_CLOTH = ["#b5432f", "#2f6db0", "#3f8a55", "#c98b2b", "#7a4aa5", "#2a8a8a", "#a83f6b", "#8a6a3f"];
/** A random passer-by, the same one for the same seed. */
export function folk(seed: number): Outfit {
  const r = (n: number) => Math.abs(Math.sin(seed * 12.9 + n * 78.2) * 43758.5) % 1;
  const body = (["rogue", "mage", "barbarian", "knight"] as const)[Math.floor(r(1) * 4)]!;
  return {
    body,
    skin: (["fair", "wheat", "tan", "deep"] as const)[Math.floor(r(2) * 4)],
    hair: [DARK, "#1a1412", "#4a3222", "#8f8a86"][Math.floor(r(3) * 4)],
    cloth: FOLK_CLOTH[Math.floor(r(4) * 8)],
    cloth2: FOLK_CLOTH[Math.floor(r(5) * 8)],
    hide: ["Mage_Hat", "Barbarian_Hat", "Knight_Helmet", "Barbarian_Cape", "Rogue_Cape", "Knight_Cape", "Mage_Cape"],
  };
}
