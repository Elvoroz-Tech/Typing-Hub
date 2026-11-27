/**
 * Study planner — template/rule based (no AI needed).
 *
 * Phases across the days left until the exam:
 *   1. Accuracy  (finger drills, strict mode, slow passages)
 *   2. Speed     (games, short timed tests at target + 5)
 *   3. Stamina   (full-length tests, exam-style passages)
 *   4. Mocks     (Real Exam Mode, keyboard check, trial round)
 * Daily minutes are split per phase; one light day a week. The plan is
 * rebuilt from "today" every time, so missed days never break it.
 */

export interface PlanInput {
  lang: "en" | "hi";
  examId: string;
  examName: string;
  examSlug: string;
  required: number;
  /** ISO date (yyyy-mm-dd) or null → 30-day plan. */
  examDate: string | null;
  minutesPerDay: number;
  currentWpm: number;
  errorsMain: boolean;
  today?: string;
}

export interface PlanItem {
  kind: "drill" | "test" | "game" | "mock" | "rest" | "review";
  title: string;
  minutes: number;
  href: string;
}
export interface PlanDay {
  date: string;
  phase: "accuracy" | "speed" | "stamina" | "mock";
  light: boolean;
  items: PlanItem[];
}
export interface Plan {
  daysLeft: number;
  summary: string;
  phases: { phase: PlanDay["phase"]; label: string; from: string; to: string }[];
  days: PlanDay[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const diffDays = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86400000);

export function buildPlan(i: PlanInput, showDays = 14): Plan {
  const L = (en: string, hi: string) => (i.lang === "hi" ? hi : en);
  const today = i.today || iso(new Date());
  const daysLeft = i.examDate ? Math.max(1, diffDays(today, i.examDate)) : 30;
  const gap = Math.max(0, i.required - i.currentWpm);
  // Weight phases by need: big speed gap → more speed days; error trouble → more accuracy.
  let w = { accuracy: 0.25, speed: 0.35, stamina: 0.25, mock: 0.15 };
  if (i.errorsMain) w = { accuracy: 0.35, speed: 0.25, stamina: 0.25, mock: 0.15 };
  if (gap <= 0) w = { accuracy: 0.15, speed: 0.15, stamina: 0.35, mock: 0.35 };
  if (daysLeft <= 10) w = { accuracy: 0.1, speed: 0.2, stamina: 0.3, mock: 0.4 };
  const order: PlanDay["phase"][] = ["accuracy", "speed", "stamina", "mock"];
  const bounds: Record<PlanDay["phase"], [number, number]> = { accuracy: [0, 0], speed: [0, 0], stamina: [0, 0], mock: [0, 0] };
  let cursor = 0;
  for (const p of order) {
    const len = Math.max(1, Math.round(daysLeft * w[p]));
    bounds[p] = [cursor, Math.min(daysLeft - 1, cursor + len - 1)];
    cursor += len;
  }
  bounds.mock[1] = daysLeft - 1;
  const phaseAt = (d: number): PlanDay["phase"] => order.find((p) => d >= bounds[p][0] && d <= bounds[p][1]) || "mock";
  const m = Math.max(10, Math.min(180, i.minutesPerDay));
  const exam = `/exams/${i.examSlug}`;
  const label: Record<PlanDay["phase"], string> = {
    accuracy: L("Accuracy", "शुद्धता"),
    speed: L("Speed", "गति"),
    stamina: L("Stamina", "सहनशक्ति"),
    mock: L("Full mocks", "पूरे मॉक"),
  };

  const itemsFor = (phase: PlanDay["phase"], mins: number, light: boolean, dayIdx: number): PlanItem[] => {
    const part = (f: number) => Math.max(5, Math.round((mins * f) / 5) * 5);
    if (light) return [{ kind: "rest", title: L("Light day: one short test + a game for fun", "हल्का दिन: एक छोटा टेस्ट + मज़े के लिए एक खेल"), minutes: Math.max(10, Math.round(mins / 3)), href: "/games" }];
    switch (phase) {
      case "accuracy":
        return [
          { kind: "drill", title: L("Finger drills in strict mode (rows, then weak keys)", "सख्त मोड में उँगली अभ्यास (पंक्तियाँ, फिर कमज़ोर कुंजियाँ)"), minutes: part(0.4), href: "/drills" },
          { kind: "test", title: L(`${i.examName} passage at a slow, steady pace`, `${i.examName} अनुच्छेद धीमी, स्थिर गति से`), minutes: part(0.4), href: exam },
          { kind: "review", title: L("Read the mistake report and retry the same text", "गलती रिपोर्ट पढ़ें और वही अनुच्छेद दोबारा करें"), minutes: part(0.2), href: exam },
        ];
      case "speed":
        return [
          { kind: "game", title: dayIdx % 2 ? L("Speed game (Type Racer)", "गति खेल (टाइप रेसर)") : L("Word Invasion game", "वर्ड इनवेज़न खेल"), minutes: part(0.25), href: "/games" },
          { kind: "test", title: L(`Three 2-minute tests aiming for ${i.required + 5} WPM`, `${i.required + 5} WPM के लक्ष्य से तीन 2-मिनट टेस्ट`), minutes: part(0.4), href: "/" },
          { kind: "test", title: L(`One ${i.examName} test at full time`, `${i.examName} का एक पूरा टेस्ट`), minutes: part(0.35), href: exam },
        ];
      case "stamina":
        return [
          { kind: "test", title: L(`Two full ${i.examName} tests back to back`, `${i.examName} के दो पूरे टेस्ट लगातार`), minutes: part(0.7), href: exam },
          { kind: "drill", title: L("Numbers & punctuation drill", "अंक और विराम चिह्न अभ्यास"), minutes: part(0.3), href: "/drills?d=numbers" },
        ];
      case "mock":
        return [
          { kind: "mock", title: L("Keyboard check + Real Exam Mode mock (with trial round)", "कीबोर्ड जाँच + असली परीक्षा मोड मॉक (ट्रायल राउंड सहित)"), minutes: part(0.6), href: exam },
          { kind: "review", title: L("Check readiness score and fix the top coach tip", "तैयारी स्कोर देखें और कोच का पहला सुझाव सुधारें"), minutes: part(0.4), href: exam },
        ];
    }
  };

  const days: PlanDay[] = [];
  for (let d = 0; d < Math.min(showDays, daysLeft); d++) {
    const date = addDays(today, d);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const phase = phaseAt(d);
    const light = dow === 0 && daysLeft - d > 3; // Sunday light, except the last days
    days.push({ date, phase, light, items: itemsFor(phase, m, light, d) });
  }
  const phases = order
    .filter((p) => bounds[p][0] <= bounds[p][1])
    .map((p) => ({ phase: p, label: label[p], from: addDays(today, bounds[p][0]), to: addDays(today, bounds[p][1]) }));

  const summary =
    gap > 0
      ? L(`${daysLeft} days left. You need about ${gap} WPM more. Daily ${m} minutes: accuracy first, then speed, stamina and full mocks.`, `${daysLeft} दिन बाकी। आपको लगभग ${gap} WPM और चाहिए। रोज़ ${m} मिनट: पहले शुद्धता, फिर गति, सहनशक्ति और पूरे मॉक।`)
      : L(`${daysLeft} days left. You already reach ${i.required} WPM — the plan focuses on stamina and exam-like mocks so you pass every time.`, `${daysLeft} दिन बाकी। आप ${i.required} WPM तक पहुँच चुके हैं — योजना सहनशक्ति और परीक्षा जैसे मॉक पर है ताकि आप हर बार पास हों।`);
  return { daysLeft, summary, phases, days };
}
