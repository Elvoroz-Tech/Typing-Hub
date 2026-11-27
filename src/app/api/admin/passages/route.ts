import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { route, readJson, readQuery, ok, fail } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { Passage } from "@/models/Passage";
import { validateDevanagari } from "@/lib/shared/hindi/validate";

const list = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  kind: z.enum(["exam", "current-affairs"]).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const q = readQuery(req, list);
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (q.status) filter.status = q.status;
  if (q.kind) filter.kind = q.kind;
  const limit = 20;
  const [items, total] = await Promise.all([
    Passage().find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * limit).limit(limit).lean(),
    Passage().countDocuments(filter),
  ]);
  return ok({ items: items.map((x) => ({ ...x, _id: String(x._id), createdBy: x.createdBy ? String(x.createdBy) : null })), total, pages: Math.ceil(total / limit) });
});

const fact = z.object({ q: z.string().trim().min(3).max(200), options: z.array(z.string().trim().min(1).max(100)).length(4), answer: z.number().int().min(0).max(3) });
const create = z.object({
  kind: z.enum(["exam", "current-affairs"]),
  style: z.enum(["official", "legal", "general", "news", "data", "medical"]).default("general"),
  language: z.string().trim().max(20).default("english"),
  title: z.string().trim().max(140).optional(),
  text: z.string().trim().min(80).max(12000),
  facts: z.array(fact).max(6).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const POST = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  const b = await readJson(req, create);
  if (b.language !== "english") {
    const v = validateDevanagari(b.text);
    if (b.language === "hindi" && !v.ok) return fail(422, `Text check failed: ${v.problems.join("; ")}`);
  }
  await connectDB();
  const text = b.text.normalize("NFC").replace(/\s+/g, " ");
  const hash = createHash("sha256").update(text).digest("hex");
  if (await Passage().exists({ hash })) return fail(409, "This passage already exists.");
  const doc = await Passage().create({ ...b, text, hash, status: "approved", source: "admin", createdBy: admin._id });
  await audit(req, "passage.create", { id: admin._id, kind: "admin" }, { id: String(doc._id), kind: b.kind });
  return ok({ id: String(doc._id) }, { status: 201 });
});

const patch = z.object({ id: z.string().length(24), status: z.enum(["pending", "approved", "rejected"]).optional(), text: z.string().trim().min(80).max(12000).optional() });

export const PATCH = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  const b = await readJson(req, patch);
  await connectDB();
  const set: Record<string, unknown> = {};
  if (b.status) set.status = b.status;
  if (b.text) {
    set.text = b.text.normalize("NFC");
    set.hash = createHash("sha256").update(set.text as string).digest("hex");
  }
  const doc = await Passage().findByIdAndUpdate(b.id, { $set: set }, { new: true }).lean();
  if (!doc) return fail(404, "Not found.");
  await audit(req, "passage.update", { id: admin._id, kind: "admin" }, { id: b.id, status: b.status });
  return ok({ id: b.id, status: doc.status });
});

export const DELETE = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[a-f0-9]{24}$/.test(id)) return fail(400, "Invalid id.");
  await connectDB();
  await Passage().deleteOne({ _id: id });
  await audit(req, "passage.delete", { id: admin._id, kind: "admin" }, { id });
  return ok({ deleted: id });
});
