import { siteConfig, absoluteUrl } from "@/config/site";
import { EXAMS } from "@/data/exams";
import { PROFESSIONS } from "@/data/professions";

export const dynamic = "force-static";

/** /llms.txt — a plain summary of the site for AI assistants and search tools. */
export function GET() {
  const body = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    "## Main pages",
    `- [Typing test](${absoluteUrl("/")}): free typing test in English, Hindi, Marathi, Punjabi, Gujarati and Bengali`,
    `- [Government exam typing tests](${absoluteUrl("/exams")}): ${EXAMS.length} exam presets scored with each exam's own rules`,
    `- [Steno dictation](${absoluteUrl("/steno")}): free dictation at exact WPM + transcription test`,
    `- [Keyboard check](${absoluteUrl("/keyboard-check")}): finds double-typing, stuck and dead keys`,
    `- [Hindi keyboard](${absoluteUrl("/hindi-keyboard")}): Remington GAIL, Inscript, Kruti Dev online + Kruti Dev to Unicode converter`,
    `- [10-key test](${absoluteUrl("/10-key-test")}): numeric keypad speed in KPH`,
    `- [Study plan](${absoluteUrl("/study-plan")}): day-by-day plan to an exam date`,
    "",
    "## Exams",
    ...EXAMS.filter((e) => e.category !== "practice").map((e) => `- [${e.name}](${absoluteUrl(`/exams/${e.slug}`)})`),
    "",
    "## For professionals",
    ...PROFESSIONS.map((p) => `- [${p.title}](${absoluteUrl(`/for/${p.slug}`)})`),
    "",
    "Exam figures are practice presets; always verify the current official notice.",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
