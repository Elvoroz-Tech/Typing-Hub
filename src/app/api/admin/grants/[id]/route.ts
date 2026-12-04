import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { route, ok, fail, readJson } from "@/lib/server/http";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode } from "@/lib/server/adminSecurity";
import { revokeGrant } from "@/lib/server/perks";

/** Take back a grant (the member loses that access now). Fresh code / 5-minute window. */
export const DELETE = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const b = await readJson(req, z.object({ code: z.string().trim().optional() })).catch(() => ({ code: undefined }));
  await requireFreshCode(req, me, b.code, "grant_revoke");
  const g = await revokeGrant(id, me._id);
  await audit(req, "admin.grant_revoked", { id: me._id, kind: "admin" }, { grant: id, user: String(g.user), kind: g.kind, addon: g.addonKey });
  return ok({ message: "Revoked." });
});
