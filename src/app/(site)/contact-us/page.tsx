import type { Metadata } from "next";
import { ContactForm } from "@/components/office/ContactForm";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact us",
  description: `Get in touch with the ${siteConfig.name} team — report a bug, request an exam preset or ask a question.`,
  alternates: { canonical: "/contact-us" },
};

export default function ContactPage() {
  return (
    <div className="th-container th-page th-page-narrow">
      <h1>Contact us</h1>
      <p className="th-muted">Request a new exam, report a rule that changed, or tell us about a bug. We reply within two working days. You can also email <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>.</p>
      <ContactForm />
    </div>
  );
}
