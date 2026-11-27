import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { getCurrentUser } from "@/lib/server/auth";
import { runAI, aiEnabled, type RunAIOptions } from "@/lib/server/ai";
import { DEFS, inputSchemas } from "@/lib/server/ai/features";

type F = keyof typeof DEFS;

/**
 * POST /api/ai/<feature> — always answers 200 with a usable result.
 * Without a key this returns the fallback instantly (no provider call);
 * the browser normally doesn't even call it then (NEXT_PUBLIC_AI_AVAILABLE=0).
 */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ feature: string }> }) => {
  const { feature } = await ctx.params;
  if (!(feature in DEFS)) return fail(404, "Unknown AI feature.");
  const f = feature as F;
  const input = await readJson(req, inputSchemas[f] as ZodType<unknown>);
  const def = DEFS[f] as unknown as Omit<RunAIOptions<unknown, unknown>, "input" | "actor" | "feature">;
  if (!aiEnabled()) return ok({ data: await def.fallback(input), source: "fallback", reason: "no-key" });
  const me = await getCurrentUser().catch(() => null);
  const actor = me ? `u:${me._id}` : `ip:${clientIp(req)}`;
  const r = await runAI<unknown, unknown>({ ...def, feature: f, input, actor });
  return ok({ data: r.data, source: r.source, reason: r.reason });
});
