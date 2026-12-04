import "server-only";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { env, isProd } from "./env";
import { connectDB, op } from "./db";
import { HttpError, clientIp } from "./http";
import { randomToken, sha256 } from "./crypto";
import { Session } from "@/models/Session";
import { User, type UserDoc } from "@/models/User";
import { Admin, type AdminDoc } from "@/models/Admin";

/**
 * Auth model
 * ──────────
 * • Access token: short-lived (15 min default) HS256 JWT in an httpOnly,
 *   Secure, SameSite=Lax cookie. Verified statelessly on every request.
 * • Refresh token: random 256-bit opaque string in a second httpOnly cookie.
 *   Only its SHA-256 hash is stored (Session collection). Rotated on every
 *   use; presenting an already-rotated token revokes the whole session
 *   family (token theft detection).
 * • Users and admins use different secrets, cookies and TTLs, so a user
 *   token can never be replayed against admin routes.
 */

type Kind = "user" | "admin";

const prefix = () => (isProd() ? "__Host-" : "");
export const cookieNames = (kind: Kind) => ({
  access: `${prefix()}th_${kind === "admin" ? "adm" : "usr"}_at`,
  refresh: `${prefix()}th_${kind === "admin" ? "adm" : "usr"}_rt`,
});

const secretFor = (kind: Kind, type: "access") => {
  const e = env();
  const raw = kind === "admin" ? e.JWT_ADMIN_SECRET || `${e.JWT_SECRET}::admin` : e.JWT_SECRET;
  return new TextEncoder().encode(`${raw}::${type}`);
};

const ttl = (kind: Kind) => {
  const e = env();
  return kind === "admin"
    ? { accessSec: 15 * 60, refreshSec: 12 * 60 * 60 }
    : { accessSec: e.ACCESS_TOKEN_TTL_MIN * 60, refreshSec: e.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 };
};

const AUD = "typinghub";

export async function signAccess(kind: Kind, sub: string, sid: string) {
  return new SignJWT({ sid, k: kind })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(sub)
    .setAudience(`${AUD}:${kind}`)
    .setIssuedAt()
    .setExpirationTime(`${ttl(kind).accessSec}s`)
    .sign(secretFor(kind, "access"));
}

export async function verifyAccess(kind: Kind, token: string): Promise<{ sub: string; sid: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secretFor(kind, "access"), {
      audience: `${AUD}:${kind}`,
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.sid !== "string") return null;
    return { sub: payload.sub, sid: payload.sid };
  } catch {
    return null;
  }
}

const cookieBase = { httpOnly: true, secure: isProd(), sameSite: "lax" as const, path: "/" };

async function setAuthCookies(kind: Kind, access: string, refresh: string) {
  const jar = await cookies();
  const n = cookieNames(kind);
  const t = ttl(kind);
  jar.set(n.access, access, { ...cookieBase, maxAge: t.accessSec });
  jar.set(n.refresh, refresh, { ...cookieBase, maxAge: t.refreshSec });
}

export async function clearAuthCookies(kind: Kind) {
  const jar = await cookies();
  const n = cookieNames(kind);
  jar.set(n.access, "", { ...cookieBase, maxAge: 0 });
  jar.set(n.refresh, "", { ...cookieBase, maxAge: 0 });
}

/** Create a new session (login) and set cookies. */
export async function startSession(kind: Kind, subject: Types.ObjectId | string, req: NextRequest) {
  await connectDB();
  const refresh = randomToken(32);
  const familyId = randomToken(12);
  const s = await Session().create({
    subject: new Types.ObjectId(String(subject)),
    kind,
    familyId,
    tokenHash: sha256(refresh),
    previousHashes: [],
    userAgent: req.headers.get("user-agent")?.slice(0, 300),
    ip: clientIp(req),
    expiresAt: new Date(Date.now() + ttl(kind).refreshSec * 1000),
  });
  const access = await signAccess(kind, String(subject), String(s._id));
  await setAuthCookies(kind, access, refresh);
  return String(s._id);
}

/** Rotate the refresh token. Detects reuse of an old token and revokes the family. */
export async function rotateSession(kind: Kind): Promise<{ sub: string } | null> {
  const jar = await cookies();
  const presented = jar.get(cookieNames(kind).refresh)?.value;
  if (!presented || presented.length > 200) return null;
  await connectDB();
  const hash = sha256(presented);
  const S = Session();
  const current = await S.findOne({ tokenHash: hash, kind });
  if (!current) {
    // Was this token already rotated? Then someone is replaying it → revoke the family.
    const reused = await S.findOne({ previousHashes: hash, kind });
    if (reused) await S.updateMany({ familyId: reused.familyId }, { $set: { revokedAt: new Date() } });
    await clearAuthCookies(kind);
    return null;
  }
  if (current.revokedAt || current.expiresAt < new Date()) {
    await clearAuthCookies(kind);
    return null;
  }
  const next = randomToken(32);
  current.previousHashes = [...current.previousHashes.slice(-9), current.tokenHash];
  current.tokenHash = sha256(next);
  current.lastUsedAt = new Date();
  await current.save();
  const access = await signAccess(kind, String(current.subject), String(current._id));
  await setAuthCookies(kind, access, next);
  return { sub: String(current.subject) };
}

export async function endSession(kind: Kind) {
  const jar = await cookies();
  const rt = jar.get(cookieNames(kind).refresh)?.value;
  if (rt) {
    await connectDB();
    await Session().updateOne({ tokenHash: sha256(rt), kind }, { $set: { revokedAt: new Date() } });
  }
  await clearAuthCookies(kind);
}

export async function revokeAllSessions(kind: Kind, subject: string, exceptSessionId?: string) {
  await connectDB();
  const filter: Record<string, unknown> = { subject: new Types.ObjectId(subject), kind, revokedAt: null };
  if (exceptSessionId) filter._id = op({ $ne: new Types.ObjectId(exceptSessionId) });
  await Session().updateMany(filter, { $set: { revokedAt: new Date() } });
}

/** Read the access cookie and verify it (no DB hit). */
export async function readAccess(kind: Kind) {
  const jar = await cookies();
  const t = jar.get(cookieNames(kind).access)?.value;
  if (!t) return null;
  return verifyAccess(kind, t);
}

/** Current user or null. Checks the account is still active and the session not revoked. */
export async function getCurrentUser(): Promise<(UserDoc & { sessionId: string }) | null> {
  const a = await readAccess("user");
  if (!a || !Types.ObjectId.isValid(a.sub)) return null;
  await connectDB();
  const [user, session] = await Promise.all([
    User().findOne({ _id: a.sub, isDeleted: false }).lean<UserDoc>(),
    Session().findById(a.sid).select("revokedAt").lean(),
  ]);
  if (!user || !session || session.revokedAt || !user.isActive || user.isBlocked) return null;
  return { ...user, sessionId: a.sid };
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new HttpError(401, "Please sign in to continue", { code: "AUTH_REQUIRED" });
  return u;
}

export async function getCurrentAdmin(): Promise<(AdminDoc & { sessionId: string }) | null> {
  const a = await readAccess("admin");
  if (!a || !Types.ObjectId.isValid(a.sub)) return null;
  await connectDB();
  const [admin, session] = await Promise.all([
    Admin().findById(a.sub).lean<AdminDoc>(),
    Session().findById(a.sid).select("revokedAt").lean(),
  ]);
  if (!admin || !admin.isActive || !session || session.revokedAt) return null;
  return { ...admin, sessionId: a.sid };
}

/**
 * Every admin has full rights (v2.7.0: one admin level — the owner and a few trusted people). What protects the panel
 * instead: invite-only accounts, 2FA REQUIRED before anything works (only the 2FA setup routes pass
 * `allowWithoutMfa`), a fresh authenticator code for sensitive actions (src/lib/server/adminSecurity.ts), 12-hour
 * sessions, lockouts, the audit log and email alerts to all admins.
 */
export async function requireAdmin(opts: { allowWithoutMfa?: boolean } = {}) {
  const a = await getCurrentAdmin();
  if (!a) throw new HttpError(401, "Admin sign-in required", { code: "ADMIN_AUTH_REQUIRED" });
  if (!opts.allowWithoutMfa && !a.mfa?.enabled) {
    throw new HttpError(403, "Turn on two-factor authentication under Security first.", { code: "MFA_SETUP_REQUIRED" });
  }
  return a;
}

// ── Passwords ────────────────────────────────────────────────────────────
// Legacy hashes were made with bcrypt over the trimmed password — kept identical.
export const hashPassword = async (pw: string) => bcrypt.hash(pw.trim(), env().BCRYPT_SALT_ROUNDS);
let dummyHash: string | undefined;
export const checkPassword = async (pw: string, hash?: string | null) => {
  if (!hash) {
    // Equalise timing so "no such user" can't be distinguished from "wrong password".
    dummyHash ??= bcrypt.hashSync("timing-equaliser", env().BCRYPT_SALT_ROUNDS);
    await bcrypt.compare(pw, dummyHash);
    return false;
  }
  return bcrypt.compare(pw.trim(), hash);
};

/** Password policy shared by signup, reset and change-password. */
export const PASSWORD_RULE = {
  min: 8,
  max: 128,
  test: (pw: string) => /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw),
  message: "Password must be 8–128 characters with an uppercase letter, a lowercase letter and a number",
};
