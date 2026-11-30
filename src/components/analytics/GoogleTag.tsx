"use client";

import Script from "next/script";
import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { WebVitals } from "./WebVitals";
import { GOOGLE_TAG_ID, googleTagEnabled, trackPageView } from "@/lib/client/analytics";

/**
 * Google tag (gtag.js) — set NEXT_PUBLIC_GOOGLE_TAG_ID=G-XXXXXXXXXX in .env and rebuild.
 * Every page view is sent, including in-app navigation (the App Router does
 * not reload the page, so we send page_view ourselves on each route change).
 * Admin pages are not tracked.
 */
function PageViews() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const url = pathname + (search?.toString() ? `?${search.toString()}` : "");
    // gtag may still be loading on the first view — it queues calls in dataLayer.
    trackPageView(url);
  }, [pathname, search]);
  return null;
}

export function GoogleTag() {
  if (!googleTagEnabled) return null;
  const id = GOOGLE_TAG_ID;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="afterInteractive" />
      <Script id="th-gtag-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(id)},{send_page_view:false,anonymize_ip:true});`}
      </Script>
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      <WebVitals />
    </>
  );
}
