import "server-only";
import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { HttpError } from "./http";
import { enforce } from "./rateLimit";
import { audit } from "./audit";
import { decryptSecret, matchTotpStep } from "./totp";
import { sendEmail, templates } from "./email";
import { Admin } from "@/models/Admin";
import { Session } from "@/models/Session";

/**
 * Admin hardening helpers (v2.7.0, docs/16-admin-panel.md "Security").
 *
 * consumeTotp: checks a 6-digit code against the admin's ACTIVE secret and records its time step, so every code works
 * only once (sign-in, sensitive actions). requireFreshCode: the "step-up" check for sensitive actions — changing
 * prices, inviting or removing admins, revoking invitations, turning 2FA off.
 */
export async function consumeTotp(adminId: Types.ObjectId | string, code: string): Promise<boolean> {
  await connectDB();
  const a = await Admin().findById(adminId).select("+mfa.methods.totp.secret +mfa.methods.totp.lastStep").lean();
  const enc = a?.mfa?.methods?.totp?.secret;
  const secret = enc ? decryptSecret(enc) : null;
  if (!a || !a.mfa?.enabled || !secret) return false;
  const step = matchTotpStep(secret, code);
  if (step === null) return false;
  // Atomic: only accept a step newer than the last accepted one (two parallel requests can't both use the same code).
  const r = await Admin().updateOne(
    { _id: a._id, $or: [{ "mfa.methods.totp.lastStep": null }, { "mfa.methods.totp.lastStep": op({ $lt: step }) }] },
    { $set: { "mfa.methods.totp.lastStep": step } },
  );
  return r.modifiedCount === 1;
}

/**
 * Sensitive admin action: needs a correct, unused authenticator code — or a code given in THIS session during the last
 * 5 minutes ("confirmed" window, v2.8.0), so several grants or refunds in a row don't each wait for a new code.
 * Turning 2FA off never uses the window (password + code every time).
 */
export const STEP_UP_WINDOW_MS = 5 * 60 * 1000;

export async function requireFreshCode(
  req: NextRequest,
  admin: { _id: Types.ObjectId | string; sessionId?: string },
  code: string | undefined,
  action: string,
) {
  await connectDB();
  if (admin.sessionId && Types.ObjectId.isValid(admin.sessionId)) {
    const s = await Session().findById(admin.sessionId).select("stepUpUntil revokedAt").lean();
    if (s && !s.revokedAt && s.stepUpUntil && s.stepUpUntil > new Date()) return;
  }
  await enforce({ name: "admin-stepup", limit: 10, windowSec: 15 * 60 }, String(admin._id));
  if (!code || !/^\d{6}$/.test(code)) {
    throw new HttpError(401, "Enter the current 6-digit code from your authenticator app.", { code: "STEP_UP_REQUIRED" });
  }
  if (!(await consumeTotp(admin._id, code))) {
    await audit(req, "admin.stepup_failed", { id: admin._id, kind: "admin" }, { action });
    throw new HttpError(401, "That code is wrong or was already used. Wait for the next code and try again.", { code: "STEP_UP_INVALID" });
  }
  if (admin.sessionId && Types.ObjectId.isValid(admin.sessionId)) {
    await Session().updateOne({ _id: new Types.ObjectId(admin.sessionId) }, { $set: { stepUpUntil: new Date(Date.now() + STEP_UP_WINDOW_MS) } });
  }
}

/** Email every active admin (best effort; never throws). */
export async function notifyAdmins(title: string, lines: string[]) {
  try {
    await connectDB();
    const admins = await Admin().find({ isActive: true }).select("email").lean();
    const msg = templates.adminNotice(title, [...lines, `Time: ${new Date().toISOString().replace("T", " ").slice(0, 16)} UTC`]);
    await Promise.all(admins.map((a) => sendEmail(a.email, msg).catch(() => false)));
  } catch (e) {
    console.error("[admin] notify failed", e);
  }
}

export const adminLabel = (a: { name?: string; email?: string }) => `${a.name || "Admin"} <${a.email || "?"}>`;
