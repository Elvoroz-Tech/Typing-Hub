import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GAMES, gameBySlug } from "@/data/games";
import { GameLauncher } from "@/components/games/GameLauncher";
import { AdSlot } from "@/components/ads/AdSlot";

export const dynamicParams = false;
export function generateStaticParams() {
  return GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = gameBySlug((await params).slug);
  if (!g) return {};
  return { title: `${g.title} — Free Typing Game`, description: `${g.tagline} ${g.description.slice(0, 120)}…`, alternates: { canonical: `/games/${g.slug}` } };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = gameBySlug((await params).slug);
  if (!g) notFound();
  return (
    <div className="th-container th-page">
      <GameLauncher slug={g.slug} />
      <AdSlot id="game.page" />
    </div>
  );
}
