import type { Metadata } from "next";
import { Suspense } from "react";
import { ReadPassage } from "@/components/read/ReadPassage";

export const metadata: Metadata = {
  title: "Read passage on phone",
  description: "Read your typing-test passage on your phone while you type on the computer (paper mode).",
  robots: { index: false, follow: false },
};

export default function ReadPage() {
  return (
    <div className="th-container th-page">
      <Suspense fallback={<div className="th-test-skel" />}>
        <ReadPassage />
      </Suspense>
    </div>
  );
}
