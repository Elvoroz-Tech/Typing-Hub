import type { Metadata } from "next";
import { KeyboardCheck } from "@/components/keyboard/KeyboardCheck";
import { KeyboardGuide, KeyboardCheckHeading } from "@/components/keyboard/KeyboardGuide";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Keyboard Test Online — Check for Double-Typing, Stuck & Dead Keys Before Your Typing Exam",
  description: "Free keyboard checker for typing-test candidates: finds keys that type twice (chatter), stuck keys, dead keys, Caps Lock and wrong input language — plus what to do if the exam-centre keyboard is faulty.",
  alternates: { canonical: "/keyboard-check" },
};

export default function KeyboardCheckPage() {
  return (
    <div className="th-container th-page">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "Keyboard check", url: absoluteUrl("/keyboard-check"), applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } }} />
      <h1>Keyboard check · कीबोर्ड जाँच</h1>
      <KeyboardCheckHeading />
      <div className="th-panel">
        <KeyboardCheck />
      </div>
      <KeyboardGuide />
      <AdSlot id="tools.page" />
    </div>
  );
}
