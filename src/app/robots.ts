import type { MetadataRoute } from "next";
import { absoluteUrl, siteConfig } from "@/config/site";

/**
 * /robots.txt — host and sitemap follow NEXT_PUBLIC_SITE_URL.
 *
 * - /verify/ is crawlable ON PURPOSE: those pages are noindex (meta + X-Robots-Tag), and
 *   Google can only honour a noindex on a page it is allowed to fetch.
 * - Answer/search bots that cite and link to us are allowed explicitly.
 * - AI *training* crawlers are allowed by default (brand visibility in assistants).
 *   Set ROBOTS_BLOCK_AI_TRAINING=1 to opt out — this never affects Google Search ranking.
 */
const PRIVATE = ["/api/", "/admin", "/user/", "/read", "/offline"];
const ANSWER_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Bingbot"];
const TRAINING_BOTS = ["GPTBot", "CCBot", "Google-Extended", "ClaudeBot", "anthropic-ai"];

export default function robots(): MetadataRoute.Robots {
  const blockTraining = ["1", "true", "yes", "on"].includes((process.env.ROBOTS_BLOCK_AI_TRAINING || "").toLowerCase());
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: ANSWER_BOTS, allow: "/", disallow: PRIVATE },
      ...(blockTraining ? [{ userAgent: TRAINING_BOTS, disallow: "/" }] : []),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: siteConfig.url,
  };
}
