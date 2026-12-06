import type { Metadata } from "next";
import Link from "next/link";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { articleLd, breadcrumbLd } from "@/components/seo/schema";
import { AdSlot } from "@/components/ads/AdSlot";

const PATH = "/guides/full-and-half-mistakes-typing-test";
export const metadata: Metadata = {
  title: "Full and Half Mistakes in Typing Tests — How SSC & RRB Count Them",
  description: "What counts as a full mistake and a half mistake in government typing tests, how net WPM is calculated, with a worked example and the AIIMS stroke-penalty variant.",
  alternates: { canonical: PATH },
};

export default function MistakesGuide() {
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <nav className="th-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/guides">Guides</Link> / <span>Full and half mistakes</span></nav>
      <h1>Full and half mistakes in typing tests</h1>
      <p className="th-answer">
        <strong>A full mistake costs 1 word; a half mistake costs ½ word.</strong> Net WPM = (words typed − mistakes) ÷ minutes. Missing, extra and wrong words are full; one-letter slips, capitalisation and punctuation are half.
      </p>
      <h2>What counts as a full mistake</h2>
      <ul>
        <li>A word you skipped (omission).</li>
        <li>A word you typed that is not in the passage (extra).</li>
        <li>A word replaced by a different word (wrong).</li>
      </ul>
      <h2>What counts as a half mistake</h2>
      <ul>
        <li>A single-letter spelling slip inside a word.</li>
        <li>Wrong capitalisation.</li>
        <li>Wrong or missing punctuation, or wrong spacing around it.</li>
      </ul>
      <h2>Worked example</h2>
      <p>You type 350 words in 10 minutes with 4 full and 6 half mistakes. Mistakes = 4 + 6 × ½ = 7. Net speed = (350 − 7) ÷ 10 = 34.3 WPM. Error rate = 7 ÷ 350 = 2%. Try your own numbers in the <Link href="/tools/net-speed-calculator">net speed calculator</Link>.</p>
      <h2>Other models</h2>
      <ul>
        <li><strong>Stroke penalty (AIIMS-style):</strong> each total mistake (full + ½ × half) costs 50 key strokes; net WPM = (strokes − penalty) ÷ 5 ÷ minutes.</li>
        <li><strong>Character-based:</strong> speed is counted in characters (5 = 1 word) with wrong and extra characters subtracted.</li>
        <li><strong>Gross only:</strong> every typed character counts.</li>
      </ul>
      <h2>Why it matters</h2>
      <p>Most candidates lose the test on mistake limits, not raw speed. After every test we show a word-by-word review (red = full, amber = half) so you see exactly which words cost you. Practise with the real rules on the <Link href="/exams">exam pages</Link>, and check the required speeds in <Link href="/guides/typing-speed-required-for-government-jobs">typing speed required for government jobs</Link>.</p>
      <p className="th-faint">Each exam page states its own rule; confirm the official notice for your cycle. Last updated {CONTENT_UPDATED.guides}.</p>
      <JsonLd data={[breadcrumbLd([{ name: "Guides", path: "/guides" }, { name: "Full and half mistakes", path: PATH }]), articleLd({ headline: "Full and half mistakes in typing tests", path: PATH, description: "How full and half mistakes are counted.", datePublished: "2026-11-30", dateModified: CONTENT_UPDATED.guides })]} />
      <AdSlot id="guides.article" />
    </div>
  );
}
