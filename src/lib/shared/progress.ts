/**
 * XP / level / achievement rules. Shared so the browser can show the same
 * numbers for guests (stored in localStorage) that the server stores for
 * signed-in users.
 */

export const xpForLevel = (level: number) => Math.round(100 * Math.pow(level, 1.5));

export function levelFromXp(xp: number) {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level) && level < 200) {
    remaining -= xpForLevel(level);
    level++;
  }
  return { level, intoLevel: remaining, needed: xpForLevel(level) };
}

/** XP earned for one test: rewards speed × accuracy × time, with an accuracy floor. */
export function xpForResult(r: { wpm: number; accuracy: number; durationSec: number; kind?: string; passed?: boolean | null }) {
  if (r.accuracy < 50 || r.durationSec < 10) return 1;
  const base = (r.wpm * (r.accuracy / 100)) * Math.min(r.durationSec, 900) / 60;
  const kindBonus = r.kind === "exam" ? 1.5 : r.kind === "daily" ? 2 : r.kind === "game" ? 0.8 : 1;
  const passBonus = r.passed ? 25 : 0;
  return Math.max(1, Math.round(base * 0.6 * kindBonus + passBonus));
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  test: (s: AchievementStats) => boolean;
}

export interface AchievementStats {
  totalTests: number;
  bestWPM: number;
  bestAccuracy: number;
  streak: number;
  level: number;
  examsPassed: number;
  totalTimeSec: number;
  lastWpm: number;
  lastAccuracy: number;
  lastKind: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_test", title: "First Keystrokes", description: "Finish your first test", icon: "Sparkles", test: (s) => s.totalTests >= 1 },
  { id: "tests_10", title: "Getting Serious", description: "Finish 10 tests", icon: "ListChecks", test: (s) => s.totalTests >= 10 },
  { id: "tests_100", title: "Centurion", description: "Finish 100 tests", icon: "Medal", test: (s) => s.totalTests >= 100 },
  { id: "wpm_30", title: "Clerk Ready", description: "Reach 30 WPM", icon: "Gauge", test: (s) => s.bestWPM >= 30 },
  { id: "wpm_50", title: "Fast Fingers", description: "Reach 50 WPM", icon: "Zap", test: (s) => s.bestWPM >= 50 },
  { id: "wpm_80", title: "Speed Demon", description: "Reach 80 WPM", icon: "Flame", test: (s) => s.bestWPM >= 80 },
  { id: "wpm_100", title: "Triple Digits", description: "Reach 100 WPM", icon: "Rocket", test: (s) => s.bestWPM >= 100 },
  { id: "acc_98", title: "Surgeon", description: "Score 98% accuracy in a test of 60s or more", icon: "Crosshair", test: (s) => s.lastAccuracy >= 98 && s.totalTimeSec >= 60 },
  { id: "perfect", title: "Flawless", description: "100% accuracy at 30+ WPM", icon: "Gem", test: (s) => s.lastAccuracy >= 100 && s.lastWpm >= 30 },
  { id: "streak_3", title: "On a Roll", description: "Practice 3 days in a row", icon: "CalendarCheck", test: (s) => s.streak >= 3 },
  { id: "streak_7", title: "Week Warrior", description: "Practice 7 days in a row", icon: "CalendarHeart", test: (s) => s.streak >= 7 },
  { id: "streak_30", title: "Unstoppable", description: "Practice 30 days in a row", icon: "Crown", test: (s) => s.streak >= 30 },
  { id: "exam_pass", title: "Exam Cleared", description: "Pass any exam mock test", icon: "GraduationCap", test: (s) => s.examsPassed >= 1 },
  { id: "exam_pass_10", title: "Exam Veteran", description: "Pass 10 exam mock tests", icon: "Award", test: (s) => s.examsPassed >= 10 },
  { id: "level_10", title: "Level 10", description: "Reach level 10", icon: "Star", test: (s) => s.level >= 10 },
  { id: "gamer", title: "Arcade Regular", description: "Finish a typing game", icon: "Gamepad2", test: (s) => s.lastKind === "game" },
];

/** Local calendar day key in India time — streaks follow the user's day, not UTC. */
export function dayKey(d: Date = new Date(), tz = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function nextStreak(prev: { current: number; longest: number; lastDate?: Date | string | null }, now = new Date()) {
  const today = dayKey(now);
  const last = prev.lastDate ? dayKey(new Date(prev.lastDate)) : null;
  if (last === today) return { current: prev.current || 1, longest: Math.max(prev.longest || 0, prev.current || 1), lastDate: now };
  const yesterday = dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const current = last === yesterday ? (prev.current || 0) + 1 : 1;
  return { current, longest: Math.max(prev.longest || 0, current), lastDate: now };
}
