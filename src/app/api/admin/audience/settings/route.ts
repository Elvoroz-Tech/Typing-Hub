import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { getVisitSettings, saveVisitSettings } from "@/lib/server/visitors";
import { visitSettingsSchema } from "@/lib/shared/visitors";

/** Visitor-analytics settings: on/off, skip admins, pages never counted. */
export const GET = route(async () => {
  await requireAdmin();
  return ok({ settings: await getVisitSettings() });
});

export const PUT = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const s = await readJson(req, visitSettingsSchema);
  await saveVisitSettings(s, me._id);
  await audit(req, "admin.visitor_settings_updated", { id: me._id, kind: "admin" }, s);
  return ok({ message: "Settings saved." });
});
