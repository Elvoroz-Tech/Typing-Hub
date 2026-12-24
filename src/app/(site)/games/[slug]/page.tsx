import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GAMES, gameBySlug, gameCover } from "@/data/games";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl, siteConfig } from "@/config/site";
import { GameLauncher } from "@/components/games/GameLauncher";
import { AdSlot } from "@/components/ads/AdSlot";

export const dynamicParams = false;
export function generateStaticParams() {
  return GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = gameBySlug((await params).slug);
  if (!g) return {};
  const words = `${g.tagline} ${g.description}`;
  const description = words.length > 155 ? `${words.slice(0, words.lastIndexOf(" ", 152))}…` : words;
  const image = { url: gameCover(g.slug), width: 640, height: 400, alt: `${g.title} — screenshot` };
  return {
    title: `${g.title} — Free ${g.engine === "story" ? "3D Story " : ""}Typing Game`,
    description,
    alternates: { canonical: `/games/${g.slug}` },
    openGraph: { title: g.title, description, url: `/games/${g.slug}`, images: [image] },
    twitter: { card: "summary_large_image", title: g.title, description, images: [image.url] },
  };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = gameBySlug((await params).slug);
  if (!g) notFound();
  return (
    <div className="th-container th-page">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "VideoGame", name: g.title, description: g.description, url: absoluteUrl(`/games/${g.slug}`),
        image: absoluteUrl(gameCover(g.slug)), genre: g.engine === "story" ? ["Adventure", "Educational"] : ["Arcade", "Educational"], gamePlatform: "Web browser",
        playMode: "SinglePlayer", applicationCategory: "Game", operatingSystem: "Any", inLanguage: g.engine === "story" ? "en" : ["en", "hi"], isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, publisher: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
      }} />
      <GameLauncher slug={g.slug} />
      <AdSlot id="game.page" />
    </div>
  );
}
