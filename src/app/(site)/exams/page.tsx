import type { Metadata } from "next";
import { Suspense } from "react";
import { ExamCatalog } from "@/components/exams/ExamCatalog";
import { UpcomingDates } from "@/components/exams/UpcomingDates";
import { EXAMS } from "@/data/exams";
import { siteConfig } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Government Exam Typing Tests — SSC, RRB, High Court, CPCT & State Exams",
  description: `Practice ${EXAMS.length} Indian government typing tests with their real speed, duration and mistake rules: SSC CHSL, CGL DEST, RRB NTPC, Supreme Court JCA, High Courts, Delhi Police, UPSSSC, MP CPCT and more — free on ${siteConfig.name}.`,
  alternates: { canonical: "/exams" },
};

export default function ExamsPage() {
  return (
    <div className="th-container th-catalog">
      <header className="th-catalog-head">
        <h1>Exam typing tests</h1>
        <p className="th-muted">
          {EXAMS.length} presets built from official notices and published rules. Pick yours to practice with the exact speed target, duration, language and mistake model.
        </p>
      </header>
      <AdSlot id="exams.top" />
      <UpcomingDates />
      <Suspense fallback={<div className="th-test-skel" />}>
        <ExamCatalog />
      </Suspense>
    </div>
  );
}
