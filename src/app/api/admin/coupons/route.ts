import type { NextRequest } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { readList, paginate, contains, oneOf, dateRange } from "@/lib/server/listing";
import { generateCode, couponState, normalizeCode, couponStateFilter } from "@/lib/server/coupons";
import { Coupon } from "@/models/Coupon";
import { Addon } from "@/models/Addon";

const SORTS = ["createdAt", "code", "redeemed", "validUntil", "kind"] as const;

/** Codes list. Filters: kind, state (active / scheduled / expired / used up / disabled), batch, created range. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const now = new Date();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ code: contains(p.q) }, { note: contains(p.q) }, { batchId: contains(p.q) }];
  const kind = oneOf(sp, "kind", ["discount", "trial", "gift"] as const);
  if (kind) filter.kind = kind;
  const batch = sp.get("batch");
  if (batch) filter.batchId = batch;
  const created = dateRange(sp, "created");
  if (created) filter.createdAt = created;
  const state = oneOf(sp, "state", ["active", "scheduled", "expired", "used_up", "disabled"] as const);
  // state filters never use a top-level $or, so they combine safely with the search's $or
  if (state) Object.assign(filter, couponStateFilter(state, now));
  const page = await paginate(Coupon(), filter, p, "-plans");
  return ok({
    ...page,
    items: page.items.map((c) => ({ ...c, _id: String(c._id), createdBy: c.createdBy ? String(c.createdBy) : null, state: couponState(c, now) })),
  });
});

const createSchema = z
  .object({
    mode: z.enum(["single", "batch"]),
    code: z.string().trim().max(32).optional(), // single: custom code (empty = generated)
    count: z.number().int().min(1).max(1000).default(1), // batch
    prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{0,8}$/).default(""),
    kind: z.enum(["discount", "trial", "gift"]),
    percentOff: z.number().int().min(1).max(90).optional(),
    amountOffInr: z.number().int().min(1).max(100000).optional(),
    intervals: z.array(z.enum(["monthly", "yearly"])).min(1).default(["monthly", "yearly"]),
    trialDays: z.number().int().min(1).max(365).optional(),
    gift: z.object({ kind: z.enum(["pro", "addon"]), addonKey: z.string().trim().max(40).optional(), days: z.number().int().min(0).max(3650) }).optional(),
    maxRedemptions: z.number().int().min(0).max(1000000).default(1),
    validFrom: z.string().optional(),
    validUntil: z.string().optional(),
    note: z.string().trim().max(200).default(""),
    code6: z.string().trim().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "discount" && !v.percentOff === !v.amountOffInr) ctx.addIssue({ code: "custom", message: "Give either a percentage or a rupee amount off.", path: ["percentOff"] });
    if (v.kind === "trial" && !v.trialDays) ctx.addIssue({ code: "custom", message: "How many free days?", path: ["trialDays"] });
    if (v.kind === "gift" && !v.gift) ctx.addIssue({ code: "custom", message: "What does the gift give?", path: ["gift"] });
    if (v.gift?.kind === "addon" && !v.gift.addonKey) ctx.addIssue({ code: "custom", message: "Choose the add-on.", path: ["gift"] });
  });

/** Create one code (custom or generated) or a batch of single-use codes. Fresh code / 5-minute window. */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const b = await readJson(req, createSchema);
  await requireFreshCode(req, me, b.code6, "coupon_create");
  await connectDB();
  if (b.gift?.kind === "addon" && !(await Addon().exists({ key: b.gift.addonKey }))) return fail(400, "That add-on doesn't exist.");
  const date = (s?: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s) : null);
  const base = {
    kind: b.kind,
    percentOff: b.kind === "discount" ? b.percentOff ?? null : null,
    amountOffInr: b.kind === "discount" ? b.amountOffInr ?? null : null,
    intervals: b.intervals,
    trialDays: b.kind === "trial" ? b.trialDays : null,
    gift: b.kind === "gift" ? { kind: b.gift!.kind, addonKey: b.gift!.kind === "addon" ? b.gift!.addonKey : null, days: b.gift!.days } : null,
    validFrom: date(b.validFrom),
    validUntil: date(b.validUntil),
    note: b.note,
    createdBy: me._id,
    active: true,
    redeemed: 0,
    plans: [],
  };
  let codes: string[] = [];
  let batchId: string | null = null;
  if (b.mode === "single") {
    const code = b.code ? normalizeCode(b.code) : generateCode(b.prefix);
    if (!/^[A-Z0-9-]{4,32}$/.test(code)) return fail(400, "Codes are 4–32 letters, digits or dashes.");
    if (await Coupon().exists({ code })) return fail(409, "That code already exists.");
    await Coupon().create({ ...base, code, maxRedemptions: b.maxRedemptions, batchId: null });
    codes = [code];
  } else {
    batchId = `B-${new Date().toISOString().slice(0, 10)}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const set = new Set<string>();
    while (set.size < b.count) set.add(generateCode(b.prefix));
    const existing = new Set((await Coupon().find({ code: op({ $in: [...set] }) }).select("code").lean()).map((c) => c.code));
    codes = [...set].filter((c) => !existing.has(c));
    await Coupon().insertMany(codes.map((code) => ({ ...base, code, maxRedemptions: 1, batchId })));
  }
  const what = b.kind === "gift" ? `gift: ${b.gift!.kind === "pro" ? "Pro" : b.gift!.addonKey} for ${b.gift!.days || "lifetime"} days` : b.kind === "trial" ? `${b.trialDays} free days` : b.percentOff ? `${b.percentOff}% off` : `₹${b.amountOffInr} off`;
  await audit(req, "admin.coupons_created", { id: me._id, kind: "admin" }, { count: codes.length, kind: b.kind, what, batchId, first: codes[0] });
  await notifyAdmins(codes.length > 1 ? `${codes.length} codes created` : "Code created", [`Type: ${what}`, codes.length > 1 ? `Batch: ${batchId}` : `Code: ${codes[0]}`, `By: ${adminLabel(me)}`]);
  return ok({ message: `${codes.length} code(s) created.`, codes, batchId }, { status: 201 });
});
