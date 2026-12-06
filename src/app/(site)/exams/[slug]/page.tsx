import type { Metadata } from "next";
import Link from "next/link";
import { LANG_INFO } from "@/lib/shared/languages";
import { notFound } from "next/navigation";
import { EXAMS, examBySlug, examHeadline, examLanguages, EXAM_CATEGORIES } from "@/data/exams";
import { ExamRunner } from "@/components/exams/ExamRunner";
import { Leaderboard } from "@/components/exams/Leaderboard";
import { ExamCard } from "@/components/exams/ExamCatalog";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig, absoluteUrl } from "@/config/site";
import { CONTENT_UPDATED } from "@/data/contentDates";
import { breadcrumbLd, webAppLd } from "@/components/seo/schema";
import { AdSlot } from "@/components/ads/AdSlot";

export const dynamicParams = false;
export function generateStaticParams() {
  return EXAMS.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = examBySlug((await params).slug);
  if (!e) return {};
  const head = examHeadline(e);
  return {
    title: `${e.shortName} Typing Test — Free Online Practice (${head})`,
    description: `Free ${e.name} practice with the real rules: ${head}. ${e.sourceNote} Scored with the ${e.errorModel === "aiims-penalty" ? "stroke-penalty" : "full/half mistake"} model, with pass/fail and word-by-word review.`,
    alternates: { canonical: `/exams/${e.slug}` },
    openGraph: { title: `${e.shortName} Typing Test | ${siteConfig.name}`, description: `${head}. Practice free with exam-style scoring.`, url: absoluteUrl(`/exams/${e.slug}`) },
  };
}

const MODEL_TEXT = {
  "ssc-word": "Full mistake (missing, extra or wrong word) = 1 word deducted; half mistake (spelling slip, capitalisation, punctuation/spacing) = ½ word. Net WPM = (words typed − mistakes) ÷ minutes.",
  "aiims-penalty": "Each total mistake (full + ½ × half) costs 50 key strokes. Net WPM = (strokes − penalty) ÷ 5 ÷ minutes.",
  "char-net": "Speed is counted in characters (5 characters = 1 word); wrong and extra characters are subtracted to get net speed.",
  "gross-only": "Gross speed only — every typed character counts.",
} as const;

const MODEL_SHORT = {
  "ssc-word": "mistakes are counted as full (1 word) and half (½ word) errors.",
  "aiims-penalty": "each mistake costs a 50-keystroke penalty.",
  "char-net": "speed is counted in characters, with wrong and extra characters subtracted.",
  "gross-only": "only gross speed is counted.",
} as const;

export default async function ExamPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = examBySlug((await params).slug);
  if (!e) notFound();
  const cat = EXAM_CATEGORIES.find((c) => c.id === e.category)!;
  const langs = examLanguages(e);
  const related = EXAMS.filter((x) => x.category === e.category && x.id !== e.id).slice(0, 4);
  const head = examHeadline(e);
  const reviewed = e.verifiedAt ?? CONTENT_UPDATED.examsReviewed;

  return (
    <div className="th-container th-exam">
      <nav className="th-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/exams">Exams</Link> / <Link href={`/exams?category=${e.category}`}>{cat.label}</Link> / <span>{e.shortName}</span>
      </nav>
      <header className="th-exam-head">
        <h1>{e.name}</h1>
        <div className="th-exam-meta">
          <span className={`th-badge th-badge-${e.source}`}>
            {e.source === "official" ? "Based on official notice" : e.source === "reported" ? "Commonly reported rules" : "Practice preset"}
          </span>
          <span className="th-badge">{e.nature === "merit" ? "Marks count towards merit" : "Qualifying test"}</span>
          {e.region && <span className="th-badge">{e.region}</span>}
        </div>
        <p className="th-muted">{e.sourceNote}</p>
        <p className="th-answer" data-testid="exam-answer">
          <strong>Quick answer:</strong> the {e.shortName} typing test needs {head}. Backspace is {e.backspace ? "allowed" : "not allowed"}; {MODEL_SHORT[e.errorModel]}
          {e.nature === "qualifying" ? " It is a qualifying test." : " Its marks count towards merit."}
        </p>
        <p className="th-faint th-verified">
          Preset last reviewed: <time dateTime={reviewed}>{new Date(reviewed).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time>
          {e.sourceUrl && <> · <a href={e.sourceUrl} rel="noopener nofollow">Official notice</a></>} · <Link href="/methodology">How we check rules</Link>. Rules change between notifications — confirm yours.
        </p>
      </header>

      <dl className="th-exam-facts">
        {langs.map((l) => (
          <div className="th-exam-fact" key={l}>
            <dt>{LANG_INFO[l].label}</dt>
            <dd>{e.languages[l]!.wpm} WPM · {Math.round(e.languages[l]!.durationSec / 60)} min</dd>
          </div>
        ))}
        <div className="th-exam-fact">
          <dt>Languages</dt>
          <dd>{e.languageMode === "both" && langs.length > 1 ? "Both required" : langs.length > 1 ? "Choose one" : `${LANG_INFO[langs[0]!].label} only`}</dd>
        </div>
        <div className="th-exam-fact">
          <dt>Mistakes allowed</dt>
          <dd>
            {e.allowanceByCategory && new Set(Object.values(e.allowanceByCategory)).size > 1
              ? `UR/EWS ${e.allowanceByCategory.UR}% · others ${e.allowanceByCategory.OBC}%`
              : e.errorAllowancePct != null ? `Up to ${e.errorAllowancePct}%` : e.minAccuracy ? `${e.minAccuracy}% accuracy` : "Check notice"}
          </dd>
        </div>
        <div className="th-exam-fact">
          <dt>Backspace</dt>
          <dd>{e.backspace ? "Allowed" : "Not allowed"}</dd>
        </div>
        {e.metric !== "wpm" && (
          <div className="th-exam-fact">
            <dt>Key depressions</dt>
            <dd>{e.kdph ? `${e.kdph.toLocaleString("en-IN")} per hour` : `${e.keyDepressions?.toLocaleString("en-IN")} in total`}</dd>
          </div>
        )}
      </dl>

      <ExamRunner examId={e.id} />

      <div className="th-exam-cols">
        <article className="th-prose">
          <h2>How {e.shortName} typing is scored</h2>
          <p>{MODEL_TEXT[e.errorModel]}</p>
          <h3>Posts that need this test</h3>
          <ul>{e.posts.map((p) => <li key={p}>{p}</li>)}</ul>
          {e.hindiLayouts && e.languages.hindi && (
            <>
              <h3>Hindi keyboard</h3>
              <p>
                {e.hindiLayouts.length > 1
                  ? "Both Inscript (Mangal / Unicode) and Remington (Kruti Dev) are usually allowed — pick the one you already know and don't switch close to the exam."
                  : e.hindiLayouts[0] === "inscript"
                    ? "Hindi is typed on Inscript with the Mangal (Unicode) font. Remington is not offered."
                    : "Hindi is typed in Kruti Dev, which uses the Remington layout."}{" "}
                <Link href="/guides/hindi-typing">Read the Hindi typing guide</Link> or <Link href="/hindi-keyboard">type Hindi here without installing anything</Link>.
              </p>
            </>
          )}
          {e.categoryNote && (
            <>
              <h3>Mistake limits by category</h3>
              <p>{e.categoryNote}</p>
            </>
          )}
          <h3>Preparation tips</h3>
          <ul>{e.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          <h3>Exam-day tools</h3>
          <ul>
            <li><Link href="/keyboard-check">Check the keyboard for keys that type twice or don&apos;t work</Link></li>
            {e.metric !== "wpm" && <li><Link href="/10-key-test">Practice the number pad (10-key test)</Link> and <Link href="/for/data-entry">data-entry passages</Link></li>}
            {e.category === "court" && <li><Link href="/for/lawyers">Practice court and legal language</Link></li>}
            {e.id.includes("steno") && <li><Link href="/steno">Free steno dictation and transcription</Link></li>}
            {e.id === "delhi_police_hcm" && <li>Delhi Police types from a printed sheet — use Paper mode above to practice off-screen.</li>}
            <li><Link href="/study-plan">Make a day-by-day study plan to your exam date</Link></li>
          </ul>
          <p className="th-faint">
            These figures are a practice preset. Recruiting bodies change speed, duration and mistake rules between notifications — confirm everything in the official notice for your cycle.
          </p>
        </article>
        <aside className="th-exam-aside">
          <Leaderboard examId={e.id} languages={langs} />
          {related.length > 0 && (
            <div className="th-panel">
              <h3>Related tests</h3>
              <ul className="th-examgrid" style={{ gridTemplateColumns: "1fr" }}>
                {related.map((r) => <li key={r.id}><ExamCard e={r} /></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: `${e.name} — free practice`,
            url: absoluteUrl(`/exams/${e.slug}`),
            inLanguage: "en-IN",
            dateModified: reviewed,
            about: { "@type": "Thing", name: `${e.name} typing skill test` },
            isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
            ...(e.sourceUrl ? { citation: [{ "@type": "CreativeWork", name: `${e.body} notice`, url: e.sourceUrl }] } : {}),
          },
          webAppLd({
            name: `${e.shortName} typing test practice`,
            path: `/exams/${e.slug}`,
            description: `Free ${e.name} practice: ${head}.`,
            inLanguage: langs.map((l) => LANG_INFO[l].bcp47),
          }),
          breadcrumbLd([{ name: "Exams", path: "/exams" }, { name: e.shortName, path: `/exams/${e.slug}` }]),
        ]}
      />
      <AdSlot id="exam.page" />
    </div>
  );
}
