import "server-only";
import { Types } from "mongoose";
import { connectDB, op } from "./db";
import { HttpError } from "./http";
import { Grant, type GrantDoc } from "@/models/Grant";
import { Addon } from "@/models/Addon";
import { User } from "@/models/User";
import { Passage } from "@/models/Passage";
import { MIN_PREMIUM_FOR_MOCK_PACK } from "@/data/premium-mocks";
import { DEFAULT_ADDONS, NO_PERKS, type Capability, type Perks } from "@/lib/shared/perks";
import { subscriptionIsPro } from "@/lib/shared/pricing";

/**
 * Who has what (v2.8.0): a Pro subscription, plus active grants (admin grants, gift codes, add-on purchases).
 * A grant is active when not revoked, started, and not ended (endsAt null = lifetime).
 */
export const activeGrantFilter = (userId: Types.ObjectId | string, now = new Date()) => ({
  user: new Types.ObjectId(String(userId)),
  revokedAt: null,
  startsAt: op({ $lte: now }),
  $or: [{ endsAt: null }, { endsAt: op({ $gt: now }) }],
});

export async function getPerks(u: { _id: Types.ObjectId | string; subscription?: { plan?: string; status?: string; currentPeriodEnd?: Date | null } }): Promise<Perks> {
  await connectDB();
  const now = new Date();
  // not revoked and not ended; grants that start later (an extension) count for "until" but unlock nothing yet
  const grants = await Grant()
    .find({ user: new Types.ObjectId(String(u._id)), revokedAt: null, $or: [{ endsAt: null }, { endsAt: op({ $gt: now }) }] })
    .select("capabilities endsAt kind startsAt")
    .lean();
  const caps = new Set<string>();
  let proLifetime = false;
  let proUntil: Date | null = null;
  for (const g of grants) {
    if (g.startsAt <= now) g.capabilities.forEach((c) => caps.add(c));
    if (g.kind !== "pro") continue;
    if (!g.endsAt) proLifetime = true;
    else if (!proUntil || g.endsAt > proUntil) proUntil = g.endsAt;
  }
  if (proLifetime) proUntil = null;
  const subPro = subscriptionIsPro(u.subscription);
  const pro = subPro || caps.has("pro");
  if (!caps.size && !subPro) return NO_PERKS;
  return {
    pro,
    proUntil: proUntil ? proUntil.toISOString() : null,
    adFree: pro || caps.has("ad_free"),
    aiBoost: caps.has("ai_boost"),
    premiumMocks: caps.has("premium_mocks"),
  };
}

export async function hasCapability(userId: Types.ObjectId | string, cap: Capability | "pro"): Promise<boolean> {
  if (!Types.ObjectId.isValid(String(userId))) return false;
  await connectDB();
  return !!(await Grant().exists({ ...activeGrantFilter(userId), capabilities: cap }));
}

export interface GrantSpec {
  kind: "pro" | "addon";
  addonKey?: string | null;
  /** null / 0 = lifetime */
  days: number | null;
  source: GrantDoc["source"];
  byAdmin?: Types.ObjectId | string | null;
  coupon?: Types.ObjectId | null;
  payment?: Types.ObjectId | null;
  batchId?: string | null;
  note?: string;
}

async function capabilitiesFor(spec: GrantSpec): Promise<(Capability | "pro")[]> {
  if (spec.kind === "pro") return ["pro", "ad_free"];
  const addon = await Addon().findOne({ key: spec.addonKey }).lean();
  if (!addon) throw new HttpError(400, "That add-on doesn't exist.");
  return addon.unlocks;
}

/**
 * Give access to one or many members. Extends from the end of an existing active grant of the same thing, so a second
 * gift of 30 days adds 30 days instead of overlapping.
 */
export async function grantTo(userIds: (Types.ObjectId | string)[], spec: GrantSpec): Promise<GrantDoc[]> {
  await connectDB();
  const capabilities = await capabilitiesFor(spec);
  const days = spec.days && spec.days > 0 ? spec.days : null;
  const out: GrantDoc[] = [];
  for (const id of userIds) {
    const user = new Types.ObjectId(String(id));
    let startsAt = new Date();
    if (days) {
      const same = await Grant()
        .findOne({ ...activeGrantFilter(user), kind: spec.kind, addonKey: spec.kind === "addon" ? spec.addonKey : null })
        .sort({ endsAt: -1 })
        .lean();
      if (same?.endsAt === null) {
        // already lifetime — still record the grant (for the ledger) but it changes nothing
      } else if (same?.endsAt && same.endsAt > startsAt) startsAt = same.endsAt;
    }
    const doc = await Grant().create({
      user,
      kind: spec.kind,
      addonKey: spec.kind === "addon" ? spec.addonKey : null,
      capabilities,
      startsAt,
      endsAt: days ? new Date(startsAt.getTime() + days * 86400000) : null,
      source: spec.source,
      byAdmin: spec.byAdmin ? new Types.ObjectId(String(spec.byAdmin)) : null,
      coupon: spec.coupon || null,
      payment: spec.payment || null,
      batchId: spec.batchId || null,
      note: spec.note || "",
    });
    out.push(doc.toObject());
  }
  return out;
}

export async function revokeGrant(grantId: string, byAdmin: Types.ObjectId | string) {
  await connectDB();
  const g = await Grant().findOneAndUpdate(
    { _id: new Types.ObjectId(grantId), revokedAt: null },
    { $set: { revokedAt: new Date(), revokedBy: new Types.ObjectId(String(byAdmin)) } },
    { new: true },
  ).lean();
  if (!g) throw new HttpError(404, "Grant not found or already revoked.");
  return g;
}

/** Create the starting add-ons once (admins can edit or disable them afterwards). */
let seeded = false;
export async function ensureDefaultAddons() {
  if (seeded) return;
  await connectDB();
  if ((await Addon().estimatedDocumentCount()) === 0) {
    // v2.9.0: the Exam Mock Pack goes on sale only when there are enough premium passages to deliver
    const premium = await Passage().countDocuments({ kind: "exam", status: "approved", premium: true });
    await Addon()
      .insertMany(DEFAULT_ADDONS.map((a) => ({ ...a, active: a.unlocks.includes("premium_mocks") ? premium >= MIN_PREMIUM_FOR_MOCK_PACK : true })))
      .catch(() => undefined);
  }
  seeded = true;
}

/** Resolve users for a batch grant from ids and/or email addresses (existing, not deleted). */
export async function resolveUsers(ids: string[], emails: string[]) {
  await connectDB();
  const or: Record<string, unknown>[] = [];
  const validIds = ids.filter((i) => Types.ObjectId.isValid(i)).map((i) => new Types.ObjectId(i));
  if (validIds.length) or.push({ _id: op({ $in: validIds }) });
  const em = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (em.length) or.push({ email: op({ $in: em }) });
  if (!or.length) return { users: [], missingEmails: em };
  const users = await User().find({ isDeleted: false, $or: or }).select("_id email name").lean();
  const found = new Set(users.map((u) => u.email));
  return { users, missingEmails: em.filter((e) => !found.has(e)) };
}
