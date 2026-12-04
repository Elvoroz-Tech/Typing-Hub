import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { readList, paginate, contains, oneOf } from "@/lib/server/listing";
import { connectDB, op } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { Passage } from "@/models/Passage";
import { validateDevanagari } from "@/lib/shared/hindi/validate";

const SORTS = ["createdAt", "uses", "language", "style"] as const;

/** Passages. Filters: status, kind, language, style, source, premium; search title / text; sort; pages. */
export const GET = route(async (req: NextRequest) => {
  await requireAdmin();
  const p = readList(req, SORTS, "createdAt");
  const sp = p.sp;
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (p.q) filter.$or = [{ title: contains(p.q) }, { text: contains(p.q) }];
  const status = oneOf(sp, "status", ["pending", "approved", "rejected"] as const);
  if (status) filter.status = status;
  const kind = oneOf(sp, "kind", ["exam", "current-affairs"] as const);
  if (kind) filter.kind = kind;
  const language = sp.get("language");
  if (language && /^[a-z]{2,20}$/.test(language)) filter.language = language;
  const style = oneOf(sp, "style", ["official", "legal", "general", "news", "data", "medical"] as const);
  if (style) filter.style = style;
  const source = oneOf(sp, "source", ["admin", "claude", "openai", "generator"] as const);
  if (source) filter.source = source;
  const premium = oneOf(sp, "premium", ["yes", "no"] as const);
  if (premium === "yes") filter.premium = true;
  if (premium === "no") filter.premium = op({ $ne: true });
  const page = await paginate(Passage(), filter, p);
  return ok({ ...page, items: page.items.map((x) => ({ ...x, _id: String(x._id), createdBy: x.createdBy ? String(x.createdBy) : null })) });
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
  const admin = await requireAdmin();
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

const patch = z.object({
  id: z.string().length(24),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  text: z.string().trim().min(80).max(12000).optional(),
  premium: z.boolean().optional(), // v2.8.0: only Exam Mock Pack holders receive premium passages
});

export const PATCH = route(async (req: NextRequest) => {
  const admin = await requireAdmin();
  const b = await readJson(req, patch);
  await connectDB();
  const set: Record<string, unknown> = {};
  if (b.status) set.status = b.status;
  if (b.premium !== undefined) set.premium = b.premium;
  if (b.text) {
    set.text = b.text.normalize("NFC");
    set.hash = createHash("sha256").update(set.text as string).digest("hex");
  }
  const doc = await Passage().findByIdAndUpdate(b.id, { $set: set }, { new: true }).lean();
  if (!doc) return fail(404, "Not found.");
  await audit(req, "passage.update", { id: admin._id, kind: "admin" }, { id: b.id, status: b.status, premium: b.premium });
  return ok({ id: b.id, status: doc.status });
});

export const DELETE = route(async (req: NextRequest) => {
  const admin = await requireAdmin();
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!/^[a-f0-9]{24}$/.test(id)) return fail(400, "Invalid id.");
  await connectDB();
  await Passage().deleteOne({ _id: id });
  await audit(req, "passage.delete", { id: admin._id, kind: "admin" }, { id });
  return ok({ deleted: id });
});
