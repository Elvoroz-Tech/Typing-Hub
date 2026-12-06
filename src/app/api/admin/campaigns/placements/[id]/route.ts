import type { NextRequest } from "next/server";
import { route, readJson, ok, fail } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";
import { savePlacementConfig, resetPlacementConfig } from "@/lib/server/ads";
import { placementById } from "@/data/adPlacements";
import { placementConfigSchema } from "@/lib/shared/ads/schema";

type Ctx = { params: Promise<{ id: string }> };

/** Save one placement's settings (on/off, rotation, timing, cap, pages, pinned ads, size). */
export const PUT = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin();
  await enforce(LIMITS.admin, String(me._id));
  const { id } = await ctx.params;
  if (!placementById(id)) return fail(404, "Unknown placement.");
  const cfg = await readJson(req, placementConfigSchema);
  await savePlacementConfig(id, cfg, me._id);
  await audit(req, "admin.ad_placement_updated", { id: me._id, kind: "admin" }, { placement: id, enabled: cfg.enabled, rotation: cfg.rotation });
  return ok({ message: "Placement saved." });
});

/** Back to the built-in defaults. */
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const me = await requireAdmin();
  const { id } = await ctx.params;
  if (!placementById(id)) return fail(404, "Unknown placement.");
  await resetPlacementConfig(id);
  await audit(req, "admin.ad_placement_reset", { id: me._id, kind: "admin" }, { placement: id });
  return ok({ message: "Placement reset to its defaults." });
});
