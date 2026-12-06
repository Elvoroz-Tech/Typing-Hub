import type { Metadata } from "next";
import { HindiKeyboardClient } from "@/components/hindi/HindiKeyboardClient";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Hindi Keyboard Online (No Install) — Remington GAIL, Inscript, Kruti Dev + Kruti to Unicode Converter",
  description: "Type Hindi online without installing anything: Remington GAIL, Inscript (Mangal) and Kruti Dev layouts with key charts, a practice pad and a free Kruti Dev to Unicode converter. Works on cyber-café and office computers.",
  alternates: { canonical: "/hindi-keyboard" },
};

export default function HindiKeyboardPage() {
  return (
    <div className="th-container th-page">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "Hindi keyboard (no install)", url: absoluteUrl("/hindi-keyboard"), applicationCategory: "UtilitiesApplication", inLanguage: ["hi-IN", "en-IN"], offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } }} />
      <h1>Hindi keyboard · हिंदी कीबोर्ड</h1>
      <p className="th-muted" style={{ maxWidth: "66ch" }}>
        Remington GAIL, Inscript and Kruti Dev — right in your browser. No software, no admin rights. · बिना कुछ इंस्टॉल किए सीधे ब्राउज़र में।
      </p>
      <HindiKeyboardClient />
      <AdSlot id="tools.page" />
    </div>
  );
}
