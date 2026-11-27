import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { aiConfig, aiEnabled, budgetUsedToday, cacheStats } from "@/lib/server/ai";
import { breakerSnapshot, resetBreakers } from "@/lib/server/ai/breaker";

/** AI status card for the admin panel. Never exposes keys. */
export const GET = route(async () => {
  await requireAdmin();
  const [used, cache] = await Promise.all([budgetUsedToday(), cacheStats()]);
  return ok({
    enabled: aiEnabled(),
    mode: aiConfig.mode,
    providers: aiConfig.providers.map((p) => ({ id: p.id, model: p.model })),
    breakers: breakerSnapshot().filter((b) => aiConfig.providers.some((p) => p.id === b.id)),
    budget: { used, limit: aiConfig.dailyBudget },
    cache,
    limits: aiConfig.limits,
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
