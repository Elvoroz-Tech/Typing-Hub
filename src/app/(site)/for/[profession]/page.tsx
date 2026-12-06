import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PROFESSIONS, professionBySlug } from "@/data/professions";
import { ProIntro, ProPractice, ProTools } from "@/components/pro/ProPractice";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, siteConfig } from "@/config/site";
import { AdSlot } from "@/components/ads/AdSlot";

export const dynamicParams = false;
export function generateStaticParams() {
  return PROFESSIONS.map((p) => ({ profession: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ profession: string }> }): Promise<Metadata> {
  const p = professionBySlug((await params).profession);
  if (!p) return {};
  return { title: p.metaTitle, description: p.description, alternates: { canonical: `/for/${p.slug}` } };
}

export default async function ProfessionPage({ params }: { params: Promise<{ profession: string }> }) {
  const p = professionBySlug((await params).profession);
  if (!p) notFound();
  return (
    <div className="th-container th-page">
      <JsonLd
        data={[
          { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: siteConfig.name, item: absoluteUrl("/") }, { "@type": "ListItem", position: 2, name: p.title, item: absoluteUrl(`/for/${p.slug}`) }] },
        ]}
      />
      <ProIntro p={p} />
      <ProPractice p={p} />
      <ProTools p={p} />
      <section className="th-panel th-gap-top">
        <h2 style={{ marginTop: 0 }}>FAQ</h2>
        {p.faqs.map((f) => (
          <details key={f.q} className="th-faq">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>
      <AdSlot id="profession.page" />
    </div>
  );
}
