import type { Metadata } from "next";
import { GAMES, gameCover } from "@/data/games";
import { AdSlot } from "@/components/ads/AdSlot";
import { GamesHub } from "@/components/games/GamesHub";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/config/site";

const STORIES = GAMES.filter((g) => g.engine === "story").length;

export const metadata: Metadata = {
  title: "Free 3D Typing Games — Story Adventures, Racing, Duels & More",
  description: `${GAMES.length} free typing games you play with your keyboard: ${STORIES} 3D story adventures with chapters and choices, zombie nights, races, wizard duels and a detective mystery. No download.`,
  alternates: { canonical: "/games" },
  openGraph: { images: [{ url: gameCover(GAMES[0]!.slug), width: 640, height: 400, alt: GAMES[0]!.title }] },
};

export default function GamesPage() {
  return (
    <div className="th-container th-page">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", name: "Typing games", itemListElement: GAMES.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.title, url: absoluteUrl(`/games/${g.slug}`) })) }} />
      <h1>Typing games</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>
        Adventures, races and duels that you play by typing. The better you play, the faster you type. Games marked “Exam mode” load any exam’s vocabulary and required speed.
      </p>
      <GamesHub />
      <AdSlot id="games.hub" />
      <p className="th-small th-faint" style={{ marginTop: "1.5rem" }}>3D models by Kay Lousberg and Kenney, sounds by Kenney (CC0). Music is composed live by the game.</p>
    </div>
  );
}
