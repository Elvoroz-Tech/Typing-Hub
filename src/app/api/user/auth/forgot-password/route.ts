import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { issueOtp } from "@/lib/server/otp";
import { emailOnlySchema } from "@/lib/shared/validators";
import { User } from "@/models/User";

/** Always returns the same response so attackers can't discover which emails exist. */
export const POST = route(async (req: NextRequest) => {
  const { email } = await readJson(req, emailOnlySchema);
  await enforce(LIMITS.passwordReset, clientIp(req));
  await enforce(LIMITS.passwordReset, `email:${email}`);
  await connectDB();
  const user = await User().findOne({ email, isDeleted: false });
  if (user && user.isActive && !user.isBlocked) await issueOtp(user, "reset");
  return ok({ message: "If an account exists for that email, a reset code is on its way." });
});
