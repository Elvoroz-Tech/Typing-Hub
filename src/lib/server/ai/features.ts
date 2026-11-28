import "server-only";
import { z } from "zod";
import type { AiFeature } from "@/lib/shared/ai/features";
import { weakPassage, weaknessDensity, type WeakInput } from "@/lib/shared/coach/weakPassage";
import { explainMistake, type Explanation } from "@/lib/shared/coach/explain";
import { buildPlan, type PlanInput, type Plan } from "@/lib/shared/coach/plan";
import { coachTips, type CoachInput } from "@/lib/shared/coach/coach";
import { EXAMS, examLanguages } from "@/data/exams";
import { validateDevanagari } from "@/lib/shared/hindi/validate";
import type { RunAIOptions } from "./index";

/**
 * Per-feature AI definitions. Each one pairs a prompt + output schema with
 * the SAME deterministic fallback the browser uses, so the result shape is
 * identical whether or not AI ran.
 */

const lang = z.enum(["english", "hindi"]);

// Anti-injection building blocks: a "key" is ONE or two visible characters (or ␣),
// a "word" is one token without spaces or markup. Nothing longer can reach a prompt.
const KEY_RE = /^(?:[^\s<>{}`\\]{1,2}|␣)$/u;
const keyChar = z.string().min(1).max(3).regex(KEY_RE);
const pair = z.string().max(7).regex(/^(?:[^\s<>{}`\\]{1,2}|␣)→(?:[^\s<>{}`\\]{1,2}|␣)$/u);
const word = z.string().max(40).regex(/^[^\s<>{}`\\]*$/u);
const countMap = (k: z.ZodString) =>
  z.record(k, z.number().int().min(0).max(100_000)).refine((o) => Object.keys(o).length <= 80, "too many keys");
const n = (max: number) => z.number().finite().min(0).max(max);

/** Exams are looked up on the server — names / slugs / speeds never come from the browser. */
const EXAM_BY_ID = new Map(EXAMS.map((e) => [e.id, e]));

// ── Inputs (validated before anything else happens; unknown fields rejected) ──
export const inputSchemas = {
  "weak-passage": z
    .object({
      lang,
      weakKeys: z.array(keyChar).max(12),
      confusions: z.array(pair).max(12).optional(),
      words: z.number().int().min(20).max(400),
      style: z.enum(["official", "legal", "general", "news", "data", "medical", "customer", "software"]).optional(),
      focusCaps: z.boolean().optional(),
      focusPunct: z.boolean().optional(),
    })
    .strict(),
  // The browser sends the RESULT facts (numbers, single keys); the server runs the
  // same rule engine to get the tips, so the prompt only contains our own tip texts.
  coach: z
    .object({
      lang: z.enum(["en", "hi"]),
      hindiTyping: z.boolean().optional(),
      wpm: n(300),
      rawWpm: n(400),
      accuracy: n(100),
      consistency: n(100),
      backspaces: z.number().int().min(0).max(100_000),
      totalKeystrokes: z.number().int().min(0).max(200_000),
      errorKeystrokes: z.number().int().min(0).max(200_000),
      elapsedSec: n(7_200),
      samples: z.array(z.object({ t: n(7_200), wpm: n(400), raw: n(500), errors: n(100_000).optional() }).strict()).max(800),
      problemKeys: countMap(z.string().max(3).regex(KEY_RE)),
      confusions: countMap(pair),
      /** How many double spaces were typed (the only thing the rules use from the typed text). */
      doubleSpaces: z.number().int().min(0).max(10_000).optional(),
      pauses: z.number().int().min(0).max(10_000).optional(),
      backspaceAllowed: z.boolean().optional(),
      realExamMode: z.boolean().optional(),
      exam: z
        .object({
          required: n(200),
          netWpm: n(400),
          errorPct: n(100),
          allowance: n(100).nullable(),
          passed: z.boolean(),
          official: z.boolean(),
          full: z.number().int().min(0).max(10_000),
          half: z.number().int().min(0).max(10_000),
          reasons: z
            .object({ omission: n(1e4), substitution: n(1e4), addition: n(1e4), punctuation: n(1e4), capitalization: n(1e4), spelling: n(1e4) })
            .strict(),
        })
        .strict()
        .nullable()
        .optional(),
    })
    .strict(),
  explain: z
    .object({
      item: z
        .object({
          target: word,
          typed: word,
          verdict: z.enum(["ok", "half", "full"]),
          rule: z.enum(["ok", "omission", "addition", "substitution", "punctuation", "capitalization", "spelling"]),
        })
        .strict(),
      model: z.enum(["ssc-word", "aiims-penalty", "char-net", "gross-only"]),
      lang: z.enum(["en", "hi"]),
    })
    .strict(),
  plan: z
    .object({
      lang: z.enum(["en", "hi"]),
      examId: z.string().max(60).refine((id) => EXAM_BY_ID.has(id), "unknown exam"),
      // accepted for compatibility but IGNORED — taken from the exam catalogue on the server
      examName: z.string().max(80).optional(),
      examSlug: z.string().max(120).optional(),
      required: z.number().optional(),
      today: z.string().max(10).optional(),
      examDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine((d) => {
          const t = Date.parse(d);
          return Number.isFinite(t) && t > Date.now() - 2 * 86_400_000 && t < Date.now() + 400 * 86_400_000;
        }, "date out of range")
        .nullable(),
      minutesPerDay: z.number().int().min(10).max(240),
      currentWpm: n(300),
      errorsMain: z.boolean(),
    })
    .strict(),
} as const;

type CoachFacts = z.infer<(typeof inputSchemas)["coach"]>;
/** Same input the browser's rule engine saw (typed text reduced to its double spaces). */
const coachInput = (i: CoachFacts): CoachInput => {
  const { doubleSpaces = 0, ...rest } = i;
  return { ...rest, typed: "a  ".repeat(doubleSpaces) };
};
const serverTips = (i: CoachFacts) => coachTips(coachInput(i)).map((t) => ({ id: t.id, title: t.title, text: t.text }));

type PlanFacts = z.infer<(typeof inputSchemas)["plan"]>;
/** Rebuild the plan input from the catalogue: only numbers / booleans / the date come from the browser. */
export function planInput(i: PlanFacts): PlanInput {
  const exam = EXAM_BY_ID.get(i.examId)!;
  const lng = examLanguages(exam)[0]!;
  return {
    lang: i.lang,
    examId: exam.id,
    examName: exam.shortName,
    examSlug: exam.slug,
    required: exam.languages[lng]!.wpm,
    examDate: i.examDate,
    minutesPerDay: i.minutesPerDay,
    currentWpm: Math.round(i.currentWpm),
    errorsMain: i.errorsMain,
  };
}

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
    prompt: (i) => `Language: ${langName(i.lang)}. Rewrite each tip (max 2 short sentences each). Tips: ${JSON.stringify(serverTips(i))}. Return {"tips":[{"id","title","text"}]} with the same ids.`,
    schema: coachOut,
    fallback: (i) => ({ tips: serverTips(i) }),
    accept: (o, i) => {
      const out = (o as z.infer<typeof coachOut>).tips;
      const base = serverTips(i);
      return out.length === base.length && out.every((t, k) => t.id === base[k]!.id);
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
    prompt: (i) => `Language: ${langName(i.lang)}. Plan JSON: ${JSON.stringify(buildPlan(planInput(i)))}. Return the same JSON structure with reworded "summary" and item "title" fields only.`,
    schema: planOut,
    fallback: (i) => buildPlan(planInput(i)),
    accept: (o, i) => {
      const a = o as Plan;
      const b = buildPlan(planInput(i));
      return a.days.length === b.days.length && a.days.every((d, k) => d.date === b.days[k]!.date && d.items.length === b.days[k]!.items.length && d.items.every((x, j) => x.href === b.days[k]!.items[j]!.href && x.minutes === b.days[k]!.items[j]!.minutes));
    },
    maxTokens: 2500,
    temperature: 0.4,
  },
};
