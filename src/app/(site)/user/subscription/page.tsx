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
    <div className="th-container tp-page">
      <header className="tp-hero">
        <p className="tp-eyebrow">Plans &amp; pricing</p>
        <h1>Practise free. Go Pro for zero distractions.</h1>
        <p className="tp-lead">Every test, exam preset and game stays free. Pro removes ads; add-ons give you extra practice when you need it.</p>
      </header>
      <Suspense fallback={<div className="tp-skeleton" aria-busy="true" aria-label="Loading plans"><div /><div /></div>}>
        <SubscriptionClient />
      </Suspense>
    </div>
  );
}
