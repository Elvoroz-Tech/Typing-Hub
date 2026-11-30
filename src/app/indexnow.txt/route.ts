/**
 * IndexNow key file — served at /indexnow.txt (the key location is sent with each ping by
 * scripts/indexnow.mjs). Set INDEXNOW_KEY (8–128 chars: letters, digits, dashes) to enable.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!/^[A-Za-z0-9-]{8,128}$/.test(key)) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
