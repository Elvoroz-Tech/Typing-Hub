import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { runAI } from "@/lib/server/ai";
import { Passage } from "@/models/Passage";
import { buildPassage } from "@/lib/shared/content/generator";
import { validateDevanagari } from "@/lib/shared/hindi/validate";

const body = z.object({
  style: z.enum(["official", "legal", "general", "news", "data", "medical"]),
  language: z.enum(["english", "hindi"]),
  count: z.number().int().min(1).max(10),
  words: z.number().int().min(80).max(600).default(250),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

const out = z.object({ text: z.string().min(200).max(8000) });

/**
 * Batch passage generation (admin only). Results are saved as PENDING and
 * must be approved before users ever see them — users always read from the
 * database, so AI costs nothing per user and the site never waits on AI.
 * Without a key the template generator fills the batch instead.
 */
export const POST = route(async (req: NextRequest) => {
  const admin = await requireAdmin(["Super Admin", "Admin"]);
  const b = await readJson(req, body);
  await connectDB();
  const created: { id: string; source: string; ok: boolean; problems?: string[] }[] = [];
  for (let k = 0; k < b.count; k++) {
    const seed = Date.now() + k * 7919;
    const fallback = () => ({ text: buildPassage({ style: b.style, language: b.language, words: b.words, difficulty: b.difficulty, seed }) });
    const r = await runAI({
      feature: "passage-batch",
      input: { ...b, k, seed },
      // Admins go through the same guard (limits, token budget, lock) — a stolen admin session cannot burn money either.
      actor: { key: `admin:${admin._id}`, ip: clientIp(req) },
      system: "You write ORIGINAL typing-test passages in the style of Indian government recruitment exams. Never copy real exam papers, news articles or books.",
      prompt: () =>
        `Write one original ${b.language === "hindi" ? "Hindi (Devanagari, formal राजभाषा style)" : "English"} passage of about ${b.words} words in the "${b.style}" style, ${b.difficulty} difficulty, with numbers, dates and punctuation typical of SSC/RRB/court typing tests. One paragraph, no headings. Return {"text": "..."}.`,
      schema: out,
      fallback,
      accept: (o) => b.language !== "hindi" || validateDevanagari(o.text).ok,
      cache: false,
      maxTokens: 1400,
      temperature: 0.95,
    });
    const text = r.data.text.normalize("NFC").replace(/\s+/g, " ").trim();
    const v = b.language === "hindi" ? validateDevanagari(text) : { ok: true, problems: [] as string[] };
    const hash = createHash("sha256").update(text).digest("hex");
    if (await Passage().exists({ hash })) continue;
    const source = r.source === "claude" || r.source === "openai" ? r.source : "generator";
    const doc = await Passage().create({ kind: "exam", style: b.style, language: b.language, text, status: "pending", source, hash, createdBy: admin._id });
    created.push({ id: String(doc._id), source, ok: v.ok, problems: v.problems });
  }
  await audit(req, "passage.batch", { id: admin._id, kind: "admin" }, { count: created.length, style: b.style, language: b.language });
  return ok({ created });
});
