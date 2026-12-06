import type { Metadata } from "next";
import { StudyPlan } from "@/components/tools/StudyPlan";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Typing Test Study Plan — Day-by-Day Plan to Your Exam Date (SSC, RRB, Courts, CPCT)",
  description: "Free day-by-day typing preparation plan for your exam date: accuracy, speed, stamina and full mock phases sized to the minutes you have each day. Updates automatically from your results.",
  alternates: { canonical: "/study-plan" },
};

export default function StudyPlanPage() {
  return (
    <div className="th-container th-page">
      <h1>Study plan · पढ़ाई योजना</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>Tell us your exam and date — get a simple daily plan. · अपनी परीक्षा और तिथि बताएँ — रोज़ की आसान योजना पाएँ।</p>
      <StudyPlan />
      <AdSlot id="tools.page" />
    </div>
  );
}
