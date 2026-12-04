import type { NextRequest } from "next/server";
import { z } from "zod";
import { route, readJson, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { requireFreshCode, notifyAdmins, adminLabel } from "@/lib/server/adminSecurity";
import { runStoreSetup, storeStatus } from "@/lib/server/store";

/** Store checklist: plans, add-ons, premium passages, starter codes, what is still missing. */
export const GET = route(async () => {
  await requireAdmin();
  return ok({ ...(await storeStatus()) });
});

/** Create whatever is missing (safe to repeat). Fresh 2FA code; every admin gets an email. */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  const { code } = await readJson(req, z.object({ code: z.string().trim().regex(/^\d{6}$/).optional() }));
  await requireFreshCode(req, me, code, "store_setup");
  const { steps, status } = await runStoreSetup(me._id);
  await audit(req, "store.setup", { id: me._id, kind: "admin" }, { steps: steps.map((s) => `${s.step}: ${s.result}`) });
  if (steps.some((s) => s.result === "done" || s.result === "warning")) {
    await notifyAdmins("Store set-up run", [`By: ${adminLabel(me)}`, ...steps.map((s) => `${s.step}: ${s.result} — ${s.detail}`)]);
  }
  const failed = steps.some((s) => s.result === "failed");
  return ok({ message: failed ? "Set-up finished with errors." : "Store set-up finished.", steps, status });
});
