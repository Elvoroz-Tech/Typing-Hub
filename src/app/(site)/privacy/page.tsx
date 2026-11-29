import type { Metadata } from "next";
import { siteConfig, features } from "@/config/site";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };

const analytics = /^(G|GT|AW|DC)-[A-Z0-9-]{4,}$/i.test((process.env.NEXT_PUBLIC_GOOGLE_TAG_ID || "").trim());

export default function PrivacyPage() {
  const n = siteConfig.name;
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>Privacy policy</h1>
      <p className="th-faint">Last updated: {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long" })}</p>
      <p>This policy explains what {n} (operated by {siteConfig.publisher.name}) collects, why, and the choices you have.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Without an account:</strong> your settings and recent results are stored only in your browser (localStorage). We don’t receive them.</li>
        <li><strong>With an account:</strong> your name, email, optional phone and photo, hashed password, test results (speed, accuracy, mistakes per key), achievements and preferences.</li>
        <li><strong>Security logs:</strong> IP address and browser type for sign-ins and suspicious activity, kept for up to 180 days.</li>
        <li><strong>Contact form:</strong> your name, email and message.</li>
      </ul>
      <h2>What we don’t do</h2>
      <ul>
        <li>We don’t sell personal data.</li>
        <li>We don’t record the text you type beyond the statistics of each test.</li>
        <li>{analytics ? "We use Google Analytics (Google tag) to count visits and understand which pages and tests are used. It records pages viewed, approximate location (country/city), device and browser type, and events such as “test completed” with the speed — never your name, e-mail or what you type. IP addresses are anonymised." : "We don’t use third-party tracking scripts."}</li>
      </ul>
      <h2>Cookies</h2>
      <p>
        We use essential, httpOnly session cookies to keep you signed in.{" "}
        {analytics
          ? "Google Analytics sets its own cookies (_ga, _ga_*) to tell visits apart; you can block them in your browser or with Google’s opt-out add-on (tools.google.com/dlpage/gaoptout) and the site keeps working. No advertising cookies are set."
          : "No advertising or analytics cookies are set."}
        {features.ads ? " Sponsored messages on the site are served from our own server and don't track you." : ""}
      </p>
      <h2>Service providers</h2>
      <p>Data is stored in MongoDB Atlas. Emails are sent through our email provider; profile photos are stored on Cloudinary.{features.paidPlans ? " Payments are handled by our payment provider (Razorpay, or Stripe) — we never see your card, UPI or bank details." : ""}</p>
      <h2>Your rights</h2>
      <p>You can download all your data, reset your statistics or delete your account from Profile → Your data. Deleted accounts are erased permanently after 30 days.</p>
      <h2>Contact</h2>
      <p>Write to <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a> for any privacy question.</p>
    </div>
  );
}
