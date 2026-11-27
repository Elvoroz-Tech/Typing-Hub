import type { Metadata } from "next";
import Link from "next/link";
import { GAMES } from "@/data/games";
import { AdSlot } from "@/components/ads/AdSlot";
import { GameArt } from "@/components/games/GameArt";

export const metadata: Metadata = {
  title: "Typing Games — Arcade, Racing, Duels & a Typing Mystery",
  description: "Fourteen free typing games with stories, bosses and power-ups — alien invasions, zombie nights, a dhaba rush, wizard duels and a detective case. Exam Mode loads any government exam's vocabulary and target speed.",
  alternates: { canonical: "/games" },
};

const ENGINE_LABEL = { shooter: "Arcade defence", runner: "Runner", race: "Racing", duel: "Duel", serve: "Speed & accuracy", mystery: "Story" } as const;

export default function GamesPage() {
  return (
    <div className="th-container th-page">
      <h1>Typing games</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>
        Real games with characters, bosses and power-ups — built so that getting better at them means getting faster at the exam. Games marked “Exam mode” can load any exam’s vocabulary and required speed.
      </p>
      <ul className="th-gamegrid">
        {GAMES.map((g) => (
          <li key={g.slug}>
            <Link href={`/games/${g.slug}`} className="th-gamecard" style={{ ["--g1" as string]: g.colors[0], ["--g2" as string]: g.colors[1] }}>
              <span className="th-gamecard-art"><GameArt slug={g.slug} words={g.cast.slice(0, 2).map((c) => c.name.split(" ").pop()!.toLowerCase())} /></span>
              <span className="th-gamecard-body">
                <span className="th-gamecard-kind">{ENGINE_LABEL[g.engine]}{g.examLinked ? " · Exam mode" : ""}</span>
                <strong>{g.title}</strong>
                <span className="th-gamecard-tag">{g.tagline}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <AdSlot placement="games" />
    </div>
  );
}
