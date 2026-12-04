import type { NextRequest } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { readList, paginate, oneOf, dateRange, contains } from "@/lib/server/listing";
import { grantTo, resolveUsers, ensureDefaultAddons } from "@/lib/server/perks";
import { Grant } from "@/models/Grant";
import { User } from "@/models/User";
import { Addon } from "@/models/Addon";

const SORTS = ["createdAt", "endsAt", "startsAt"] as const;

/** Every grant (ledger). Filters: kind, add-on, source, state (active / scheduled / expired / revoked), member search. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const now = new Date();
  const filter: Record<string, unknown> = {};
  if (p.q) {
    const users = await User().find({ $or: [{ email: contains(p.q) }, { name: contains(p.q) }] }).select("_id").limit(500).lean();
    filter.$or = [{ user: op({ $in: users.map((u) => u._id) }) }, { note: contains(p.q) }, { batchId: contains(p.q) }];
  }
  const kind = oneOf(sp, "kind", ["pro", "addon"] as const);
  if (kind) filter.kind = kind;
  const addon = sp.get("addon");
  if (addon) filter.addonKey = addon;
  const source = oneOf(sp, "source", ["admin", "gift", "purchase"] as const);
  if (source) filter.source = source;
  const state = oneOf(sp, "state", ["active", "scheduled", "expired", "revoked"] as const);
  if (state === "revoked") filter.revokedAt = op({ $ne: null });
  if (state === "scheduled") Object.assign(filter, { revokedAt: null, startsAt: op({ $gt: now }) });
  if (state === "expired") Object.assign(filter, { revokedAt: null, endsAt: op({ $lte: now }) });
  if (state === "active") filter.$and = [{ revokedAt: null, startsAt: op({ $lte: now }) }, { $or: [{ endsAt: null }, { endsAt: op({ $gt: now }) }] }];
  const created = dateRange(sp, "created");
  if (created) filter.createdAt = created;
  const page = await paginate(Grant(), filter, p);
  const users = await User().find({ _id: op({ $in: page.items.map((g) => g.user) }) }).select("name email").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return ok({
    ...page,
    items: page.items.map((g) => {
      const u = byId.get(String(g.user));
      const st = g.revokedAt ? "revoked" : g.startsAt > now ? "scheduled" : g.endsAt && g.endsAt <= now ? "expired" : "active";
      return { ...g, _id: String(g._id), user: String(g.user), userEmail: u?.email || "", userName: u?.name || "", state: st };
    }),
  });
});

const schema = z.object({
  kind: z.enum(["pro", "addon"]),
  addonKey: z.string().trim().max(40).optional(),
  days: z.number().int().min(0).max(3650), // 0 = lifetime
  userIds: z.array(z.string()).max(5000).default([]),
  emails: z.array(z.string().trim().toLowerCase().email()).max(5000).default([]),
  note: z.string().trim().max(300).default(""),
  code: z.string().trim().optional(),
});

/** Give Pro or an add-on to one member or many (selected rows and/or a pasted list of emails). */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const b = await readJson(req, schema);
  if (b.kind === "addon" && !b.addonKey) return fail(400, "Choose the add-on.");
  await requireFreshCode(req, me, b.code, "grant");
  await ensureDefaultAddons();
  if (b.kind === "addon" && !(await Addon().exists({ key: b.addonKey }))) return fail(400, "That add-on doesn't exist.");
  const { users, missingEmails } = await resolveUsers(b.userIds, b.emails);
  if (!users.length) return fail(400, missingEmails.length ? `No member found for: ${missingEmails.slice(0, 10).join(", ")}` : "Choose at least one member.");
  const batchId = users.length > 1 ? `G-${new Date().toISOString().slice(0, 10)}-${randomUUID().slice(0, 6).toUpperCase()}` : null;
  await grantTo(users.map((u) => u._id), { kind: b.kind, addonKey: b.addonKey || null, days: b.days || null, source: "admin", byAdmin: me._id, batchId, note: b.note });
  const what = `${b.kind === "pro" ? "Pro" : b.addonKey} for ${b.days ? `${b.days} days` : "life"}`;
  await audit(req, "admin.grants_created", { id: me._id, kind: "admin" }, { what, count: users.length, batchId, first: users[0]?.email, note: b.note });
  await notifyAdmins(users.length > 1 ? `Free access given to ${users.length} members` : "Free access given", [
    `What: ${what}`,
    users.length > 1 ? `Members: ${users.length} (batch ${batchId})` : `Member: ${users[0]!.name} <${users[0]!.email}>`,
    `By: ${adminLabel(me)}`,
    ...(b.note ? [`Note: ${b.note}`] : []),
  ]);
  return ok({ message: `Given to ${users.length} member(s).${missingEmails.length ? ` Not found: ${missingEmails.length}.` : ""}`, missingEmails, batchId }, { status: 201 });
});
