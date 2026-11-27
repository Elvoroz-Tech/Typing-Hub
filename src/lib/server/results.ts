import "server-only";
import { isTypingLang, type TypingLang } from "@/lib/shared/languages";
import { Types } from "mongoose";
import { User, type UserDoc } from "@/models/User";
import { TestResult } from "@/models/TestResult";
import { LeaderboardEntry } from "@/models/LeaderboardEntry";
import { examById } from "@/data/exams";
import { ACHIEVEMENTS, levelFromXp, nextStreak, xpForResult, dayKey } from "@/lib/shared/progress";
import type { TestResultInput } from "@/lib/shared/validators";

/** Persist one result and update the user's aggregates, streak, XP and achievements. */
export async function recordResult(userId: Types.ObjectId, r: TestResultInput) {
  const Users = User();
  const user = await Users.findById(userId);
  if (!user) return null;

  const exam = r.examId ? examById(r.examId) : undefined;
  const examId = exam ? exam.id : null;
  const doc = await TestResult().create({ ...r, examId, user: userId });

  const xp = xpForResult({ ...r, kind: r.kind, passed: r.passed ?? null });
  user.xp = (user.xp || 0) + xp;
  user.level = levelFromXp(user.xp).level;
  user.points = (user.points || 0) + Math.round(xp / 2);
  user.totalTests = (user.totalTests || 0) + 1;
  user.totalTime = (user.totalTime || 0) + Math.round(r.durationSec);
  user.totalCharacters = (user.totalCharacters || 0) + r.totalChars;
  user.totalErrors = (user.totalErrors || 0) + r.errorChars;
  user.totalWords = (user.totalWords || 0) + Math.round(r.correctChars / 5);
  if (r.durationSec >= 15) {
    user.bestWPM = Math.max(user.bestWPM || 0, Math.round(r.wpm));
    if (r.durationSec >= 30) user.bestAccuracy = Math.max(user.bestAccuracy || 0, Math.round(r.accuracy));
  }
  user.streak = nextStreak(user.streak || { current: 0, longest: 0 });

  // weekly goal (weeks start Monday, India time)
  const now = new Date();
  const ws = user.weeklyGoal?.weekStart ? new Date(user.weeklyGoal.weekStart) : null;
  const daysSince = ws ? (now.getTime() - ws.getTime()) / 86400000 : 99;
  if (!ws || daysSince >= 7) {
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    user.weeklyGoal = { target: user.weeklyGoal?.target || 10, done: 1, weekStart: monday };
  } else {
    user.weeklyGoal.done = (user.weeklyGoal.done || 0) + 1;
  }

  // problem keys (decayed running tally, capped to 60 keys)
  if (r.problemKeys) {
    const map = user.problemKeys || new Map<string, number>();
    for (const [k, v] of map) map.set(k, Math.floor(v * 0.9));
    for (const [k, v] of Object.entries(r.problemKeys)) map.set(k, (map.get(k) || 0) + v);
    const top = [...map.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 60);
    user.problemKeys = new Map(top);
  }

  if (r.kind === "daily") {
    const today = dayKey();
    if (user.dailyChallenge?.lastDate !== today) {
      const y = dayKey(new Date(Date.now() - 86400000));
      user.dailyChallenge = {
        lastDate: today,
        streak: user.dailyChallenge?.lastDate === y ? (user.dailyChallenge.streak || 0) + 1 : 1,
        totalCompleted: (user.dailyChallenge?.totalCompleted || 0) + 1,
      };
    }
  }

  const examsPassed = await TestResult().countDocuments({ user: userId, kind: "exam", passed: true });
  const have = new Set((user.achievements || []).map((a) => a.id));
  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.id)) continue;
    if (
      a.test({
        totalTests: user.totalTests,
        bestWPM: user.bestWPM,
        bestAccuracy: user.bestAccuracy,
        streak: user.streak.current,
        level: user.level,
        examsPassed,
        totalTimeSec: r.durationSec,
        lastWpm: r.wpm,
        lastAccuracy: r.accuracy,
        lastKind: r.kind,
      })
    ) {
      user.achievements.push({ id: a.id, unlockedAt: new Date() });
      unlocked.push(a.id);
    }
  }
  await user.save();

  if (exam && exam.id !== "custom" && r.durationSec >= 60 && isTypingLang(r.language)) {
    await upsertLeaderboard(user, exam.id, exam.shortName, r);
  }
  return { resultId: String(doc._id), xpGained: xp, unlocked, user };
}

async function upsertLeaderboard(user: UserDoc, examId: string, examName: string, r: TestResultInput) {
  const LB = LeaderboardEntry();
  const language = r.language as TypingLang;
  const score = r.netWpm ?? r.wpm;
  const existing = await LB.findOne({ user: user._id, examId, language });
  if (existing && (existing.netWPM ?? existing.wpm) >= score) return;
  const displayName = user.name.split(" ").slice(0, 2).join(" ").slice(0, 40);
  await LB.updateOne(
    { user: user._id, examId, language },
    {
      $set: {
        displayName,
        examName,
        wpm: Math.round(r.wpm),
        accuracy: Math.round(r.accuracy),
        netWPM: r.netWpm != null ? Math.round(r.netWpm) : null,
        passed: !!r.passed,
        achievedAt: new Date(),
      },
    },
    { upsert: true },
  );
}
