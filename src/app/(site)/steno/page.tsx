import type { Metadata } from "next";
import { StenoClient } from "@/components/steno/StenoClient";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Free Steno Dictation Online — SSC Stenographer Grade C & D (80/100 WPM) + Transcription Test",
  description: "Free English and Hindi shorthand dictation at an exact 40–140 w.p.m., followed by a timed transcription test scored like SSC Steno Grade C and D (mistake %, full and half mistakes). No download, no fee.",
  alternates: { canonical: "/steno" },
};

export default function StenoPage() {
  return (
    <div className="th-container th-page">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "Steno dictation and transcription practice", url: absoluteUrl("/steno"), applicationCategory: "EducationalApplication", inLanguage: ["en-IN", "hi-IN"], offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } }} />
      <h1>Steno dictation · स्टेनो डिक्टेशन</h1>
      <p className="th-muted" style={{ maxWidth: "68ch" }}>
        Free dictation at the exact speed of your exam, then a timed transcription test with SSC-style scoring. · आपकी परीक्षा की सटीक गति पर मुफ़्त डिक्टेशन, फिर SSC जैसी जाँच के साथ ट्रांसक्रिप्शन टेस्ट।
      </p>
      <StenoClient />
      <AdSlot id="practice.page" />
    </div>
  );
}
