import type { NextRequest } from "next/server";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { consumeOtp } from "@/lib/server/otp";
import { startSession } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { verifyEmailSchema } from "@/lib/shared/validators";
import { User, publicUser } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  const { email, otp } = await readJson(req, verifyEmailSchema);
  await enforce(LIMITS.otpVerify, clientIp(req));
  await connectDB();
  const user = await User().findOne({ email, isDeleted: false }).select("+emailOtpHash");
  if (!user) return fail(400, "That code is incorrect.", { code: "OTP_INVALID" });
  if (user.emailVerified) return fail(400, "This email is already verified. Please sign in.");
  await consumeOtp(user, "verify", otp);
  user.emailVerified = true;
  user.lastLogin = new Date();
  await user.save();
  await startSession("user", user._id, req);
  await audit(req, "user.email_verified", { id: user._id, kind: "user" });
  return ok({ message: "Email verified. Welcome aboard!", user: publicUser(user.toObject()) });
});
