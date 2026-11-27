import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "You are offline", robots: { index: false, follow: false } };

export default function OfflinePage() {
  return (
    <div className="th-container th-page">
      <h1>You are offline · आप ऑफ़लाइन हैं</h1>
      <p className="th-muted">This page isn&apos;t saved yet. Pages you opened before still work: · यह पेज अभी सेव नहीं है। पहले खोले गए पेज चलेंगे:</p>
      <ul>
        <li><Link href="/">Typing test</Link></li>
        <li><Link href="/drills">Finger drills</Link></li>
        <li><Link href="/games">Typing games</Link></li>
        <li><Link href="/exams">Exam tests</Link></li>
      </ul>
      <p className="th-small th-faint">Results you finish offline are kept and saved when the internet is back. · ऑफ़लाइन परिणाम इंटरनेट आने पर सहेजे जाएँगे।</p>
    </div>
  );
}
