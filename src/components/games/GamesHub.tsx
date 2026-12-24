"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronRight, GraduationCap, Play, Star } from "lucide-react";
import { GAMES, gameCover, type GameMeta } from "@/data/games";
import { useI18n } from "@/components/providers/I18nProvider";
import { lsGet, LS } from "@/lib/client/storage";
import type { StorySave } from "./story/save";

type Filter = "all" | "story" | "action" | "race" | "food" | "exam";
const FILTERS: { id: Filter; en: string; hi: string; test: (g: GameMeta) => boolean }[] = [
  { id: "all", en: "All games", hi: "सभी खेल", test: () => true },
  { id: "story", en: "3D stories", hi: "3D कहानियाँ", test: (g) => g.engine === "story" || g.engine === "mystery" },
  { id: "action", en: "Action", hi: "एक्शन", test: (g) => g.engine === "shooter" || g.engine === "runner" },
  { id: "race", en: "Races & duels", hi: "रेस और मुक़ाबला", test: (g) => g.engine === "race" || g.engine === "duel" },
  { id: "food", en: "Food & fun", hi: "खाना और मज़ा", test: (g) => g.engine === "serve" || g.slug === "rasoi-royale" },
  { id: "exam", en: "Exam mode", hi: "परीक्षा मोड", test: (g) => g.examLinked },
];
const KIND: Record<GameMeta["engine"], [string, string]> = {
  shooter: ["Arcade defence", "आर्केड"], runner: ["Runner", "दौड़"], race: ["Racing", "रेस"], duel: ["Duel", "मुक़ाबला"], serve: ["Speed & accuracy", "गति और सटीकता"], mystery: ["Mystery", "रहस्य"], story: ["3D story", "3D कहानी"],
};

/** Card grid with filters. The full list is in the server HTML (filters only hide cards), so search engines see every game. */
export function GamesHub() {
  const [filter, setFilter] = useState<Filter>("all");
  const [saves, setSaves] = useState<Record<string, StorySave>>({});
  const [bests, setBests] = useState<Record<string, number>>({});
  const { L } = useI18n();
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setSaves(lsGet<Record<string, StorySave>>("th.story.v1", {}) ?? {});
      setBests(lsGet<Record<string, number>>(LS.games, {}) ?? {});
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const test = FILTERS.find((f) => f.id === filter)!.test;
  const hero = GAMES[0]!;
  const going = GAMES.filter((g) => { const s = saves[g.slug]; return g.engine === "story" && s && !s.done && (s.chapter > 0 || s.scene > 0); });
  const stars = (slug: string) => (saves[slug]?.stars ?? []).reduce((a, b) => a + (b || 0), 0);
  const total = useMemo(() => Object.values(saves).reduce((a, s) => a + (s?.stars ?? []).reduce((x, y) => x + (y || 0), 0), 0), [saves]);
  const best = (slug: string) => Math.max(0, ...Object.entries(bests).filter(([k]) => k.startsWith(`${slug}:`)).map(([, v]) => v));
  return (
    <>
      <Link href={`/games/${hero.slug}`} className="th-hub-hero" style={{ backgroundImage: `linear-gradient(90deg, rgb(10 8 22 / 88%) 0%, rgb(10 8 22 / 55%) 48%, rgb(10 8 22 / 0%) 78%), url(${gameCover("hero")})` }}>
        <span className="th-hub-hero-body">
          <span className="th-hub-new">{L("New 3D story", "नई 3D कहानी")}</span>
          <strong>{hero.title}</strong>
          <span>{hero.tagline}</span>
          <span className="th-btn th-btn-marigold"><Play size={16} aria-hidden="true" /> {L("Play now", "अभी खेलें")}</span>
        </span>
      </Link>
      {going.length > 0 && (
        <section className="th-hub-continue" aria-label={L("Continue your story", "अपनी कहानी जारी रखें")}>
          {going.map((g) => (
            <Link key={g.slug} href={`/games/${g.slug}`}>
              <BookOpen size={18} aria-hidden="true" />
              <span><strong>{L("Continue", "जारी रखें")}: {g.title.split(":")[0]}</strong><small>{L("Chapter", "अध्याय")} {(saves[g.slug]?.chapter ?? 0) + 1}</small></span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </section>
      )}
      <div className="th-hub-bar">
        <div className="th-chips" role="group" aria-label={L("Filter games", "खेल चुनें")}>
          {FILTERS.map((f) => <button key={f.id} className="th-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{L(f.en, f.hi)}</button>)}
        </div>
        {total > 0 && <span className="th-badge"><Star size={13} fill="currentColor" aria-hidden="true" /> {total} {L("story stars", "कहानी सितारे")}</span>}
      </div>
      <ul className="th-gamegrid">
        {GAMES.map((g) => (
          <li key={g.slug} hidden={!test(g)}>
            <Link href={`/games/${g.slug}`} className="th-gamecard" style={{ ["--g1" as string]: g.colors[0], ["--g2" as string]: g.colors[1] }}>
              <span className="th-gamecard-art">
                {/* eslint-disable-next-line @next/next/no-img-element -- small pre-sized WebP in public/, no optimizer needed */}
                <img src={gameCover(g.slug)} alt="" width={640} height={400} loading="lazy" decoding="async" />
                {g.isNew && <span className="th-gamecard-new">{L("New", "नया")}</span>}
              </span>
              <span className="th-gamecard-body">
                <span className="th-gamecard-kind">{L(...KIND[g.engine])}{g.length ? ` · ${g.length}` : ""}{g.examLinked && <> · <GraduationCap size={12} aria-hidden="true" /> {L("Exam mode", "परीक्षा मोड")}</>}</span>
                <strong>{g.title}</strong>
                <span className="th-gamecard-tag">{g.tagline}</span>
                {g.engine === "story" && stars(g.slug) > 0 && <span className="th-gamecard-mine"><Star size={13} fill="currentColor" aria-hidden="true" /> {stars(g.slug)}</span>}
                {g.engine !== "story" && best(g.slug) > 0 && <span className="th-gamecard-mine">{L("Your best", "आपका सर्वश्रेष्ठ")}: {best(g.slug).toLocaleString("en-IN")}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
