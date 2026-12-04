import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/server/env";
import { safeEqual } from "@/lib/server/crypto";
import { audit } from "@/lib/server/audit";
import { runStoreSetup, storeStatus } from "@/lib/server/store";

/**
 * Store set-up for the server script `scripts/ops/store.mjs` (v2.9.0). Runs inside the app container against
 * http://127.0.0.1:3000 with CRON_SECRET from the container's own environment — the secret is never typed or printed.
 * Requests that came through Cloudflare (cf-ray header) are refused: this is for the server itself only.
 * The set-up only ADDS missing things (see src/lib/server/store.ts); it never deletes, changes prices or makes gift codes.
 */
function allowed(req: NextRequest) {
  if (req.headers.get("cf-ray") || req.headers.get("cf-connecting-ip")) return false;
  const secret = env().CRON_SECRET;
  return !!secret && safeEqual(req.headers.get("authorization") || "", `Bearer ${secret}`);
}
const denied = () => NextResponse.json({ success: false, message: "Not found" }, { status: 404 });

export async function GET(req: NextRequest) {
  if (!allowed(req)) return denied();
  return NextResponse.json({ success: true, status: await storeStatus() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (!allowed(req)) return denied();
  const result = await runStoreSetup(null);
  await audit(req, "store.setup", { kind: "system" }, { via: "server-script", steps: result.steps.map((s) => `${s.step}: ${s.result}`) });
  return NextResponse.json({ success: true, ...result }, { headers: { "Cache-Control": "no-store" } });
}
