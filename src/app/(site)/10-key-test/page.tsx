import type { Metadata } from "next";
import { TenKeyTest } from "@/components/tools/TenKeyTest";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "10-Key Typing Test (Numpad) — Keystrokes per Hour (KPH) for Data Entry",
  description: "Free 10-key numeric keypad test: whole numbers, decimals, invoice amounts, operators and Indian number format. Get net KPH, error rate and whether you really used the numpad.",
  alternates: { canonical: "/10-key-test" },
};

export default function TenKeyPage() {
  return (
    <div className="th-container th-page">
      <h1>10-key numpad test · नमपैड टेस्ट</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>Measure your numeric keypad speed in keystrokes per hour (KPH). · नमपैड की गति प्रति घंटा कुंजियों (KPH) में मापें।</p>
      <TenKeyTest />
      <AdSlot id="tools.page" />
    </div>
  );
}
