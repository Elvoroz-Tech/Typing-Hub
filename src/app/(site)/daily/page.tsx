import type { Metadata } from "next";
import { DailyClient } from "@/components/drills/DailyClient";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Daily Typing Challenge — One New Passage Every Day",
  description: "The same exam-style passage for everyone, every day. Keep your streak alive, beat yesterday's speed and practice English or Hindi.",
  alternates: { canonical: "/daily" },
};

export default function DailyPage() {
  return (
    <div className="th-container th-page">
      <DailyClient />
      <AdSlot id="daily.bottom" />
    </div>
  );
}
