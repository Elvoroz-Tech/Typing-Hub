import type { Metadata } from "next";
import Link from "next/link";
import { EXAMS } from "@/data/exams";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbLd, webAppLd } from "@/components/seo/schema";
import { KdphConverter } from "@/components/tools/KdphConverter";
import { AdSlot } from "@/components/ads/AdSlot";

const PATH = "/tools/kdph-wpm-converter";
export const metadata: Metadata = {
  title: "KDPH to WPM Converter — 8000 KDPH, 10000 KDPH Typing Speed",
  description: "Convert key depressions per hour (KDPH) to words per minute and back. Data-entry exams quote KDPH; typing tests quote WPM. 5 key depressions = 1 word.",
  alternates: { canonical: PATH },
};

export default function KdphPage() {
  const kdphExams = EXAMS.filter((e) => e.kdph);
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <nav className="th-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/tools">Tools</Link> / <span>KDPH ⇄ WPM</span></nav>
      <h1>KDPH to WPM converter</h1>
      <p className="th-answer"><strong>WPM = KDPH ÷ 300</strong> (5 key depressions per word × 60 minutes). So 8,000 KDPH ≈ 26.7 WPM and 10,000 KDPH ≈ 33.3 WPM.</p>
      <KdphConverter />
      <h2>Exams that quote KDPH</h2>
      {kdphExams.length > 0 ? (
        <table>
          <thead><tr><th>Exam</th><th>KDPH</th><th>≈ WPM</th></tr></thead>
          <tbody>{kdphExams.map((e) => <tr key={e.id}><td><Link href={`/exams/${e.slug}`}>{e.shortName}</Link></td><td>{e.kdph!.toLocaleString("en-IN")}</td><td>{(e.kdph! / 300).toFixed(1)}</td></tr>)}</tbody>
        </table>
      ) : <p>See the data-entry exam pages for current KDPH figures.</p>}
      <p>Key depressions count every key press, including Shift, Space and Enter, which is why KDPH figures look large. Practise numbers with the <Link href="/10-key-test">10-key test</Link>, and see the <Link href="/for/data-entry">data-entry passages</Link>.</p>
      <p className="th-faint">The 5-per-word rule is the standard convention; a notice that defines key depressions differently overrides it. Last updated {CONTENT_UPDATED.tools}.</p>
      <JsonLd data={[breadcrumbLd([{ name: "Tools", path: "/tools" }, { name: "KDPH to WPM converter", path: PATH }]), webAppLd({ name: "KDPH to WPM converter", path: PATH, description: "Convert key depressions per hour to words per minute." })]} />
      <AdSlot id="tools.page" />
    </div>
  );
}
