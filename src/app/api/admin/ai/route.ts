import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { aiConfig, aiEnabled, budgetUsedToday, cacheStats } from "@/lib/server/ai";
import { breakerSnapshot, resetBreakers } from "@/lib/server/ai/breaker";
import { guardConfig, guardStats } from "@/lib/server/ai/guard";

/** AI status card for the admin panel. Never exposes keys. */
export const GET = route(async () => {
  await requireAdmin();
  const [used, cache, abuse] = await Promise.all([budgetUsedToday(), cacheStats(), guardStats()]);
  return ok({
    enabled: aiEnabled(),
    mode: aiConfig.mode,
    providers: aiConfig.providers.map((p) => ({ id: p.id, model: p.model })),
    breakers: breakerSnapshot().filter((b) => aiConfig.providers.some((p) => p.id === b.id)),
    budget: { used, limit: aiConfig.dailyBudget },
    cache,
    limits: aiConfig.limits,
    // Abuse guard: today's blocked requests by reason, active bans, tokens used vs budget.
    guard: {
      blockedToday: abuse.today,
      bansActive: abuse.bansActive,
      tokens: { usedToday: abuse.tokensToday, dailyLimit: guardConfig.dailyTokens, monthlyLimit: guardConfig.monthlyTokens },
      perUser: { perMinute: guardConfig.userPerMinute, perDay: guardConfig.userDaily, minAccountAgeHours: guardConfig.minAccountAgeHours },
      perIpPerDay: guardConfig.ipDaily,
      globalPerMinute: guardConfig.globalPerMinute,
      strikeLimit: guardConfig.strikeLimit,
      banHours: guardConfig.banHours,
    },
    timeoutMs: aiConfig.timeoutMs,
  });
});

const body = z.object({ action: z.literal("reset-breakers") });

export const POST = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  await readJson(req, body);
  await resetBreakers();
  await audit(req, "ai.reset-breakers", { id: admin._id, kind: "admin" });
  return ok({ reset: true });
});
