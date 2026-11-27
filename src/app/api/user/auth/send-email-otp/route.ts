import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { issueOtp } from "@/lib/server/otp";
import { emailOnlySchema } from "@/lib/shared/validators";
import { User } from "@/models/User";

/** Resend a verification code. Always answers the same way (no account enumeration). */
export const POST = route(async (req: NextRequest) => {
  const { email } = await readJson(req, emailOnlySchema);
  await enforce(LIMITS.otpSend, clientIp(req));
  await enforce(LIMITS.otpSend, `email:${email}`);
  await connectDB();
  const user = await User().findOne({ email, isDeleted: false });
  if (user && !user.emailVerified) await issueOtp(user, "verify");
  return ok({ message: "If that email needs verification, a new code is on its way." });
});
