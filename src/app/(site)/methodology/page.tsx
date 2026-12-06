import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { EXAMS } from "@/data/exams";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd } from "@/components/seo/schema";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "How We Check Typing Exam Rules — Sources & Review Dates",
  description: `How ${siteConfig.name} builds and reviews its exam typing presets: what counts as official, reported or practice, when pages are reviewed and how to report a wrong rule.`,
  alternates: { canonical: "/methodology" },
};

export default function MethodologyPage() {
  const count = (s: string) => EXAMS.filter((e) => e.source === s).length;
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>How we check typing exam rules</h1>
      <p className="th-answer">Every exam page is a <strong>practice preset</strong>. Each carries a source badge and a “last reviewed” date, and we always ask you to confirm the figures in your own notification.</p>
      <h2>Source levels</h2>
      <ul>
        <li><strong>Based on official notice</strong> ({count("official")} presets) — speed, duration and rules taken from a recruiting body’s notice or published scheme.</li>
        <li><strong>Commonly reported rules</strong> ({count("reported")} presets) — consistent across several preparation sources, but not confirmed from a notice we hold.</li>
        <li><strong>Practice preset</strong> ({count("practice")} presets) — our own generic presets, not tied to a real recruitment.</li>
      </ul>
      <h2>Review dates</h2>
      <p>The “preset last reviewed” date on an exam page changes only when we re-check that preset against its source. The catalogue was last reviewed on {CONTENT_UPDATED.examsReviewed}. Research notes for every exam are in our public catalogue documentation.</p>
      <h2>How scoring is implemented</h2>
      <p>Scoring follows the exam’s mistake model — full/half mistakes, stroke penalty, character-based or gross-only. See <Link href="/guides/full-and-half-mistakes-typing-test">full and half mistakes explained</Link>.</p>
      <h2>Report a wrong or outdated rule</h2>
      <p>If a notice has changed, <Link href="/contact-us">contact us</Link> or write to <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a> with the exam and a link to the notice. We correct the preset and update its review date.</p>
      <p className="th-faint">Published by <a href={siteConfig.publisher.url} rel="noopener">{siteConfig.publisher.name}</a>. Not an official government site.</p>
      <JsonLd data={breadcrumbLd([{ name: "How we check rules", path: "/methodology" }])} />
      <AdSlot id="guides.article" />
    </div>
  );
}
