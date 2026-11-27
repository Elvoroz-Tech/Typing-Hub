import type { Metadata } from "next";
import { AnalyticsClient } from "@/components/user/AnalyticsClient";

export const metadata: Metadata = { title: "My progress", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="th-container th-dash">
      <div className="th-dash-head"><h1>My progress</h1></div>
      <AnalyticsClient />
    </div>
  );
}
