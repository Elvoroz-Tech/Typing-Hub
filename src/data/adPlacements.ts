import type { PlacementConfig } from "@/lib/shared/ads/schema";

/**
 * Every place on the site where an ad can appear (v2.10.0).
 *
 * To add a placement: add an entry here, then render it — inline: `<AdSlot id="your.id" />`; before an action:
 * `const { gate, modal } = useInterstitial("your.id")` and `gate(() => start())`. It then shows up automatically in
 * Admin → Advertising → Placements, in the ad editor's placement picker, and in the admin navbar / System map.
 * tests/ads.test.ts fails if code uses an id that is not listed here.
 *
 * `defaults` are used until an admin saves the placement. Site-wide placements (`global: true`) are rendered on
 * every public page by GlobalAdSlots; admins narrow them down with page patterns.
 *
 * v2.11.0: "home.top" (an ad between the intro and the typing test) was removed — it pushed the test down. The home
 * page now uses the side rails (site.rail-left / site.rail-right, wide screens only), below the test, under the
 * results, and between later sections.
 */
export type PlacementType = "inline" | "interstitial" | "banner" | "sticky" | "floating" | "rail";

export interface PlacementDef {
  id: string;
  label: string;
  /** Page group shown in the admin (e.g. "Exams"). */
  page: string;
  /** Where it appears (page patterns, for the admin map). */
  paths: string[];
  /** Plain description of the exact position on the page. */
  position: string;
  type: PlacementType;
  /** Which slots get an ad first when a page has more slots than ads / the per-page limit (lower = first). v2.11.0 */
  rank?: number;
  global?: boolean;
  defaults: Partial<PlacementConfig> & { enabled: boolean };
}

export const AD_PLACEMENTS: PlacementDef[] = [
  // ── Every page ─────────────────────────────────────────────────────────────────────────────
  { id: "site.top-banner", label: "Top banner", page: "Every page", paths: ["/**"], position: "Full-width banner directly under the site header, above the page content.", type: "banner", global: true, defaults: { enabled: false, rotation: "weighted", closable: true, maxWidth: 1200 } },
  { id: "site.before-footer", label: "Above the footer", page: "Every page", paths: ["/**"], position: "Wide card at the end of the page content, just above the footer.", type: "inline", global: true, defaults: { enabled: false, rotation: "weighted", maxWidth: 1100 } },
  { id: "site.bottom-sticky", label: "Sticky bottom bar", page: "Every page", paths: ["/**"], position: "Slim bar fixed to the bottom of the screen (above the phone tab bar); visitors can close it.", type: "sticky", global: true, defaults: { enabled: false, rotation: "weighted", closable: true, delaySeconds: 5 } },
  { id: "site.floating", label: "Floating corner card", page: "Every page", paths: ["/**"], position: "Small card floating in the bottom-left corner; visitors can close it.", type: "floating", global: true, defaults: { enabled: false, rotation: "weighted", closable: true, delaySeconds: 10 } },
  { id: "site.rail-left", label: "Left side rail", page: "Every page", paths: ["/**"], position: "Tall card in the empty space LEFT of the page on wide screens (about 1540 px and wider); never covers the page. Home page only until you add more pages.", type: "rail", rank: 1, global: true, defaults: { enabled: true, rotation: "weighted", pagesInclude: ["/"], delaySeconds: 2 } },
  { id: "site.rail-right", label: "Right side rail", page: "Every page", paths: ["/**"], position: "Tall card in the empty space RIGHT of the page on wide screens (about 1540 px and wider); never covers the page. Home page only until you add more pages.", type: "rail", rank: 1, global: true, defaults: { enabled: true, rotation: "weighted", pagesInclude: ["/"], delaySeconds: 2 } },
  { id: "site.page-entry", label: "Page-open interstitial", page: "Every page", paths: ["/**"], position: "Full-screen ad shown when a page opens (use page patterns to choose which pages).", type: "interstitial", global: true, defaults: { enabled: false, seconds: 5, skippable: true, skipAfter: 3, capMinutes: 60 } },

  // ── Home / typing test ─────────────────────────────────────────────────────────────────────
  { id: "home.results", label: "Typing test — under the results", page: "Home (typing test)", paths: ["/"], position: "Below the result panel after a typing test on the home page.", type: "inline", rank: 2, defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "home.after-test", label: "Home — below the typing test", page: "Home (typing test)", paths: ["/"], position: "Right after the typing test, before “Choose your exam”.", type: "inline", rank: 2, defaults: { enabled: true, rotation: "weighted", maxWidth: 1100 } },
  { id: "home.mid", label: "Home — middle of the page", page: "Home (typing test)", paths: ["/"], position: "Between “Free tools for exam day” and “What makes this practice different”.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 1100 } },
  { id: "home.bottom", label: "Home — before the questions", page: "Home (typing test)", paths: ["/"], position: "Above “Common questions” near the end of the home page.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 1100 } },

  // ── Exams ─────────────────────────────────────────────────────────────────────────────────
  { id: "exams.top", label: "Exam list — top", page: "Exams", paths: ["/exams"], position: "Under the “Exam typing tests” heading, above the upcoming dates.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 1100 } },
  { id: "exams.catalog", label: "Exam list — between groups", page: "Exams", paths: ["/exams"], position: "Inside the exam catalogue, after the second exam group.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "exam.start", label: "Before an exam test starts", page: "Exams", paths: ["/exams/*"], position: "Full-screen ad after the visitor presses Start on an exam test.", type: "interstitial", defaults: { enabled: true, seconds: 15, skippable: false, skipAfter: 0, capMinutes: 30 } },
  { id: "exam.page", label: "Exam page — end of the page", page: "Exams", paths: ["/exams/*"], position: "At the bottom of every exam page, after the exam details.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 1100 } },
  { id: "exam.results", label: "Exam test — under the results", page: "Exams", paths: ["/exams/*"], position: "Below the score report after an exam test.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },

  // ── Games ─────────────────────────────────────────────────────────────────────────────────
  { id: "games.hub", label: "Games page — under the list", page: "Games", paths: ["/games"], position: "Below the grid of games on the games page.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "game.page", label: "Game page — under the game", page: "Games", paths: ["/games/*"], position: "Below the game on every game page (hidden while playing).", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "game.start", label: "Before a game starts", page: "Games", paths: ["/games/*"], position: "Full-screen ad after the visitor presses Play.", type: "interstitial", defaults: { enabled: true, seconds: 5, skippable: false, skipAfter: 0, capMinutes: 15 } },

  // ── Drills / daily ────────────────────────────────────────────────────────────────────────
  { id: "drills.top", label: "Drills page — above the drills", page: "Drills", paths: ["/drills"], position: "Under the page title, above the list of drills.", type: "inline", defaults: { enabled: false, rotation: "weighted", maxWidth: 960 } },
  { id: "drill.start", label: "Switching drills", page: "Drills", paths: ["/drills"], position: "Full-screen ad when the visitor starts a different drill.", type: "interstitial", defaults: { enabled: true, seconds: 10, skippable: true, skipAfter: 5, capMinutes: 20 } },
  { id: "daily.bottom", label: "Daily challenge — bottom", page: "Daily challenge", paths: ["/daily"], position: "At the bottom of the daily challenge page.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "daily.start", label: "Before the daily challenge", page: "Daily challenge", paths: ["/daily"], position: "Full-screen ad after pressing Start today's challenge.", type: "interstitial", defaults: { enabled: true, seconds: 5, skippable: false, skipAfter: 0, capMinutes: 60 } },

  // ── Tools / guides ────────────────────────────────────────────────────────────────────────
  { id: "tools.hub", label: "Tools page — under the tools", page: "Tools", paths: ["/tools"], position: "Below the grid of tools on the tools page.", type: "inline", defaults: { enabled: false, rotation: "weighted", maxWidth: 960 } },
  { id: "tools.page", label: "Each tool — under the tool", page: "Tools", paths: ["/tools/*", "/10-key-test", "/keyboard-check", "/hindi-keyboard", "/text-expander", "/study-plan"], position: "At the end of every tool page (speed calculator, KDPH converter, speed finder, 10-key, keyboard check, Hindi keyboard, text expander, study plan).", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "practice.page", label: "Steno page — bottom", page: "Practice", paths: ["/steno"], position: "At the end of the steno dictation page.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
  { id: "guides.list", label: "Guides page — under the list", page: "Guides", paths: ["/guides"], position: "Below the list of guides.", type: "inline", defaults: { enabled: false, rotation: "weighted", maxWidth: 760 } },
  { id: "guides.article", label: "Each guide — end of the article", page: "Guides", paths: ["/guides/*", "/methodology"], position: "At the end of every guide article.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 760 } },
  { id: "profession.page", label: "Profession pages — bottom", page: "Professions", paths: ["/for/*"], position: "At the end of every “typing for doctors / lawyers / …” page.", type: "inline", defaults: { enabled: true, rotation: "weighted", maxWidth: 960 } },
];

export const PLACEMENT_IDS = AD_PLACEMENTS.map((p) => p.id);
const TYPE_RANK: Record<PlacementType, number> = { rail: 1, banner: 3, inline: 4, sticky: 5, floating: 6, interstitial: 9 };
/** Fill order on a page (lower first): the placement's own rank, else by type. */
export const placementRank = (id: string) => {
  const p = AD_PLACEMENTS.find((x) => x.id === id);
  return p ? (p.rank ?? TYPE_RANK[p.type]) : 99;
};
export const placementById = (id: string) => AD_PLACEMENTS.find((p) => p.id === id);
export const PLACEMENT_TYPE_LABEL: Record<PlacementType, string> = {
  inline: "Inline card",
  interstitial: "Full-screen (timed)",
  banner: "Banner",
  sticky: "Sticky bar",
  floating: "Floating card",
  rail: "Side rail",
};
