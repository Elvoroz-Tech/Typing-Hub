import { route, ok, fail } from "@/lib/server/http";
import { getCurrentAdmin } from "@/lib/server/auth";

export const GET = route(async () => {
  const a = await getCurrentAdmin();
  if (!a) return fail(401, "Not signed in", { code: "ADMIN_AUTH_REQUIRED" });
  return ok({ admin: { id: String(a._id), name: a.name, email: a.email, role: a.role, mfa: !!a.mfa?.enabled } });
});
