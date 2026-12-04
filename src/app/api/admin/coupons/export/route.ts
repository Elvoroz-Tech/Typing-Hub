import type { NextRequest } from "next/server";
import { route } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { couponState } from "@/lib/server/coupons";
import { Coupon } from "@/models/Coupon";

/** CSV of a batch (or of every code when no batch is given, newest 5 000) — to print or hand out. */
export const GET = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const batch = req.nextUrl.searchParams.get("batch");
  await connectDB();
  const rows = await Coupon().find(batch ? { batchId: batch } : {}).sort({ createdAt: -1 }).limit(5000).lean();
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["code", "kind", "offer", "state", "redeemed", "max", "valid_until", "batch", "note"].join(","),
    ...rows.map((c) =>
      [
        c.code,
        c.kind,
        c.kind === "gift" ? `${c.gift?.kind === "pro" ? "Pro" : c.gift?.addonKey} ${c.gift?.days || "lifetime"}d` : c.kind === "trial" ? `${c.trialDays} days free` : c.percentOff ? `${c.percentOff}%` : `INR ${c.amountOffInr}`,
        couponState(c),
        c.redeemed,
        c.maxRedemptions || "unlimited",
        c.validUntil ? c.validUntil.toISOString().slice(0, 10) : "",
        c.batchId || "",
        c.note || "",
      ].map(esc).join(","),
    ),
  ];
  await audit(req, "admin.coupons_exported", { id: me._id, kind: "admin" }, { batch, count: rows.length });
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="codes-${batch || "all"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
