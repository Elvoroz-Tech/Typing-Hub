import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { enforce } from "@/lib/server/rateLimit";
import { safeEqual } from "@/lib/server/crypto";
import { hashPassword } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { emailSchema, nameSchema } from "@/lib/shared/validators";
import { Admin } from "@/models/Admin";

/**
 * Creates the FIRST Super Admin. Works only while no admin exists AND the
 * caller knows ADMIN_BOOTSTRAP_KEY. Remove the key from .env afterwards.
 */
const schema = z.object({
  key: z.string().min(24).max(200),
  name: nameSchema,
  email: emailSchema,
  password: z.string().min(12, "Admin passwords must be at least 12 characters").max(128),
});

export const POST = route(async (req: NextRequest) => {
  await enforce({ name: "admin-bootstrap", limit: 5, windowSec: 3600 }, clientIp(req));
  const body = await readJson(req, schema);
  const k = env().ADMIN_BOOTSTRAP_KEY;
  if (!k || !safeEqual(body.key, k)) return fail(403, "Invalid bootstrap key.");
  await connectDB();
  if ((await Admin().countDocuments()) > 0) return fail(409, "An admin already exists. Use an invitation instead.");
  const a = await Admin().create({ name: body.name, email: body.email, password: await hashPassword(body.password), role: "Super Admin" });
  await audit(req, "admin.bootstrap", { id: a._id, kind: "admin" });
  return ok({ message: "Super Admin created. Remove ADMIN_BOOTSTRAP_KEY from your environment and enable 2FA." }, { status: 201 });
});
