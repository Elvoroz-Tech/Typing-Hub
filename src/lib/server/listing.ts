import "server-only";
import type { NextRequest } from "next/server";
import type { Model } from "mongoose";
import { z } from "zod";
import { HttpError } from "./http";
import { op } from "./db";

/**
 * Shared list handling for every admin table (v2.8.0): page, page size, sort column + direction, free-text search.
 * Answer shape: { items, total, page, pages, limit } — the admin DataTable shows "x–y of total", page numbers,
 * first/last, jump to page and page size from it.
 */
export const PAGE_SIZES = [10, 25, 50, 100] as const;

export interface ListParams {
  page: number;
  limit: number;
  sort: string;
  dir: 1 | -1;
  q: string;
  sp: URLSearchParams;
}

export function readList(req: NextRequest, sortable: readonly string[], defaultSort: string, defaultDir: 1 | -1 = -1): ListParams {
  const sp = req.nextUrl.searchParams;
  const base = z
    .object({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      limit: z.coerce.number().int().refine((n) => (PAGE_SIZES as readonly number[]).includes(n)).default(25),
      sort: z.string().max(40).optional(),
      dir: z.enum(["asc", "desc"]).optional(),
      q: z.string().trim().max(120).optional(),
    })
    .safeParse({
      page: sp.get("page") ?? undefined,
      limit: sp.get("limit") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      dir: sp.get("dir") ?? undefined,
      q: sp.get("q") ?? undefined,
    });
  if (!base.success) throw new HttpError(400, "Invalid list parameters");
  const sort = base.data.sort && sortable.includes(base.data.sort) ? base.data.sort : defaultSort;
  const dir = base.data.dir ? (base.data.dir === "asc" ? 1 : -1) : defaultDir;
  return { page: base.data.page, limit: base.data.limit, sort, dir, q: base.data.q || "", sp };
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Case-insensitive "contains" for a search box (escaped, so a user can't send a regex). */
export const contains = (q: string) => op({ $regex: escapeRe(q), $options: "i" });

/** Optional date range from ?<key>From=YYYY-MM-DD&<key>To=YYYY-MM-DD (To is inclusive, whole day). */
export function dateRange(sp: URLSearchParams, key: string): Record<string, Date> | null {
  const from = sp.get(`${key}From`);
  const to = sp.get(`${key}To`);
  const r: Record<string, Date> = {};
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) r.$gte = new Date(`${from}T00:00:00.000Z`);
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) r.$lt = new Date(new Date(`${to}T00:00:00.000Z`).getTime() + 86400000);
  return Object.keys(r).length ? op(r) : null;
}

export function oneOf<T extends string>(sp: URLSearchParams, key: string, allowed: readonly T[]): T | null {
  const v = sp.get(key);
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

export async function paginate<T>(
  model: Model<T>,
  filter: Record<string, unknown>,
  p: ListParams,
  select?: string,
): Promise<{ items: (T & { _id: unknown })[]; total: number; page: number; pages: number; limit: number }> {
  const total = await model.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / p.limit));
  const page = Math.min(p.page, pages);
  let query = model.find(filter).sort({ [p.sort]: p.dir, _id: p.dir }).skip((page - 1) * p.limit).limit(p.limit);
  if (select) query = query.select(select);
  const items = (await query.lean()) as (T & { _id: unknown })[];
  return { items, total, page, pages, limit: p.limit };
}
