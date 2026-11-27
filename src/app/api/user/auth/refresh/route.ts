import type { NextRequest } from "next/server";
import { route, ok, fail, clientIp } from "@/lib/server/http";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { rotateSession } from "@/lib/server/auth";

export const POST = route(async (req: NextRequest) => {
  await enforce(LIMITS.refresh, clientIp(req));
  const r = await rotateSession("user");
  if (!r) return fail(401, "Session expired. Please sign in again.", { code: "AUTH_REQUIRED" });
  return ok({ refreshed: true });
});
