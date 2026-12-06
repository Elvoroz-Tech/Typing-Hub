import type { Metadata } from "next";
import { Suspense } from "react";
import { TextExpander } from "@/components/tools/TextExpander";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Text Expander Trainer — Typing Shortcuts for Doctors, Lawyers & Office Clerks",
  description: "Learn and practice text shortcuts (pt → patient, lcp → learned counsel for the petitioner, wef → with effect from). Build your own list, practice it and export it — free.",
  alternates: { canonical: "/text-expander" },
};

export default function TextExpanderPage() {
  return (
    <div className="th-container th-page">
      <h1>Text expander · टेक्स्ट एक्सपैंडर</h1>
      <p className="th-muted" style={{ maxWidth: "66ch" }}>
        Type less at work: short codes that expand into full phrases. · काम पर कम टाइप करें: छोटे कोड जो पूरे वाक्यांश बन जाते हैं।
      </p>
      <Suspense fallback={<div className="th-test-skel" />}>
        <TextExpander />
      </Suspense>
      <AdSlot id="tools.page" />
    </div>
  );
}
