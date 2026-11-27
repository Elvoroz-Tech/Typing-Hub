import { route, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { newTotpSecret, otpauthUrl, encryptSecret } from "@/lib/server/totp";
import { Admin } from "@/models/Admin";
import { siteConfig } from "@/config/site";

/** Generates a pending secret; it only becomes active after /enable verifies a code. */
export const POST = route(async () => {
  const a = await requireAdmin();
  const secret = newTotpSecret();
  await connectDB();
  await Admin().updateOne({ _id: a._id }, { $set: { "mfa.methods.totp.pendingSecret": encryptSecret(secret) } });
  return ok({ secret, otpauth: otpauthUrl(secret, a.email, `${siteConfig.name} Admin`) });
});
