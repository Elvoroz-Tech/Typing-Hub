/**
 * Practice options + the bundles that group them.
 *
 * Simple users press ONE toggle ("Real Exam Mode") or ONE preset button
 * ("Easy Practice" / "Real Exam"); power users open "More options" and set
 * each sub-option separately. A bundle shows "Custom" when its sub-options
 * are mixed, so the big toggle never lies about what is switched on.
 */

import type { DictKey } from "@/i18n/dict";

export type HindiLayout = "inscript" | "remington" | "krutidev";

export interface PracticeOptions {
  // Real Exam bundle
  strictScreen: boolean;
  keyboardCheck: boolean;
  mockRound: boolean;
  blockShortcuts: boolean;
  lockSubmit: boolean;
  categoryVerdict: boolean;
  // Learning Help bundle
  highlight: boolean;
  autoScroll: boolean;
  handGuide: boolean;
  sound: boolean;
  // Other
  paperMode: boolean;
  /** "Typing + GK revision": exam passages are general-knowledge passages, with a quiz after. */
  gkMode: boolean;
  emulator: boolean;
  hindiLayout: HindiLayout;
}

export type BoolOption = { [K in keyof PracticeOptions]: PracticeOptions[K] extends boolean ? K : never }[keyof PracticeOptions];

export interface OptionDef {
  key: BoolOption;
  label: DictKey;
  hint: DictKey;
}

export interface BundleDef {
  id: "realExam" | "learning";
  title: DictKey;
  hint: DictKey;
  options: OptionDef[];
  /** Options that decide whether the bundle reads On / Off / Custom (others are extras). */
  core: BoolOption[];
  /** Value each option takes when the bundle is switched ON. */
  on: Partial<PracticeOptions>;
  /** …and when it is switched OFF. */
  off: Partial<PracticeOptions>;
}

export const REAL_EXAM_BUNDLE: BundleDef = {
  id: "realExam",
  title: "bundle.realExam",
  hint: "bundle.realExamHint",
  options: [
    { key: "strictScreen", label: "opt.strictScreen", hint: "opt.strictScreenHint" },
    { key: "keyboardCheck", label: "opt.keyboardCheck", hint: "opt.keyboardCheckHint" },
    { key: "mockRound", label: "opt.mockRound", hint: "opt.mockRoundHint" },
    { key: "blockShortcuts", label: "opt.blockShortcuts", hint: "opt.blockShortcutsHint" },
    { key: "lockSubmit", label: "opt.lockSubmit", hint: "opt.lockSubmitHint" },
    { key: "categoryVerdict", label: "opt.categoryVerdict", hint: "opt.categoryVerdictHint" },
  ],
  core: ["strictScreen", "keyboardCheck", "mockRound", "blockShortcuts", "lockSubmit"],
  on: { strictScreen: true, keyboardCheck: true, mockRound: true, blockShortcuts: true, lockSubmit: true, categoryVerdict: true, highlight: false, autoScroll: false, handGuide: false },
  off: { strictScreen: false, keyboardCheck: false, mockRound: false, blockShortcuts: false, lockSubmit: false },
};

export const LEARNING_BUNDLE: BundleDef = {
  id: "learning",
  title: "bundle.learning",
  hint: "bundle.learningHint",
  options: [
    { key: "highlight", label: "opt.highlight", hint: "opt.highlightHint" },
    { key: "autoScroll", label: "opt.autoScroll", hint: "opt.autoScrollHint" },
    { key: "handGuide", label: "opt.handGuide", hint: "opt.handGuideHint" },
    { key: "sound", label: "opt.sound", hint: "opt.soundHint" },
  ],
  core: ["highlight", "autoScroll", "handGuide"],
  on: { highlight: true, autoScroll: true, handGuide: true, strictScreen: false, mockRound: false, lockSubmit: false },
  off: { highlight: false, autoScroll: false, handGuide: false, sound: false },
};

export const BUNDLES = [REAL_EXAM_BUNDLE, LEARNING_BUNDLE];

export const DEFAULT_OPTIONS: PracticeOptions = {
  strictScreen: false,
  keyboardCheck: false,
  mockRound: false,
  blockShortcuts: false,
  lockSubmit: false,
  categoryVerdict: true,
  highlight: true,
  autoScroll: true,
  handGuide: true,
  sound: false,
  paperMode: false,
  gkMode: false,
  emulator: false,
  hindiLayout: "remington",
};

export type PresetId = "easy" | "real" | "custom";

export const PRESETS: Record<Exclude<PresetId, "custom">, Partial<PracticeOptions>> = {
  easy: { strictScreen: false, keyboardCheck: false, mockRound: false, blockShortcuts: false, lockSubmit: false, highlight: true, autoScroll: true, handGuide: true },
  real: { strictScreen: true, keyboardCheck: true, mockRound: true, blockShortcuts: true, lockSubmit: true, highlight: false, autoScroll: false, handGuide: false },
};

export function bundleState(o: PracticeOptions, b: BundleDef): "on" | "off" | "custom" {
  const keys = b.core;
  const onCount = keys.filter((k) => o[k] === (b.on[k] ?? true)).length;
  if (onCount === keys.length) return "on";
  const offCount = keys.filter((k) => o[k] === (b.off[k] ?? false)).length;
  if (offCount === keys.length) return "off";
  return "custom";
}

export function presetOf(o: PracticeOptions): PresetId {
  const matches = (p: Partial<PracticeOptions>) => (Object.keys(p) as (keyof PracticeOptions)[]).every((k) => o[k] === p[k]);
  if (matches(PRESETS.real)) return "real";
  if (matches(PRESETS.easy)) return "easy";
  return "custom";
}
