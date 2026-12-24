import { lsGet, lsSet } from "@/lib/client/storage";

/** Story progress, kept in this browser (works offline, no account needed). */
export type Flag = number | string | boolean;
export interface StorySave {
  /** Next chapter to play (index) and the scene inside it. */
  chapter: number;
  scene: number;
  /** Best stars per chapter. */
  stars: number[];
  /** Choices and items that change later chapters. */
  flags: Record<string, Flag>;
  done?: boolean;
}
const KEY = "th.story.v1";
const EMPTY: StorySave = { chapter: 0, scene: 0, stars: [], flags: {} };
export function loadStory(slug: string): StorySave {
  const all = lsGet<Record<string, StorySave>>(KEY, {});
  const s = all?.[slug];
  if (!s || typeof s.chapter !== "number") return { ...EMPTY, stars: [], flags: {} };
  return { chapter: s.chapter, scene: s.scene || 0, stars: Array.isArray(s.stars) ? s.stars : [], flags: s.flags && typeof s.flags === "object" ? s.flags : {}, done: !!s.done };
}
export function saveStory(slug: string, s: StorySave) {
  const all = lsGet<Record<string, StorySave>>(KEY, {});
  lsSet(KEY, { ...all, [slug]: s });
}
/** 1 star for finishing, 2 for ≥ 90 % accuracy, 3 for ≥ 95 % without falling. */
export const starsFor = (accuracy: number, defeats: number) => (accuracy >= 95 && defeats === 0 ? 3 : accuracy >= 90 ? 2 : 1);
