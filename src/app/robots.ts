import type { MetadataRoute } from "next";
import { absoluteUrl, siteConfig } from "@/config/site";

/** /robots.txt — host and sitemap follow NEXT_PUBLIC_SITE_URL. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin", "/user/", "/read", "/offline", "/verify/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: siteConfig.url,
  };
}
