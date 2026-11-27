import "server-only";
import { z } from "zod";
import type { AiFeature } from "@/lib/shared/ai/features";
import { weakPassage, weaknessDensity, type WeakInput } from "@/lib/shared/coach/weakPassage";
import { explainMistake, type Explanation } from "@/lib/shared/coach/explain";
import { buildPlan, type PlanInput, type Plan } from "@/lib/shared/coach/plan";
import { validateDevanagari } from "@/lib/shared/hindi/validate";
import type { RunAIOptions } from "./index";

/**
 * Per-feature AI definitions. Each one pairs a prompt + output schema with
 * the SAME deterministic fallback the browser uses, so the result shape is
 * identical whether or not AI ran.
 */

const lang = z.enum(["english", "hindi"]);

// ── Inputs (validated before anything else happens) ─────────────────────
export const inputSchemas = {
  "weak-passage": z.object({
    lang,
    weakKeys: z.array(z.string().max(4)).max(20),
    confusions: z.array(z.string().max(9)).max(20).optional(),
    words: z.number().int().min(20).max(600),
    style: z.enum(["official", "legal", "general", "news", "data", "medical", "customer", "software"]).optional(),
    focusCaps: z.boolean().optional(),
    focusPunct: z.boolean().optional(),
  }),
  coach: z.object({
    lang: z.enum(["en", "hi"]),
    tips: z.array(z.object({ id: z.string().max(40), title: z.string().max(200), text: z.string().max(600) })).min(1).max(5),
    wpm: z.number().min(0).max(300),
    accuracy: z.number().min(0).max(100),
    exam: z.object({ required: z.number(), netWpm: z.number(), errorPct: z.number(), passed: z.boolean() }).nullable().optional(),
  }),
  explain: z.object({
    item: z.object({ target: z.string().max(80), typed: z.string().max(80), verdict: z.enum(["ok", "half", "full"]), rule: z.enum(["ok", "omission", "addition", "substitution", "punctuation", "capitalization", "spelling"]) }),
    model: z.enum(["ssc-word", "aiims-penalty", "char-net", "gross-only"]),
    lang: z.enum(["en", "hi"]),
  }),
  plan: z.object({
    lang: z.enum(["en", "hi"]),
    examId: z.string().max(60),
    examName: z.string().max(80),
    examSlug: z.string().max(120),
    required: z.number().min(5).max(200),
    examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    minutesPerDay: z.number().int().min(10).max(240),
    currentWpm: z.number().min(0).max(300),
    errorsMain: z.boolean(),
    today: z.string().optional(),
  }),
} as const;

const coachOut = z.object({ tips: z.array(z.object({ id: z.string(), title: z.string().min(3).max(160), text: z.string().min(10).max(500) })) });
const explainOut = z.object({ title: z.string().max(80), why: z.string().max(300), rule: z.string().max(300), tip: z.string().max(300), cost: z.string().max(200) });
const passageOut = z.object({ text: z.string().min(60).max(8000) });
const planDay = z.object({
  date: z.string(),
  phase: z.enum(["accuracy", "speed", "stamina", "mock"]),
  light: z.boolean(),
  items: z.array(z.object({ kind: z.enum(["drill", "test", "game", "mock", "rest", "review"]), title: z.string().max(160), minutes: z.number(), href: z.string().max(200) })),
});
const planOut = z.object({ daysLeft: z.number(), summary: z.string().max(600), phases: z.array(z.object({ phase: z.enum(["accuracy", "speed", "stamina", "mock"]), label: z.string(), from: z.string(), to: z.string() })), days: z.array(planDay) });

type Def<I, O> = Omit<RunAIOptions<I, O>, "input" | "actor" | "feature">;

const langName = (l: "en" | "hi") => (l === "hi" ? "simple everyday Hindi (Devanagari)" : "simple English");
const SAFE = "You are a friendly typing coach for Indian government-exam aspirants, many from small towns. Use short, plain sentences. Never invent facts about exams. Never change numbers you are given.";

export const DEFS: { [K in Exclude<AiFeature, "passage-batch">]: Def<z.infer<(typeof inputSchemas)[K]>, unknown> } = {
  "weak-passage": {
    system: `${SAFE} You write original exam-style typing passages.`,
    prompt: (i) =>
      `Write an original ${i.lang === "hindi" ? "Hindi (Devanagari, formal government style)" : "English (formal government notice style)"} typing passage of about ${i.words} words in the "${i.style || "official"}" style. ` +
      `It must naturally contain many words using these keys: ${i.weakKeys.join(" ")}${i.confusions?.length ? ` and these letter pairs: ${i.confusions.join(", ")}` : ""}. ` +
      `${i.focusCaps ? "Use plenty of capital letters (names, places). " : ""}${i.focusPunct ? "Use plenty of commas, full stops and brackets. " : ""}` +
      `No lists, no headings, no quotes from real documents. Return {"text": "..."}.`,
    schema: passageOut,
    fallback: (i) => ({ text: weakPassage(i as WeakInput) }),
    accept: (o, i) => {
      const t = (o as { text: string }).text;
      const inp = i as WeakInput;
      if (inp.lang === "hindi" && !validateDevanagari(t).ok) return false;
      // Must actually be denser in weak keys than a random passage would be.
      return weaknessDensity(t, inp.weakKeys, inp.lang) >= weaknessDensity(weakPassage(inp), inp.weakKeys, inp.lang) * 0.7;
    },
    temperature: 0.9,
    cache: false,
  },
  coach: {
    system: `${SAFE} Rewrite coaching tips to sound warm and personal. Keep the same meaning, ids, numbers and order.`,
    prompt: (i) => `Language: ${langName(i.lang)}. Rewrite each tip (max 2 short sentences each). Tips: ${JSON.stringify(i.tips)}. Return {"tips":[{"id","title","text"}]} with the same ids.`,
    schema: coachOut,
    fallback: (i) => ({ tips: i.tips }),
    accept: (o, i) => {
      const out = (o as z.infer<typeof coachOut>).tips;
      return out.length === i.tips.length && out.every((t, k) => t.id === i.tips[k]!.id);
    },
    temperature: 0.6,
  },
  explain: {
    system: `${SAFE} Explain one typing-test mistake. The scoring decision is already made — never contradict it.`,
    prompt: (i) => {
      const base = explainMistake(i.item, i.model, i.lang)!;
      return `Language: ${langName(i.lang)}. Passage word: "${i.item.target}". Typed: "${i.item.typed}". Rule: ${i.item.rule} (${i.item.verdict} mistake). Base explanation: ${JSON.stringify(base)}. Rewrite it more friendly. Return {"title","why","rule","tip","cost"}.`;
    },
    schema: explainOut,
    fallback: (i) => explainMistake(i.item, i.model, i.lang) as Explanation,
    temperature: 0.5,
  },
  plan: {
    system: `${SAFE} Personalise a study plan. Keep EXACTLY the same days, dates, phases, minutes and links; only reword titles and the summary.`,
    prompt: (i) => `Language: ${langName(i.lang)}. Plan JSON: ${JSON.stringify(buildPlan(i as PlanInput))}. Return the same JSON structure with reworded "summary" and item "title" fields only.`,
    schema: planOut,
    fallback: (i) => buildPlan(i as PlanInput),
    accept: (o, i) => {
      const a = o as Plan;
      const b = buildPlan(i as PlanInput);
      return a.days.length === b.days.length && a.days.every((d, k) => d.date === b.days[k]!.date && d.items.length === b.days[k]!.items.length && d.items.every((x, j) => x.href === b.days[k]!.items[j]!.href && x.minutes === b.days[k]!.items[j]!.minutes));
    },
    maxTokens: 2500,
    temperature: 0.4,
  },
};
