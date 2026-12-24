import { GAMES } from "@/data/games";
import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { EXAMS } from "@/data/exams";

export const metadata: Metadata = {
  title: "About us",
  description: `${siteConfig.name} is a free typing practice platform built around the real rules of Indian government typing tests.`,
  alternates: { canonical: "/about-us" },
};

export default function AboutPage() {
  return (
    <div className="th-container th-page th-page-narrow th-prose">
      <h1>About {siteConfig.name}</h1>
      <p>
        Every year lakhs of candidates clear a written exam and then lose the job at the typing test — not because they can’t type, but because they practiced on tools that score typing differently from the exam. A missing word, a capital letter or a stray comma is counted very differently by SSC, Railways and the High Courts.
      </p>
      <p>
        {siteConfig.name} is built around those rules. Each of our {EXAMS.length} exam presets uses that exam’s speed, duration, language options and mistake model, then shows you exactly which words cost you marks.
      </p>
      <h2>What we believe</h2>
      <ul>
        <li><strong>Practice should be free.</strong> Every test, preset, drill and game is free to use, with or without an account.</li>
        <li><strong>Hindi deserves first-class support.</strong> Devanagari is rendered word by word so matras never break, and the finger guide knows Inscript.</li>
        <li><strong>Be honest about sources.</strong> Every exam page says whether its rules come from an official notice, consistent reporting or are a practice preset, shows when it was last reviewed — and asks you to check your own notification. <Link href="/methodology">How we check rules</Link>.</li>
        <li><strong>Make it fun.</strong> {GAMES.length} typing games turn drills into something you want to come back to.</li>
      </ul>
      <h2>Who makes it</h2>
      <p>
        {siteConfig.name} is made by <a href={siteConfig.publisher.url} rel="noopener">{siteConfig.publisher.name}</a>, an independent studio in Delhi. We also build <a href={siteConfig.partner.url} rel="noopener">Reforix</a>, a hiring platform where people affected by layoffs can get their work history verified once and share it with employers on their own terms.
      </p>
      <div className="th-about-maker">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={siteConfig.publisher.logos.full} alt={`${siteConfig.publisher.name} Tech`} width={150} height={119} loading="lazy" />
        <p>
          {siteConfig.name} keeps its own name and look, and is part of the <strong>{siteConfig.publisher.name}</strong> family of products.{" "}
          <a href={siteConfig.publisher.url} rel="noopener">Visit {siteConfig.publisher.name}</a>
        </p>
      </div>
      <p>Questions, a missing exam, or a rule that changed? <Link href="/contact-us">Tell us</Link> — we update presets when notifications change.</p>
    </div>
  );
}
