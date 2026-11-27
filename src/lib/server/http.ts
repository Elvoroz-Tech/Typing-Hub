import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z, type ZodType } from "zod";
import { siteConfig } from "@/config/site";
import { env, isProd } from "./env";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const ok = <T extends Record<string, unknown>>(data: T, init?: ResponseInit) =>
  NextResponse.json({ success: true, ...data }, init);

export const fail = (status: number, message: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ success: false, message, ...(extra || {}) }, { status });

/** Max JSON body size for normal endpoints (uploads use their own limit). */
const MAX_JSON_BYTES = 256 * 1024;

/** Parse + validate a JSON body. Rejects oversized and malformed bodies. */
export async function readJson<T>(req: NextRequest | Request, schema: ZodType<T>): Promise<T> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_JSON_BYTES) throw new HttpError(413, "Request body too large");
  const ct = req.headers.get("content-type") || "";
  if (!ct.includes("application/json")) throw new HttpError(415, "Content-Type must be application/json");
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_JSON_BYTES) throw new HttpError(413, "Request body too large");
    raw = text ? JSON.parse(text) : {};
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "Malformed JSON body");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new HttpError(400, first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid input");
  }
  return parsed.data;
}

export function readQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  const obj = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = schema.safeParse(obj);
  if (!parsed.success) throw new HttpError(400, "Invalid query parameters");
  return parsed.data;
}

/** Best-effort client IP (Vercel sets x-forwarded-for; on the VPS Nginx/Caddy does). */
export function clientIp(req: NextRequest | Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * CSRF defence for cookie-authenticated, state-changing requests.
 * Cookies are SameSite=Lax already; this adds an explicit Origin check so a
 * cross-site form/fetch can never act with the user's cookies.
 */
export function assertSameOrigin(req: NextRequest | Request) {
  const method = req.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin) {
    // Non-browser clients (curl, server-to-server) send no Origin; browsers
    // always send it on cross-site POSTs. Sec-Fetch-Site gives a second signal.
    const sfs = req.headers.get("sec-fetch-site");
    if (sfs && sfs !== "same-origin" && sfs !== "none") throw new HttpError(403, "Cross-site request blocked");
    return;
  }
  const allowed = new Set<string>([siteConfig.url]);
  if (host) {
    allowed.add(`https://${host}`);
    if (!isProd()) allowed.add(`http://${host}`);
  }
  for (const o of (env().EXTRA_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)) {
    allowed.add(o.replace(/\/+$/, ""));
  }
  if (!allowed.has(origin)) throw new HttpError(403, "Cross-site request blocked");
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wrap a route handler: origin check, uniform error responses, no stack leaks. */
export function route<C = unknown>(handler: Handler<C>, opts: { skipOriginCheck?: boolean } = {}) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      if (!opts.skipOriginCheck) assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) return fail(err.status, err.message, err.extra);
      if (err instanceof z.ZodError) return fail(400, "Invalid input");
      console.error("[api] unhandled error", req.method, req.nextUrl.pathname, err);
      return fail(500, isProd() ? "Something went wrong. Please try again." : String((err as Error)?.message || err));
    }
  };
}
