import { siteConfig, absoluteUrl } from "@/config/site";

/** Small, truthful schema.org builders. Only mark up what is visible on the page. */
const CTX = "https://schema.org";

export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    "@context": CTX,
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.name,
      item: absoluteUrl(t.path),
    })),
  };
}

/** A free, in-browser tool (calculator, practice runner). */
export function webAppLd(o: { name: string; path: string; description: string; inLanguage?: string[] }) {
  return {
    "@context": CTX,
    "@type": "WebApplication",
    name: o.name,
    description: o.description,
    url: absoluteUrl(o.path),
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any (web browser)",
    isAccessibleForFree: true,
    inLanguage: o.inLanguage ?? ["en-IN"],
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    publisher: { "@type": "Organization", name: siteConfig.publisher.name, url: siteConfig.publisher.url },
  };
}

export function articleLd(o: { headline: string; path: string; description: string; datePublished: string; dateModified: string }) {
  return {
    "@context": CTX,
    "@type": "Article",
    headline: o.headline,
    description: o.description,
    url: absoluteUrl(o.path),
    mainEntityOfPage: absoluteUrl(o.path),
    datePublished: o.datePublished,
    dateModified: o.dateModified,
    inLanguage: "en-IN",
    author: { "@type": "Organization", name: siteConfig.publisher.name, url: siteConfig.publisher.url },
    publisher: { "@type": "Organization", name: siteConfig.publisher.name, url: siteConfig.publisher.url },
  };
}
