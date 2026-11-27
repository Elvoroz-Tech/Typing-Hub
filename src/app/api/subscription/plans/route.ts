import { route, ok } from "@/lib/server/http";
import { assertPaidPlans, PLANS, paymentProvider } from "@/lib/server/billing";

export const GET = route(async () => {
  assertPaidPlans();
  return ok({ plans: Object.values(PLANS), provider: paymentProvider() });
});
