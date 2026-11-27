import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { features } from "@/config/site";
import { InstituteClient } from "@/components/institutes/InstituteClient";

export const metadata: Metadata = {
  title: "For Coaching Institutes — Batches, Assigned Typing Tests & Results",
  description: "Create a batch, share a join code, assign government-exam typing tests and see every student's best result.",
  alternates: { canonical: "/institute" },
};

export default function InstitutePage() {
  if (!features.institutes) notFound();
  return (
    <div className="th-container th-page">
      <h1>Coaching institutes · कोचिंग संस्थान</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>Teachers create batches and assign tests; students join with a code. · शिक्षक बैच बनाकर टेस्ट देते हैं; विद्यार्थी कोड से जुड़ते हैं।</p>
      <InstituteClient />
    </div>
  );
}
