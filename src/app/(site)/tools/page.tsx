import type { Metadata } from "next";
import { ToolsGrid, ToolsHeading } from "@/components/tools/ToolsGrid";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Free Typing Tools — Keyboard Check, Steno Dictation, Hindi Keyboard, 10-Key Test",
  description: "Free tools for typing-test aspirants and professionals: exam-day keyboard check, steno dictation, Hindi keyboard without installing, 10-key numpad test, text expander and study planner.",
  alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
  return (
    <div className="th-container th-page">
      <ToolsHeading />
      <ToolsGrid />
      <AdSlot id="tools.hub" />
    </div>
  );
}
