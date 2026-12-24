import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/600.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "@fontsource/atkinson-hyperlegible-mono/400.css";
import "@fontsource/atkinson-hyperlegible-mono/700.css";
import "@fontsource-variable/noto-sans-devanagari";
// Regional scripts (Punjabi, Gujarati, Bengali) — downloaded only when such text appears (unicode-range).
import "@fontsource-variable/noto-sans-gurmukhi";
import "@fontsource-variable/noto-sans-gujarati";
import "@fontsource-variable/noto-sans-bengali";
// Accessibility reading fonts: declared globally, downloaded only when chosen.
import "@fontsource-variable/lexend";
import "@fontsource/opendyslexic/400.css";
import "@fontsource/opendyslexic/700.css";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/typing.css";
import "@/styles/hands.css";
import "@/styles/ads.css";
import "@/styles/pages.css";
import "@/styles/games.css";
import "@/styles/story.css";
import "@/styles/viz.css"; // v2.9.3: charts, results dashboard, certificates, game summary (was never loaded)
import "@/styles/focus.css"; // v2.9.3: full-screen (OTG) mode, typing focus (was never loaded)
import "@/styles/admin.css";
import "@/styles/plans.css";
import "@/styles/a11y.css";
import "@/styles/features.css";
import "@/styles/brand.css";
import "@/styles/responsive.css"; // v2.9.3: responsive safety layer — must stay LAST (was never loaded)
import { siteConfig, absoluteUrl } from "@/config/site";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { themeScript } from "@/lib/client/theme";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { A11yProvider } from "@/components/providers/A11yProvider";
import { a11yScript } from "@/lib/client/a11y";
import { brandIntroScript } from "@/lib/client/brandIntro";
import { visitScript } from "@/lib/client/visitScript";
import { BrandIntro } from "@/components/brand/BrandIntro";
import { CloudflareAnalytics } from "@/components/analytics/CloudflareAnalytics";
import { AppChrome } from "@/components/layout/AppChrome";
import { I18nProvider } from "@/components/providers/I18nProvider";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — Free Typing Test for Government Exams (English & Hindi)`, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [...siteConfig.keywords],
  authors: [{ name: siteConfig.publisher.name, url: siteConfig.publisher.url }],
  creator: siteConfig.publisher.name,
  publisher: siteConfig.publisher.name,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: `${siteConfig.name} — Typing practice for government exams`,
    description: siteConfig.description,
    url: siteConfig.url,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: siteConfig.name, description: siteConfig.tagline },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false },
  alternates: { canonical: "/", languages: { "en-IN": "/", "hi-IN": "/" }, types: { "application/opensearchdescription+xml": "/opensearch.xml" } },
  verification: {
    // Fill these when you add the site to Google Search Console / Bing Webmaster Tools.
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121a30" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + a11yScript + brandIntroScript }} />
        {/* Own visitor counting (v2.11.0): counts the page while the HTML loads, before the app starts (doc 36). */}
        <script dangerouslySetInnerHTML={{ __html: visitScript }} />
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              name: siteConfig.publisher.name,
              url: siteConfig.publisher.url,
              logo: absoluteUrl(siteConfig.publisher.logos.markPng),
              email: siteConfig.supportEmail,
              brand: { "@type": "Brand", name: siteConfig.name, logo: absoluteUrl("/icon") },
            },
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: siteConfig.name,
              url: siteConfig.url,
              inLanguage: ["en-IN", "hi-IN"],
              potentialAction: {
                "@type": "SearchAction",
                target: { "@type": "EntryPoint", urlTemplate: absoluteUrl("/exams?q={search_term_string}") },
                "query-input": "required name=search_term_string",
              },
            },
          ]}
        />
      </head>
      <body>
        <ThemeProvider>
          <A11yProvider>
            <AuthProvider>
              <I18nProvider>
                <BrandIntro />
                <AppChrome>{children}</AppChrome>
              </I18nProvider>
            </AuthProvider>
          </A11yProvider>
        </ThemeProvider>
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
