import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

export function GET() {
  const body = `/* TEAM */\nPublisher: ${siteConfig.publisher.name}\nSite: ${siteConfig.publisher.url}\nContact: ${siteConfig.supportEmail}\nLocation: India\n\n/* SITE */\nLanguages: English, Hindi, Marathi, Punjabi, Gujarati, Bengali\nStandards: HTML5, CSS3, WCAG 2.2 AA (target)\nComponents: Next.js, React, TypeScript, MongoDB\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
