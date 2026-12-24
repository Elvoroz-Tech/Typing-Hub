import { GAMES } from "@/data/games";
import type { Metadata } from "next";
import Link from "next/link";
import { TypingTest } from "@/components/typing/TypingTest";
import { JsonLd } from "@/components/seo/JsonLd";
import { EXAMS, examHeadline } from "@/data/exams";
import { siteConfig } from "@/config/site";
import { Tx } from "@/components/ui/Tx";
import { ToolsGrid } from "@/components/tools/ToolsGrid";
import { webAppLd } from "@/components/seo/schema";
import { AdSlot } from "@/components/ads/AdSlot";

// Canonical + search-box discovery live here (not in the root layout) so a page that forgets
// its own canonical can never silently canonicalise to the home page.
export const metadata: Metadata = {
  alternates: { canonical: "/", types: { "application/opensearchdescription+xml": "/opensearch.xml" } },
};

const FAQ = [
  {
    q: "How is typing speed calculated in government exams?",
    a: "Most central exams (SSC, EPFO, KVS, CSIR) count 5 key depressions as one word and deduct mistakes: a missing, extra or wrong word is a full mistake, while spelling, capitalisation and punctuation slips are half mistakes. Net speed = (words typed − mistakes) ÷ minutes. Every exam page here uses that exam's own model.",
  },
  {
    q: "What typing speed do I need for SSC CHSL?",
    a: "35 words per minute in English or 30 in Hindi, in a 10-minute test. RRB NTPC needs 30 / 25, and most High Courts ask for 30–40 in English.",
  },
  {
    q: "Can I practice Hindi typing here?",
    a: "Yes. Switch the language to हिंदी and type with your computer's Hindi keyboard (Inscript with Mangal/Unicode, or Remington with Kruti Dev). The finger guide shows the Inscript layout.",
  },
  {
    q: "Is it free?",
    a: `Yes — every test, exam preset, drill and game on ${siteConfig.name} is free. An account is optional and only needed to keep your history across devices.`,
  },
];

export default function HomePage() {
  const popular = EXAMS.filter((e) => e.popular);
  return (
    <div className="th-container th-home">
      <section className="th-home-intro" aria-labelledby="th-home-title">
        <h1 id="th-home-title"><Tx en="Practice for the typing test you’re actually sitting." hi="उसी टाइपिंग परीक्षा का अभ्यास करें जो आप देने वाले हैं।" /></h1>
        <p className="th-home-lede">
          <Tx en="Free typing practice in English and हिंदी with real exam rules, a live finger guide, and results scored the way SSC, RRB and the courts score them." hi="अंग्रेज़ी और हिंदी में मुफ़्त टाइपिंग अभ्यास — असली परीक्षा नियम, उँगली गाइड, और SSC, RRB व न्यायालयों जैसी जाँच।" />
        </p>
        <nav className="th-home-exams" aria-label="Popular exam tests">
          {popular.map((e) => (
            <Link key={e.id} href={`/exams/${e.slug}`} className="th-chip">
              {e.shortName}
            </Link>
          ))}
          <Link href="/exams" className="th-chip th-chip-more">
            <Tx en={`All ${EXAMS.length} exams`} hi={`सभी ${EXAMS.length} परीक्षाएँ`} />
          </Link>
        </nav>
      </section>

      <TypingTest />

      <AdSlot id="home.after-test" />
      <section className="th-home-section" aria-labelledby="th-home-exams-title">
        <div className="th-home-section-head">
          <h2 id="th-home-exams-title"><Tx en="Choose your exam" hi="अपनी परीक्षा चुनें" /></h2>
          <Link href="/exams"><Tx en="See every exam" hi="सभी परीक्षाएँ देखें" /></Link>
        </div>
        <ul className="th-examgrid">
          {popular.map((e) => (
            <li key={e.id}>
              <Link href={`/exams/${e.slug}`} className="th-examcard">
                <span className="th-examcard-body">{e.body}</span>
                <strong className="th-examcard-name">{e.shortName}</strong>
                <span className="th-examcard-rule">{examHeadline(e)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="th-home-section" aria-labelledby="th-home-tools-title">
        <div className="th-home-section-head">
          <h2 id="th-home-tools-title"><Tx en="Free tools for exam day" hi="परीक्षा के दिन के लिए मुफ़्त टूल" /></h2>
          <Link href="/tools"><Tx en="All tools" hi="सभी टूल" /></Link>
        </div>
        <ToolsGrid />
      </section>

      <AdSlot id="home.mid" />
      <section className="th-home-section th-home-how" aria-labelledby="th-home-how-title">
        <h2 id="th-home-how-title"><Tx en="What makes this practice different" hi="यह अभ्यास अलग क्यों है" /></h2>
        <div className="th-home-how-grid">
          <div>
            <h3>Scored like the real exam</h3>
            <p>Full and half mistakes, net WPM, key depressions per hour and pass/fail against your exam’s exact speed and error limit — with a word-by-word review of what cost you marks.</p>
          </div>
          <div>
            <h3>A finger guide that moves</h3>
            <p>The right finger lights up and reaches for the next key, Shift shows on the opposite hand, and keys you miss flash so you notice the habit. Works for Hindi Inscript too.</p>
          </div>
          <div>
            <h3>Hindi that renders properly</h3>
            <p>Devanagari is highlighted word by word so matras and conjuncts never break apart, and your system’s Inscript or Remington keyboard works as is.</p>
          </div>
          <div>
            <h3>Practice that doesn’t feel like homework</h3>
            <p>{GAMES.length} typing games: 3D story adventures with chapters and choices, zombie nights, races and duels. Many can load any exam’s vocabulary and target speed.</p>
          </div>
        </div>
      </section>

      <AdSlot id="home.bottom" />
      <section className="th-home-section" aria-labelledby="th-home-faq-title">
        <h2 id="th-home-faq-title">Common questions</h2>
        <div className="th-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <JsonLd
        data={[
          webAppLd({
            name: `${siteConfig.name} — free typing test`,
            path: "/",
            description: "Free typing speed test and government-exam typing practice in English and Hindi.",
            inLanguage: ["en-IN", "hi-IN"],
          }),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          },
        ]}
      />
    </div>
  );
}
