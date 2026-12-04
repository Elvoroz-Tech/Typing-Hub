import { route, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { newTotpSecret, otpauthUrl, encryptSecret } from "@/lib/server/totp";
import { Admin } from "@/models/Admin";
import { siteConfig } from "@/config/site";
import QRCode from "qrcode";

/** Generates a pending secret; it only becomes active after /enable verifies a code. Allowed before 2FA is on. */
export const POST = route(async () => {
  const a = await requireAdmin({ allowWithoutMfa: true });
  // Moving 2FA to a new phone = turn it off (password + current code) and set it up again. Without this check a stolen
  // session could silently replace the authenticator.
  if (a.mfa?.enabled) return fail(409, "Two-factor authentication is already on. To move it to a new phone, turn it off first.");
  const secret = newTotpSecret();
  await connectDB();
  await Admin().updateOne({ _id: a._id }, { $set: { "mfa.methods.totp.pendingSecret": encryptSecret(secret) } });
  const otpauth = otpauthUrl(secret, a.email, `${siteConfig.name} Admin`);
  // QR code of the otpauth link, made here so the secret never goes to a third-party QR service. Black on white with
  // a quiet zone, so phone cameras read it in dark mode too. A data: image is allowed by the CSP (img-src data:).
  const qr = await QRCode.toDataURL(otpauth, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
    color: { dark: "#000000", light: "#ffffff" },
  });
  return ok({ secret, otpauth, qr });
});
