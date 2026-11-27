/** 10-key (numeric keypad) test: entry generator + scoring. */
import { inr } from "@/lib/shared/content/generator";

export type TenKeyMode = "digits" | "decimals" | "operators" | "amounts" | "indian";

export function tenKeyEntries(mode: TenKeyMode, n: number, rand: () => number = Math.random): string[] {
  const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    switch (mode) {
      case "digits":
        out.push(String(int(10, 99999)));
        break;
      case "decimals":
        out.push(`${int(0, 9999)}.${String(int(0, 99)).padStart(2, "0")}`);
        break;
      case "operators": {
        const ops = ["+", "-", "*", "/"];
        out.push(`${int(1, 999)}${ops[int(0, 3)]}${int(1, 999)}`);
        break;
      }
      case "amounts":
        out.push(`${int(10, 99999)}.${rand() < 0.5 ? "00" : String(int(1, 99)).padStart(2, "0")}`);
        break;
      case "indian":
        out.push(inr(int(1000, 99999999)));
        break;
    }
  }
  return out;
}

export interface TenKeyStats {
  entries: number;
  correctEntries: number;
  keystrokes: number;
  correctKeystrokes: number;
  numpadKeys: number;
  rowKeys: number;
  seconds: number;
}

export function tenKeyScore(s: TenKeyStats) {
  const hours = Math.max(s.seconds, 1) / 3600;
  return {
    kph: Math.round(s.keystrokes / hours),
    netKph: Math.round(s.correctKeystrokes / hours),
    errorRate: s.entries ? Math.round(((s.entries - s.correctEntries) / s.entries) * 1000) / 10 : 0,
    usedNumpad: s.numpadKeys >= s.rowKeys,
  };
}
