import { EXAMS, examHeadline, examSearchText, EXAM_CATEGORIES } from "./exams";
import { GAMES } from "./games";
import type { DictKey } from "@/i18n/dict";

export interface NavLink {
  href: string;
  label: string;
  icon: string; // lucide icon name
}

/** Primary navigation (header on desktop, bottom tab bar on mobile). */
export const PRIMARY_NAV: (NavLink & { key: DictKey })[] = [
  { href: "/", label: "Test", icon: "Keyboard", key: "nav.test" },
  { href: "/exams", label: "Exams", icon: "GraduationCap", key: "nav.exams" },
  { href: "/drills", label: "Drills", icon: "Dumbbell", key: "nav.drills" },
  { href: "/daily", label: "Daily", icon: "CalendarCheck", key: "nav.daily" },
  { href: "/games", label: "Games", icon: "Gamepad2", key: "nav.games" },
];

/** Secondary tools ("More" menu in the header, section in the footer). */
export const TOOLS_NAV: { href: string; label: string; hi: string; icon: string; desc: string; descHi: string }[] = [
  { href: "/keyboard-check", label: "Keyboard check", hi: "कीबोर्ड जाँच", icon: "KeyboardMusic", desc: "Find keys that type twice or don't work", descHi: "दो बार टाइप होने वाली या खराब कुंजियाँ पकड़ें" },
  { href: "/steno", label: "Steno dictation", hi: "स्टेनो डिक्टेशन", icon: "Mic", desc: "Free dictation at 60–140 WPM + transcription", descHi: "60–140 WPM पर मुफ़्त डिक्टेशन + ट्रांसक्रिप्शन" },
  { href: "/hindi-keyboard", label: "Hindi keyboard (no install)", hi: "हिंदी कीबोर्ड (बिना इंस्टॉल)", icon: "Languages", desc: "Remington GAIL, Inscript, Kruti Dev", descHi: "रेमिंगटन GAIL, इनस्क्रिप्ट, कृतिदेव" },
  { href: "/10-key-test", label: "10-key numpad test", hi: "10-की नमपैड टेस्ट", icon: "Calculator", desc: "Numbers speed in KPH for data entry", descHi: "डाटा एंट्री के लिए अंकों की गति (KPH)" },
  { href: "/text-expander", label: "Text expander trainer", hi: "टेक्स्ट एक्सपैंडर", icon: "Zap", desc: "Shortcuts for doctors, lawyers, clerks", descHi: "डॉक्टर, वकील, क्लर्क के लिए शॉर्टकट" },
  { href: "/study-plan", label: "Study plan", hi: "पढ़ाई योजना", icon: "ListChecks", desc: "Daily plan until your exam date", descHi: "परीक्षा तिथि तक रोज़ की योजना" },
  { href: "/for/doctors", label: "For doctors", hi: "डॉक्टरों के लिए", icon: "Stethoscope", desc: "Prescriptions, notes, discharge summaries", descHi: "पर्चे, नोट्स, डिस्चार्ज सारांश" },
  { href: "/for/lawyers", label: "For lawyers", hi: "वकीलों के लिए", icon: "Scale", desc: "Petitions, orders, citations", descHi: "याचिका, आदेश, हवाले" },
  { href: "/for/data-entry", label: "For data entry", hi: "डाटा एंट्री के लिए", icon: "Table", desc: "Invoices, forms, KPH", descHi: "बिल, फॉर्म, KPH" },
];

export const FOOTER_NAV: { title: string; titleHi?: string; links: { href: string; label: string; hi?: string }[] }[] = [
  {
    title: "Practice",
    titleHi: "अभ्यास",
    links: [
      { href: "/", label: "Typing test", hi: "टाइपिंग टेस्ट" },
      { href: "/exams", label: "Government exam tests", hi: "सरकारी परीक्षा टेस्ट" },
      { href: "/drills", label: "Finger drills", hi: "उँगली अभ्यास" },
      { href: "/daily", label: "Daily challenge", hi: "रोज़ की चुनौती" },
      { href: "/games", label: "Typing games", hi: "टाइपिंग खेल" },
      { href: "/word-excel-practice", label: "Word & Excel practice", hi: "वर्ड और एक्सेल अभ्यास" },
    ],
  },
  {
    title: "Free tools",
    titleHi: "मुफ़्त टूल",
    links: [
      { href: "/keyboard-check", label: "Keyboard check", hi: "कीबोर्ड जाँच" },
      { href: "/steno", label: "Steno dictation", hi: "स्टेनो डिक्टेशन" },
      { href: "/hindi-keyboard", label: "Hindi keyboard & Kruti Dev converter", hi: "हिंदी कीबोर्ड और कृतिदेव कन्वर्टर" },
      { href: "/10-key-test", label: "10-key numpad test", hi: "10-की नमपैड टेस्ट" },
      { href: "/study-plan", label: "Study plan", hi: "पढ़ाई योजना" },
      { href: "/verify", label: "Verify a certificate", hi: "प्रमाणपत्र सत्यापन" },
    ],
  },
  {
    title: "For professionals",
    titleHi: "पेशेवरों के लिए",
    links: [
      { href: "/for/doctors", label: "Doctors & medical", hi: "डॉक्टर और चिकित्सा" },
      { href: "/for/lawyers", label: "Lawyers & courts", hi: "वकील और न्यायालय" },
      { href: "/for/data-entry", label: "Data entry", hi: "डाटा एंट्री" },
      { href: "/text-expander", label: "Text expander", hi: "टेक्स्ट एक्सपैंडर" },
    ],
  },
  {
    title: "Popular exams",
    titleHi: "लोकप्रिय परीक्षाएँ",
    links: EXAMS.filter((e) => e.popular).slice(0, 7).map((e) => ({ href: `/exams/${e.slug}`, label: e.shortName })),
  },
  {
    title: "About",
    titleHi: "जानकारी",
    links: [
      { href: "/about-us", label: "About us", hi: "हमारे बारे में" },
      { href: "/contact-us", label: "Contact", hi: "संपर्क" },
      { href: "/guides/hindi-typing", label: "Hindi typing guide", hi: "हिंदी टाइपिंग गाइड" },
      { href: "/accessibility", label: "Accessibility", hi: "सुगम्यता" },
      { href: "/privacy", label: "Privacy policy", hi: "गोपनीयता नीति" },
      { href: "/terms", label: "Terms of service", hi: "सेवा की शर्तें" },
    ],
  },
];

export interface SearchItem {
  id: string;
  kind: "exam" | "game" | "page" | "category";
  title: string;
  subtitle: string;
  href: string;
  haystack: string;
}

const PAGES: Omit<SearchItem, "haystack">[] = [
  { id: "p-test", kind: "page", title: "Typing test", subtitle: "Timed test with words, sentences, code and more", href: "/" },
  { id: "p-exams", kind: "page", title: "All exam typing tests", subtitle: "Browse every government exam preset", href: "/exams" },
  { id: "p-drills", kind: "page", title: "Finger drills", subtitle: "Home row, top row, numbers, weak keys", href: "/drills" },
  { id: "p-daily", kind: "page", title: "Daily challenge", subtitle: "One new passage every day", href: "/daily" },
  { id: "p-games", kind: "page", title: "Typing games", subtitle: "Arcade games with exam mode", href: "/games" },
  { id: "p-office", kind: "page", title: "Word & Excel practice", subtitle: "Skill-test style formatting tasks", href: "/word-excel-practice" },
  { id: "p-hindi", kind: "page", title: "Hindi typing guide", subtitle: "Inscript vs Remington, fonts and tips", href: "/guides/hindi-typing" },
  { id: "p-analytics", kind: "page", title: "My analytics", subtitle: "Speed history, weak keys, streaks", href: "/user/analytics" },
  { id: "p-profile", kind: "page", title: "My profile & settings", subtitle: "Account, preferences, security", href: "/user/profile" },
  { id: "p-a11y", kind: "page", title: "Accessibility settings", subtitle: "Text size, dyslexia-friendly font, contrast, motion", href: "/accessibility" },
  { id: "p-contact", kind: "page", title: "Contact us", subtitle: "Questions, bugs, exam requests", href: "/contact-us" },
];

export const SEARCH_INDEX: SearchItem[] = [
  ...EXAMS.map((e) => ({
    id: `e-${e.id}`,
    kind: "exam" as const,
    title: e.name,
    subtitle: examHeadline(e),
    href: `/exams/${e.slug}`,
    haystack: examSearchText(e),
  })),
  ...EXAM_CATEGORIES.map((c) => ({
    id: `c-${c.id}`,
    kind: "category" as const,
    title: `${c.label} typing tests`,
    subtitle: c.description,
    href: `/exams?category=${c.id}`,
    haystack: `${c.label} ${c.description}`.toLowerCase(),
  })),
  ...GAMES.map((g) => ({
    id: `g-${g.slug}`,
    kind: "game" as const,
    title: g.title,
    subtitle: g.tagline,
    href: `/games/${g.slug}`,
    haystack: `${g.title} ${g.tagline} ${g.engine} game`.toLowerCase(),
  })),
  ...PAGES.map((p) => ({ ...p, haystack: `${p.title} ${p.subtitle}`.toLowerCase() })),
];

/**
 * Small fuzzy scorer: every query token must appear (prefix or substring);
 * prefix/word-start matches and title matches rank higher.
 */
export function searchItems(query: string, items: SearchItem[] = SEARCH_INDEX, limit = 12): SearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    let score = 0;
    let all = true;
    for (const t of tokens) {
      const inTitle = title.indexOf(t);
      const inHay = item.haystack.indexOf(t);
      if (inTitle < 0 && inHay < 0) {
        all = false;
        break;
      }
      if (inTitle === 0) score += 12;
      else if (inTitle > 0 && /\s|\(|\//.test(title[inTitle - 1])) score += 9;
      else if (inTitle > 0) score += 5;
      else if (inHay >= 0) score += new RegExp(`(^|\\s)${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(item.haystack) ? 4 : 2;
    }
    if (!all) continue;
    if (item.kind === "exam") score += 2;
    scored.push({ item, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.item);
}
