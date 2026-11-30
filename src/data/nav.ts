import { EXAMS, examHeadline, examSearchText, EXAM_CATEGORIES } from "./exams";
import { GAMES } from "./games";
import type { DictKey } from "@/i18n/dict";
import { createSearcher, type SearchResult } from "@/lib/shared/search";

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
  { href: "/tools/net-speed-calculator", label: "Net speed calculator", hi: "नेट स्पीड कैलकुलेटर", icon: "Calculator", desc: "Net WPM from words and mistakes", descHi: "शब्द और गलतियों से नेट WPM" },
  { href: "/tools/exam-speed-finder", label: "Exams at my speed", hi: "मेरी गति पर कौन-सी परीक्षा", icon: "Target", desc: "Which tests your WPM already meets", descHi: "आपकी WPM किन परीक्षाओं के लिए काफ़ी है" },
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
      { href: "/tools/net-speed-calculator", label: "Net speed calculator", hi: "नेट स्पीड कैलकुलेटर" },
      { href: "/tools/kdph-wpm-converter", label: "KDPH ⇄ WPM converter", hi: "KDPH ⇄ WPM कन्वर्टर" },
      { href: "/guides", label: "Typing guides", hi: "टाइपिंग गाइड" },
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
  /** Hindi title shown when the interface is in Hindi (also searchable). */
  titleHi?: string;
  subtitle: string;
  href: string;
  haystack: string;
  /** lucide icon name (pages/tools). */
  icon?: string;
  /** Short badge on the right (exam body, "New" …). */
  meta?: string;
  /** Two theme colours (games). */
  colors?: [string, string];
  popular?: boolean;
}

type PageDef = Omit<SearchItem, "haystack" | "kind"> & { keywords?: string };

const PAGES: PageDef[] = [
  { id: "p-test", title: "Typing test", titleHi: "टाइपिंग टेस्ट", subtitle: "Timed test with words, sentences, code and more", href: "/", icon: "Keyboard", keywords: "speed test wpm practice home 1 minute hindi english words sentences" },
  { id: "p-exams", title: "All exam typing tests", titleHi: "सभी परीक्षा टाइपिंग टेस्ट", subtitle: "Browse every government exam preset", href: "/exams", icon: "GraduationCap", keywords: "government sarkari exam list catalogue" },
  { id: "p-drills", title: "Finger drills", titleHi: "उँगली अभ्यास", subtitle: "Home row, top row, numbers, weak keys", href: "/drills", icon: "Dumbbell", keywords: "lessons learn touch typing beginner" },
  { id: "p-daily", title: "Daily challenge", titleHi: "रोज़ की चुनौती", subtitle: "One new passage every day", href: "/daily", icon: "CalendarCheck", keywords: "streak today" },
  { id: "p-games", title: "Typing games", titleHi: "टाइपिंग खेल", subtitle: "Arcade games with exam mode", href: "/games", icon: "Gamepad2", keywords: "fun play arcade game hindi english kids" },
  { id: "p-office", title: "Word & Excel practice", titleHi: "वर्ड और एक्सेल अभ्यास", subtitle: "Skill-test style formatting tasks", href: "/word-excel-practice", icon: "FileSpreadsheet", keywords: "ms office computer skill test formatting spreadsheet" },
  { id: "p-hindi", title: "Hindi typing guide", titleHi: "हिंदी टाइपिंग गाइड", subtitle: "Inscript vs Remington, fonts and tips", href: "/guides/hindi-typing", icon: "BookOpen", keywords: "mangal kruti dev unicode remington gail inscript" },
  { id: "p-languages", title: "Indian language typing", titleHi: "भारतीय भाषाओं में टाइपिंग", subtitle: "Hindi, Marathi, Punjabi, Gujarati, Bengali", href: "/guides/hindi-typing", icon: "Languages", keywords: "marathi punjabi gujarati bengali regional" },
  { id: "p-guides", title: "Typing guides", titleHi: "टाइपिंग गाइड", subtitle: "Exam rules explained, speeds required, Hindi layouts", href: "/guides", icon: "BookOpen", keywords: "rules mistakes full half speed required government jobs how" },
  { id: "p-method", title: "How we verify exam rules", titleHi: "हम परीक्षा नियम कैसे जाँचते हैं", subtitle: "Sources, review dates, report a wrong rule", href: "/methodology", icon: "ShieldCheck", keywords: "sources methodology accuracy official notice verified" },
  ...TOOLS_NAV.map((t) => ({ id: `t-${t.href}`, title: t.label, titleHi: t.hi, subtitle: t.desc, href: t.href, icon: t.icon, keywords: t.descHi })),
  { id: "p-tools", title: "All free tools", titleHi: "सभी मुफ़्त टूल", subtitle: "Keyboard check, steno, Hindi keyboard, 10-key and more", href: "/tools", icon: "Grip", keywords: "utilities" },
  { id: "p-verify", title: "Verify a certificate", titleHi: "प्रमाणपत्र सत्यापन", subtitle: "Check a typing certificate code", href: "/verify", icon: "BadgeCheck", keywords: "certificate verification code" },
  { id: "p-analytics", title: "My analytics", titleHi: "मेरी प्रगति", subtitle: "Speed history, weak keys, streaks", href: "/user/analytics", icon: "BarChart3", keywords: "progress history stats results" },
  { id: "p-profile", title: "My profile & settings", titleHi: "मेरी प्रोफ़ाइल और सेटिंग", subtitle: "Account, preferences, security", href: "/user/profile", icon: "Settings", keywords: "account password email" },
  { id: "p-login", title: "Sign in", titleHi: "लॉग इन", subtitle: "Save your results and streaks", href: "/user/auth/login", icon: "LogIn", keywords: "login account" },
  { id: "p-a11y", title: "Accessibility settings", titleHi: "सुगम्यता सेटिंग", subtitle: "Text size, dyslexia-friendly font, contrast, motion", href: "/accessibility", icon: "Accessibility", keywords: "low vision large text dark mode theme night colours contrast reduce motion" },
  { id: "p-about", title: "About us", titleHi: "हमारे बारे में", subtitle: "Who builds this site and why", href: "/about-us", icon: "Info", keywords: "team elvoroz" },
  { id: "p-contact", title: "Contact us", titleHi: "संपर्क करें", subtitle: "Questions, bugs, exam requests", href: "/contact-us", icon: "Mail", keywords: "help support feedback email request" },
  { id: "p-privacy", title: "Privacy policy", titleHi: "गोपनीयता नीति", subtitle: "What we store and why", href: "/privacy", icon: "Shield", keywords: "data cookies" },
  { id: "p-terms", title: "Terms of service", titleHi: "सेवा की शर्तें", subtitle: "Rules for using the site", href: "/terms", icon: "ScrollText", keywords: "conditions" },
];

export const SEARCH_INDEX: SearchItem[] = [
  ...EXAMS.map((e) => ({
    id: `e-${e.id}`,
    kind: "exam" as const,
    title: e.name,
    subtitle: examHeadline(e),
    href: `/exams/${e.slug}`,
    haystack: examSearchText(e),
    meta: e.body,
    popular: !!e.popular,
  })),
  ...EXAM_CATEGORIES.map((c) => ({
    id: `c-${c.id}`,
    kind: "category" as const,
    title: `${c.label} typing tests`,
    subtitle: c.description,
    href: `/exams?category=${c.id}`,
    haystack: `${c.label} ${c.description} exams category`.toLowerCase(),
  })),
  ...GAMES.map((g) => ({
    id: `g-${g.slug}`,
    kind: "game" as const,
    title: g.title,
    subtitle: g.tagline,
    href: `/games/${g.slug}`,
    haystack: `${g.title} ${g.tagline} ${g.engine} typing game games play fun hindi english खेल ${g.examLinked ? "exam mode" : ""} ${g.skills.join(" ")} ${g.cast.map((c) => c.name).join(" ")}`.toLowerCase(),
    colors: g.colors,
    meta: g.isNew ? "New" : undefined,
  })),
  ...PAGES.map(({ keywords, ...p }) => ({ ...p, kind: "page" as const, haystack: `${p.title} ${p.titleHi ?? ""} ${p.subtitle} ${keywords ?? ""}`.toLowerCase() })),
];

const KIND_BOOST: Record<SearchItem["kind"], number> = { exam: 0.15, page: 0.1, game: 0.05, category: 0 };
const engine = createSearcher(SEARCH_INDEX, (i) => ({
  id: i.id,
  title: i.title,
  titleAlt: i.titleHi,
  text: `${i.subtitle} ${i.haystack}`,
  boost: KIND_BOOST[i.kind] + (i.popular ? 0.12 : 0),
}));

/** Full search with "did you mean" info — used by the command palette. */
export function searchSite(query: string, limit = 24): SearchResult<SearchItem> & { suggestions: string[] } {
  const r = engine.search(query, limit);
  return { ...r, hits: r.hits, suggestions: r.hits.length ? [] : engine.suggest(query) };
}

/** Backwards-compatible list API (typo-tolerant; see lib/shared/search.ts). */
export function searchItems(query: string, items: SearchItem[] = SEARCH_INDEX, limit = 12): SearchItem[] {
  if (!query.trim()) return [];
  if (items === SEARCH_INDEX) return engine.search(query, limit).hits.map((h) => h.item);
  return createSearcher(items, (i) => ({ id: i.id, title: i.title, text: `${i.titleHi ?? ""} ${i.subtitle} ${i.haystack}` }))
    .search(query, limit)
    .hits.map((h) => h.item);
}
