import type { Metadata } from "next";
import { Suspense } from "react";
import { DrillsClient } from "@/components/drills/DrillsClient";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Finger Drills — Home Row, Number Row, Hindi Inscript & Weak Keys",
  description: "Short, focused typing drills with a live finger guide: home row, top and bottom rows, each hand, numbers, symbols, capitals and Hindi Inscript rows — plus a drill built from your own weak keys.",
  alternates: { canonical: "/drills" },
};

export default function DrillsPage() {
  return (
    <div className="th-container th-page">
      <h1>Finger drills</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>
        Two-minute drills that build the finger memory exams demand. Strict mode won’t move on until you press the right key — the fastest way to fix a bad habit.
      </p>
      <AdSlot id="drills.top" />
      <Suspense fallback={<div className="th-test-skel" />}>
        <DrillsClient />
      </Suspense>
    </div>
  );
}
