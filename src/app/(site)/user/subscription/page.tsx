import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { features } from "@/config/site";
import { SubscriptionClient } from "@/components/user/SubscriptionClient";

export const metadata: Metadata = { title: "Plans", robots: { index: false, follow: false } };

export default function Page() {
  // Paid plans are switched off (NEXT_PUBLIC_ENABLE_PAID_PLANS) → this page doesn't exist.
  if (!features.paidPlans) notFound();
  return (
    <div className="th-container th-dash">
      <div className="th-dash-head"><h1>Plans</h1></div>
      <p className="th-muted">Every test, exam preset and game stays free. Pro removes ads and adds deeper analytics.</p>
      <Suspense><SubscriptionClient /></Suspense>
    </div>
  );
}
