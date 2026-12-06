import type { NextRequest } from "next/server";
import { route, readJson, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { env } from "@/lib/server/env";
import { features } from "@/config/site";
import { defaultSource, getAdSettings, saveAdSettings } from "@/lib/server/ads";
import { adSettingsSchema } from "@/lib/shared/ads/schema";

/** Site-wide ad settings + whether the build allows ads and whether uploads (Cloudinary) are configured. */
export const GET = route(async () => {
  await requireAdmin();
  const e = env();
  return ok({
    settings: await getAdSettings(),
    buildEnabled: features.ads,
    uploads: !!(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET),
    defaultSource: defaultSource(),
  });
});

export const PUT = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const s = await readJson(req, adSettingsSchema);
  await saveAdSettings(s, me._id);
  await audit(req, "admin.ad_settings_updated", { id: me._id, kind: "admin" }, { enabled: s.enabled, showToMembers: s.showToMembers });
  return ok({ message: "Settings saved." });
});
