import type { NextRequest } from "next/server";
import { route, readJson, ok, fail, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { hashPassword } from "@/lib/server/auth";
import { issueOtp } from "@/lib/server/otp";
import { audit } from "@/lib/server/audit";
import { signupSchema } from "@/lib/shared/validators";
import { User } from "@/models/User";

export const POST = route(async (req: NextRequest) => {
  await enforce(LIMITS.signup, clientIp(req));
  const body = await readJson(req, signupSchema);
  await connectDB();
  const Users = User();

  const existing = await Users.findOne({ email: body.email });
  if (existing) {
    if (existing.isDeleted) return fail(409, "This account was deleted. Contact support to restore it.");
    if (!existing.emailVerified) {
      // Unverified duplicate: let the person finish verification instead of blocking them.
      await issueOtp(existing, "verify");
      return ok({ message: "We sent a new verification code to your email.", needsVerification: true, email: body.email });
    }
    return fail(409, "An account with this email already exists. Try signing in.");
  }

  const user = await Users.create({
    name: body.name,
    email: body.email,
    password: await hashPassword(body.password),
    emailVerified: false,
    badges: [{ name: "Newbie", earnedAt: new Date(), description: "Joined the platform" }],
    weeklyGoal: { target: 10, done: 0, weekStart: new Date() },
  });
  const sent = await issueOtp(user, "verify");
  await audit(req, "user.signup", { id: user._id, kind: "user" });
  return ok(
    { message: "Account created. Enter the code we emailed you.", needsVerification: true, email: body.email, emailSent: sent },
    { status: 201 },
  );
});
