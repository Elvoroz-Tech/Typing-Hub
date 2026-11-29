import { cookies } from "next/headers";
import { route, ok, fail } from "@/lib/server/http";
import { getCurrentUser, cookieNames } from "@/lib/server/auth";
import { publicUser } from "@/models/User";

/**
 * Who is signed in.
 * - Guests (no session cookies at all) get 200 { user: null } — not a 401 — so the
 *   browser console stays clean and the client doesn't try a pointless token refresh.
 * - A session that exists but has expired still gets 401 AUTH_REQUIRED, which makes
 *   the client try one silent refresh.
 */
export const GET = route(async () => {
  const u = await getCurrentUser();
  if (u) return ok({ user: publicUser(u) });
  const jar = await cookies();
  const names = cookieNames("user");
  const hasSession = [names.access, names.refresh, "th_usr_at", "th_usr_rt"].some((n) => jar.has(n));
  if (!hasSession) return ok({ user: null });
  return fail(401, "Not signed in", { code: "AUTH_REQUIRED" });
});
