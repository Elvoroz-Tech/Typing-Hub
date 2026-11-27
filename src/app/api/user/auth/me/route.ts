import { route, ok, fail } from "@/lib/server/http";
import { getCurrentUser } from "@/lib/server/auth";
import { publicUser } from "@/models/User";

export const GET = route(async () => {
  const u = await getCurrentUser();
  if (!u) return fail(401, "Not signed in", { code: "AUTH_REQUIRED" });
  return ok({ user: publicUser(u) });
});
