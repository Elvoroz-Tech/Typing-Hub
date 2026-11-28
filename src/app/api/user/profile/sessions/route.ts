import { route, ok } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireUser, revokeAllSessions } from "@/lib/server/auth";
import { Session } from "@/models/Session";

export const GET = route(async () => {
  const me = await requireUser();
  await connectDB();
  const list = await Session().find({ subject: me._id, kind: "user", revokedAt: null, expiresAt: op({ $gt: new Date() }) })
    .select("userAgent ip lastUsedAt createdAt").sort({ lastUsedAt: -1 }).limit(20).lean();
  return ok({
    sessions: list.map((s) => ({
      id: String(s._id),
      current: String(s._id) === me.sessionId,
      device: (s.userAgent || "Unknown device").slice(0, 120),
      ip: s.ip ? s.ip.replace(/\.\d+$/, ".x") : "—",
      lastUsedAt: s.lastUsedAt,
      createdAt: s.createdAt,
    })),
  });
});

/** Sign out every other device. */
export const DELETE = route(async () => {
  const me = await requireUser();
  await revokeAllSessions("user", String(me._id), me.sessionId);
  return ok({ message: "Signed out of all other devices." });
});
