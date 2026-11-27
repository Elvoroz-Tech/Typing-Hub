import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { preferencesSchema } from "@/lib/shared/validators";
import { User, publicUser } from "@/models/User";

export const PATCH = route(async (req: NextRequest) => {
  const me = await requireUser();
  const prefs = await readJson(req, preferencesSchema);
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(prefs)) set[`preferences.${k}`] = v;
  await connectDB();
  const u = await User().findByIdAndUpdate(me._id, { $set: set }, { new: true, runValidators: true }).lean();
  return ok({ user: publicUser(u!) });
});
