import "server-only";
import type { HydratedDocument } from "mongoose";
import type { UserDoc } from "@/models/User";
import { generateOtp, safeEqual, sha256 } from "./crypto";
import { sendEmail, templates } from "./email";
import { HttpError } from "./http";

/**
 * One-time codes are stored as SHA-256 hashes (never plaintext), expire after
 * 10 minutes, and allow at most 5 wrong guesses before a new code is needed.
 * Purpose-bound: the reset code can't verify an email and vice versa.
 */
const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type Purpose = "verify" | "reset";

const bind = (purpose: Purpose, userId: string, code: string) => sha256(`${purpose}:${userId}:${code}`);

export async function issueOtp(user: HydratedDocument<UserDoc>, purpose: Purpose): Promise<boolean> {
  const code = generateOtp();
  const hash = bind(purpose, String(user._id), code);
  if (purpose === "verify") {
    user.emailOtpHash = hash;
    user.emailOtpExpires = new Date(Date.now() + TTL_MS);
  } else {
    user.passwordResetHash = hash;
    user.passwordResetExpires = new Date(Date.now() + TTL_MS);
  }
  user.otpAttempts = 0;
  await user.save();
  const tpl = purpose === "verify" ? templates.verifyEmail(user.name, code) : templates.resetPassword(user.name, code);
  return sendEmail(user.email, tpl);
}

export async function consumeOtp(user: HydratedDocument<UserDoc>, purpose: Purpose, code: string): Promise<void> {
  const stored = purpose === "verify" ? user.emailOtpHash : user.passwordResetHash;
  const expires = purpose === "verify" ? user.emailOtpExpires : user.passwordResetExpires;
  if (!stored || !expires || expires.getTime() < Date.now()) {
    throw new HttpError(400, "This code has expired. Request a new one.", { code: "OTP_EXPIRED" });
  }
  if ((user.otpAttempts || 0) >= MAX_ATTEMPTS) {
    throw new HttpError(429, "Too many wrong attempts. Request a new code.", { code: "OTP_LOCKED" });
  }
  if (!safeEqual(stored, bind(purpose, String(user._id), code))) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    await user.save();
    throw new HttpError(400, "That code is incorrect.", { code: "OTP_INVALID", attemptsLeft: MAX_ATTEMPTS - user.otpAttempts });
  }
  if (purpose === "verify") {
    user.emailOtpHash = null;
    user.emailOtpExpires = null;
  } else {
    user.passwordResetHash = null;
    user.passwordResetExpires = null;
  }
  user.otpAttempts = 0;
}
