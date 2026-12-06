import type { Metadata } from "next";
import Link from "next/link";
import { EXAMS } from "@/data/exams";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, webAppLd } from "@/components/seo/schema";
import { ExamSpeedFinder } from "@/components/tools/ExamSpeedFinder";
import { AdSlot } from "@/components/ads/AdSlot";

const PATH = "/tools/exam-speed-finder";
export const metadata: Metadata = {
  title: "Which Typing Tests Can I Pass at My Speed? — Exam Speed Finder",
  description: "Enter your net WPM in English and Hindi and see which government typing tests (SSC, RRB, High Court, state) your speed already meets, and which are within 5 WPM.",
  alternates: { canonical: PATH },
};

export default function ExamSpeedFinderPage() {
  const rows = EXAMS.filter((e) => e.metric === "wpm" && e.category !== "practice").map((e) => ({
    slug: e.slug, shortName: e.shortName, body: e.body, english: e.languages.english?.wpm, hindi: e.languages.hindi?.wpm, mode: e.languageMode,
  }));
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <nav className="th-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/tools">Tools</Link> / <span>Exam speed finder</span></nav>
      <h1>Which typing tests can I pass at my speed?</h1>
      <p className="th-answer"><strong>Type your net WPM</strong> to list every exam preset whose required speed you already meet. For exams that need both English and Hindi, both speeds must be met.</p>
      <ExamSpeedFinder rows={rows} />
      <p>Prefer a full table? See <Link href="/guides/typing-speed-required-for-government-jobs">typing speed required for government jobs</Link>. Not sure of your net speed? Use the <Link href="/tools/net-speed-calculator">net speed calculator</Link>.</p>
      <p className="th-faint">Speed is only one condition — each exam also limits mistakes. Practice presets; confirm in your notification. Last updated {CONTENT_UPDATED.tools}.</p>
      <JsonLd data={[breadcrumbLd([{ name: "Tools", path: "/tools" }, { name: "Exam speed finder", path: PATH }]), webAppLd({ name: "Exam speed finder", path: PATH, description: "Find government typing tests that match your typing speed." })]} />
      <AdSlot id="tools.page" />
    </div>
  );
}
