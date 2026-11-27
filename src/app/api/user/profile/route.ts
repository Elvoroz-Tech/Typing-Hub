import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { profileUpdateSchema } from "@/lib/shared/validators";
import { User, publicUser } from "@/models/User";

export const GET = route(async () => {
  const u = await requireUser();
  return ok({ user: publicUser(u) });
});

export const PATCH = route(async (req: NextRequest) => {
  const me = await requireUser();
  const body = await readJson(req, profileUpdateSchema);
  await connectDB();
  const updated = await User().findByIdAndUpdate(me._id, { $set: body }, { new: true, runValidators: true }).lean();
  return ok({ message: "Profile updated.", user: publicUser(updated!) });
});
