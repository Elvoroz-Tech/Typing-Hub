import { route, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { assertPaidPlans, isPro, paymentProvider } from "@/lib/server/billing";

export const GET = route(async () => {
  assertPaidPlans();
  const u = await requireUser();
  return ok({
    plan: u.subscription?.plan || "free",
    status: u.subscription?.status || "none",
    currentPeriodEnd: u.subscription?.currentPeriodEnd || null,
    cancelAtPeriodEnd: !!u.subscription?.cancelAtPeriodEnd,
    provider: u.subscription?.provider || paymentProvider(),
    isPro: isPro(u),
  });
});
