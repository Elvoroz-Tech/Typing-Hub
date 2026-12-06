import type { Metadata } from "next";
import Link from "next/link";
import { AdSlot } from "@/components/ads/AdSlot";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd } from "@/components/seo/schema";

export const metadata: Metadata = {
  title: "Typing Test Guides — Rules, Speeds and Hindi Layouts Explained",
  description: "Plain-language guides to Indian government typing tests: how mistakes are counted, the speed each exam needs, and which Hindi keyboard to learn.",
  alternates: { canonical: "/guides" },
};

const GUIDES = [
  { href: "/guides/typing-speed-required-for-government-jobs", title: "Typing speed required for government jobs", text: "Every exam’s speed, duration and language in one table." },
  { href: "/guides/full-and-half-mistakes-typing-test", title: "Full and half mistakes explained", text: "How SSC, RRB and courts deduct marks, with a worked example." },
  { href: "/guides/hindi-typing", title: "Hindi typing for government exams", text: "Inscript or Remington, Mangal or Kruti Dev — what to learn first." },
  { href: "/methodology", title: "How we check exam rules", text: "Sources, review dates and how to report a wrong rule." },
];

export default function GuidesHub() {
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>Typing test guides</h1>
      <p>Short, sourced explanations of the rules that decide typing tests — each linked to free practice with the same rules.</p>
      <ul className="th-guide-list">
        {GUIDES.map((g) => <li key={g.href}><Link href={g.href}><strong>{g.title}</strong>{g.text}</Link></li>)}
      </ul>
      <AdSlot id="guides.list" />
      <h2>Free calculators</h2>
      <ul>
        <li><Link href="/tools/net-speed-calculator">Net typing speed calculator</Link></li>
        <li><Link href="/tools/kdph-wpm-converter">KDPH ⇄ WPM converter</Link></li>
        <li><Link href="/tools/exam-speed-finder">Which exams can I pass at my speed?</Link></li>
      </ul>
      <JsonLd data={breadcrumbLd([{ name: "Guides", path: "/guides" }])} />
    </div>
  );
}
