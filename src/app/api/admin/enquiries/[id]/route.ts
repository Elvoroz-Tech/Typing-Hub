import type { NextRequest } from "next/server";
import { z } from "zod";
import { Types } from "mongoose";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { Enquiry } from "@/models/Enquiry";

export const PATCH = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin(["Super Admin", "Admin", "Support"]);
  const { id } = await ctx.params;
  if (!Types.ObjectId.isValid(id)) return fail(400, "Invalid id");
  const { status } = await readJson(req, z.object({ status: z.enum(["new", "read", "replied", "spam"]) }));
  await connectDB();
  await Enquiry().updateOne({ _id: id }, { $set: { status } });
  return ok({ message: "Updated." });
});
