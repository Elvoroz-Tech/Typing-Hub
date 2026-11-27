import type { Metadata } from "next";
import { siteConfig, features } from "@/config/site";

export const metadata: Metadata = { title: "Terms of service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  const n = siteConfig.name;
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>Terms of service</h1>
      <p>By using {n} you agree to these terms.</p>
      <h2>Practice, not certification</h2>
      <p>{n} is a practice tool. Exam presets are based on published notices and common reporting, but recruiting bodies change rules between notifications. Results here are not official scores and do not guarantee any outcome. Always follow your official notification.</p>
      <h2>Your account</h2>
      <p>Keep your password private. One account per person. We may suspend accounts that abuse the service, submit fake results or attack the site.</p>
      <h2>Fair use</h2>
      <p>Don’t scrape, overload or attempt to break the service, and don’t automate typing to post leaderboard scores.</p>
      {features.paidPlans && (
        <>
          <h2>Paid plans</h2>
          <p>Pro is billed monthly through our payment provider (Razorpay by default) and can be cancelled any time from the Plans page; access continues until the end of the paid period.</p>
        </>
      )}
      <h2>Content</h2>
      <p>Practice passages are written for {n}. You may not republish them as a collection.</p>
      <h2>Liability</h2>
      <p>The service is provided “as is”. To the extent permitted by law, {siteConfig.publisher.name} is not liable for indirect losses arising from its use.</p>
      <h2>Contact</h2>
      <p><a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a></p>
    </div>
  );
}
