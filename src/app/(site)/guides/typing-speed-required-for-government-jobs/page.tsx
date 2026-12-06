import type { Metadata } from "next";
import Link from "next/link";
import { EXAMS, EXAM_CATEGORIES, examHeadline } from "@/data/exams";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { JsonLd } from "@/components/seo/JsonLd";
import { articleLd, breadcrumbLd } from "@/components/seo/schema";
import { AdSlot } from "@/components/ads/AdSlot";

const PATH = "/guides/typing-speed-required-for-government-jobs";
export const metadata: Metadata = {
  title: "Typing Speed Required for Government Jobs — Every Exam Compared",
  description: `Required typing speed, duration and language for ${EXAMS.length} Indian government typing tests — SSC, RRB, High Courts, state clerks — in one table, each linked to a free practice test.`,
  alternates: { canonical: PATH },
};

export default function SpeedRequiredGuide() {
  const rows = EXAMS.filter((e) => e.category !== "practice");
  const groups = EXAM_CATEGORIES.filter((c) => c.id !== "practice").map((c) => ({ c, list: rows.filter((e) => e.category === c.id) })).filter((g) => g.list.length);
  const ssc = EXAMS.find((e) => e.id === "ssc_chsl");
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <nav className="th-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/guides">Guides</Link> / <span>Speed required</span></nav>
      <h1>Typing speed required for government jobs</h1>
      <p className="th-answer">
        <strong>Most clerical posts ask for 30–35 WPM in English or 25–30 WPM in Hindi</strong>, usually over 10 minutes{ssc ? <> — for example SSC CHSL: {examHeadline(ssc)}</> : null}. Data-entry posts quote key depressions per hour instead. The full table below is generated from the same data as our practice tests.
      </p>
      <p>Figures are practice presets built from official notices where we have them and consistent reporting otherwise (see <Link href="/methodology">how we check rules</Link>). Recruiting bodies change speed and mistake limits between notifications, so confirm yours.</p>
      {groups.map(({ c, list }) => (
        <section key={c.id}>
          <h2>{c.label}</h2>
          <table>
            <thead><tr><th>Exam</th><th>Speed &amp; duration</th><th>Backspace</th><th>Counts for merit?</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td><Link href={`/exams/${e.slug}`}>{e.shortName}</Link></td>
                  <td>{examHeadline(e)}</td>
                  <td>{e.backspace ? "Allowed" : "No"}</td>
                  <td>{e.nature === "merit" ? "Yes" : "Qualifying"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <h2>What to do next</h2>
      <ul>
        <li>Find where you stand: <Link href="/tools/exam-speed-finder">which exams can I pass at my speed?</Link></li>
        <li>Understand deductions: <Link href="/guides/full-and-half-mistakes-typing-test">full and half mistakes explained</Link></li>
        <li>Planning Hindi? Read the <Link href="/guides/hindi-typing">Hindi typing guide</Link>.</li>
      </ul>
      <p className="th-faint">Last updated {CONTENT_UPDATED.guides}.</p>
      <JsonLd data={[breadcrumbLd([{ name: "Guides", path: "/guides" }, { name: "Speed required", path: PATH }]), articleLd({ headline: "Typing speed required for government jobs", path: PATH, description: "Required typing speed per government exam.", datePublished: "2026-11-30", dateModified: CONTENT_UPDATED.guides })]} />
      <AdSlot id="guides.article" />
    </div>
  );
}
