import type { Metadata } from "next";
import Link from "next/link";
import { EXAMS } from "@/data/exams";
import { siteConfig } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Hindi Typing for Government Exams — Inscript vs Remington, Mangal vs Kruti Dev",
  description: "Which Hindi keyboard to learn for SSC, RRB, High Court and state exams: Inscript (Mangal/Unicode) or Remington (Kruti Dev), how to set it up on Windows, and the speeds each exam needs.",
  alternates: { canonical: "/guides/hindi-typing" },
};

export default function HindiGuide() {
  const hindiExams = EXAMS.filter((e) => e.languages.hindi && e.category !== "practice");
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>Hindi typing for government exams</h1>
      <p>Most clerical exams let you take the typing test in Hindi instead of English, usually at a lower speed (25–30 WPM instead of 30–35). Before you start practicing, you need to pick a keyboard layout — and stick with it.</p>
      <h2>Inscript or Remington?</h2>
      <p><strong>Inscript</strong> is the government-standard layout that comes with Windows. It types Unicode text (the Mangal font) and is logical: vowel signs sit under your left hand, common consonants under your right. Allahabad High Court and most Bihar exams offer only Inscript.</p>
      <p><strong>Remington (GAIL)</strong> follows the old typewriter layout and is used with the Kruti Dev font. Many people who learnt on typewriters prefer it. SSC, RRB and several state exams allow either.</p>
      <p>If you’re starting fresh, learn Inscript: it’s accepted almost everywhere, and {siteConfig.name}’s finger guide shows the Inscript layout.</p>
      <h2>Turn on Inscript in Windows</h2>
      <ol>
        <li>Open Settings → Time & language → Language & region.</li>
        <li>Add Hindi, then under its options add the keyboard “Hindi Traditional” (this is Inscript).</li>
        <li>Switch between English and Hindi with <span className="th-kbd">Windows</span> + <span className="th-kbd">Space</span>.</li>
      </ol>
      <h2>Exams with a Hindi option</h2>
      <table>
        <thead><tr><th>Exam</th><th>Hindi speed</th><th>Keyboards</th></tr></thead>
        <tbody>
          {hindiExams.map((e) => (
            <tr key={e.id}>
              <td><Link href={`/exams/${e.slug}`}>{e.shortName}</Link></td>
              <td>{e.languages.hindi!.wpm} WPM</td>
              <td>{(e.hindiLayouts || []).map((l) => (l === "inscript" ? "Inscript" : "Remington")).join(" / ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Practice tips</h2>
      <ul>
        <li>Learn the home row first: ो े ् ि ु on the left, प र क त च ट on the right. Try the <Link href="/drills">Inscript drills</Link>.</li>
        <li>Half-letters (conjuncts) are typed with the halant ् key between consonants — क + ् + ष makes क्ष.</li>
        <li>Practice official-notice passages; exams rarely use story text.</li>
      </ul>
      <AdSlot id="guides.article" />
    </div>
  );
}
