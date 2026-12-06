import type { Metadata } from "next";
import Link from "next/link";
import { EXAMS } from "@/data/exams";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, webAppLd } from "@/components/seo/schema";
import { NetSpeedCalculator } from "@/components/tools/NetSpeedCalculator";
import { AdSlot } from "@/components/ads/AdSlot";

const PATH = "/tools/net-speed-calculator";
export const metadata: Metadata = {
  title: "Net Typing Speed Calculator — Full & Half Mistakes (SSC Style)",
  description: "Work out your net WPM the way SSC, RRB and High Court typing tests do: gross words minus full and half mistakes, divided by minutes. Free, with exam comparison.",
  alternates: { canonical: PATH },
};

export default function NetSpeedCalculatorPage() {
  const exams = EXAMS.filter((e) => e.metric === "wpm" && e.errorModel === "ssc-word" && e.category !== "practice").map((e) => ({
    slug: e.slug, shortName: e.shortName, english: e.languages.english?.wpm, hindi: e.languages.hindi?.wpm, model: e.errorModel,
  }));
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <nav className="th-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/tools">Tools</Link> / <span>Net speed calculator</span></nav>
      <h1>Net typing speed calculator</h1>
      <p className="th-answer">
        <strong>Net WPM = (words typed − mistakes) ÷ minutes</strong>, where a full mistake counts 1 and a half mistake counts ½. Enter your result below to see your net speed and compare it with an exam.
      </p>
      <NetSpeedCalculator exams={exams} />
      <h2>How the calculation works</h2>
      <ol>
        <li><strong>Gross words</strong> = every character typed ÷ 5 (a “word” is five key depressions, spaces included).</li>
        <li><strong>Mistakes</strong> = full mistakes + ½ × half mistakes. A missing, extra or wrong word is full; a one-letter slip, capitalisation or punctuation error is half.</li>
        <li><strong>Net WPM</strong> = (gross words − mistakes) ÷ minutes.</li>
      </ol>
      <h3>Worked example</h3>
      <p>350 words in 10 minutes with 4 full and 6 half mistakes: mistakes = 4 + 3 = 7, net = (350 − 7) ÷ 10 = <strong>34.3 WPM</strong>, error rate 2.0%. That clears a 30 WPM requirement but is just short of 35 WPM, the usual SSC CHSL English figure.</p>
      <h2>Not every exam uses this model</h2>
      <p>AIIMS-style tests charge a 50-keystroke penalty per mistake, and some tests count characters or gross speed only. The calculator above covers the word-mistake model used by SSC, RRB and most courts; each <Link href="/exams">exam page</Link> states its own rule. Read <Link href="/guides/full-and-half-mistakes-typing-test">how full and half mistakes are counted</Link> for the details, or convert key depressions with the <Link href="/tools/kdph-wpm-converter">KDPH ⇄ WPM converter</Link>.</p>
      <p className="th-faint">Practice presets only — confirm speed and mistake limits in your official notification. Last updated {CONTENT_UPDATED.tools}.</p>
      <JsonLd data={[breadcrumbLd([{ name: "Tools", path: "/tools" }, { name: "Net speed calculator", path: PATH }]), webAppLd({ name: "Net typing speed calculator", path: PATH, description: "Net WPM from gross words, full and half mistakes and minutes." })]} />
      <AdSlot id="tools.page" />
    </div>
  );
}
