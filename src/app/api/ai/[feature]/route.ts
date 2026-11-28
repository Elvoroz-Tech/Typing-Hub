import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { route, readJson, ok, fail, clientIp, HttpError } from "@/lib/server/http";
import { getCurrentUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { runAI, aiEnabled, type RunAIOptions } from "@/lib/server/ai";
import { guardConfig, strike } from "@/lib/server/ai/guard";
import { DEFS, inputSchemas } from "@/lib/server/ai/features";

type F = keyof typeof DEFS;
type Def = Omit<RunAIOptions<unknown, unknown>, "input" | "actor" | "feature">;

/**
 * POST /api/ai/<feature> — always answers 200 with a usable result.
 *
 * A PAID model call can only happen for a signed-in user with a verified
 * email whose account is older than AI_MIN_ACCOUNT_AGE_HOURS (default 24 h);
 * everyone else gets the deterministic non-AI result (same shape, instant).
 * The request body is a strict, structured schema per feature — there is no
 * field where free text can be sent to the model — and the prompt is built on
 * the server. Then lib/server/ai/guard.ts applies the limits, locks and bans.
 */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ feature: string }> }) => {
  const { feature } = await ctx.params;
  if (!(feature in DEFS)) return fail(404, "Unknown AI feature.");
  const f = feature as F;
  const ip = clientIp(req);
  // Cheap per-IP flood cap on the endpoint itself (before any parsing / DB user lookup).
  await enforce({ name: "ai-endpoint", limit: 30, windowSec: 60 }, ip);

  const me = await getCurrentUser().catch(() => null);
  let input: unknown;
  try {
    input = await readJson(req, inputSchemas[f] as ZodType<unknown>);
  } catch (e) {
    // Malformed / oversized / unexpected fields: never produced by our own UI → counts as abuse.
    if (me && e instanceof HttpError && e.status < 500) await strike({ key: `u:${me._id}`, ip }, 3, "bad-input");
    throw e;
  }
  const def = DEFS[f] as unknown as Def;
  const fallback = async (reason: string) => ok({ data: await def.fallback(input), source: "fallback", reason });

  if (!aiEnabled()) return fallback("no-key");
  if (!me) return fallback("sign-in-required");
  if (!me.emailVerified) return fallback("verify-email");
  const ageH = (Date.now() - new Date(me.createdAt).getTime()) / 3_600_000;
  if (ageH < guardConfig.minAccountAgeHours) return fallback("new-account");

  const r = await runAI<unknown, unknown>({ ...def, feature: f, input, actor: { key: `u:${me._id}`, ip } });
  return ok({ data: r.data, source: r.source, reason: r.reason });
});
