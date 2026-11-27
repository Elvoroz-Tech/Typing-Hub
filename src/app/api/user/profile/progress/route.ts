import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { recordResult } from "@/lib/server/results";
import { plausible } from "@/lib/shared/scoring";
import { testResultSchema } from "@/lib/shared/validators";
import { User, publicUser } from "@/models/User";

/** Import results a guest made before signing in (max 50, each validated). */
const schema = z.object({ results: z.array(testResultSchema).max(50) });

export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce({ name: "import", limit: 3, windowSec: 3600 }, String(me._id));
  const { results } = await readJson(req, schema);
  await connectDB();
  let imported = 0;
  for (const r of results) {
    if (!plausible(r)) continue;
    await recordResult(me._id, r);
    imported++;
  }
  const u = await User().findById(me._id).lean();
  return ok({ imported, user: publicUser(u!) });
});
