/**
 * Professional landing pages (/for/<slug>). They all reuse the same typing
 * engine and content generator — only the content style, copy and tools differ.
 */
import type { ContentMode } from "@/lib/shared/textgen";

export interface Profession {
  slug: string;
  title: string;
  titleHi: string;
  metaTitle: string;
  description: string;
  intro: string;
  introHi: string;
  modes: { mode: ContentMode; label: string; labelHi: string; hindi?: boolean }[];
  benchmarks: { label: string; labelHi: string; value: string }[];
  expanderSet: "doctor" | "lawyer" | "clerk";
  tools: { href: string; label: string; labelHi: string }[];
  faqs: { q: string; a: string }[];
}

export const PROFESSIONS: Profession[] = [
  {
    slug: "doctors",
    title: "Typing practice for doctors",
    titleHi: "डॉक्टरों के लिए टाइपिंग अभ्यास",
    metaTitle: "Medical Typing Test & Practice for Doctors — Prescriptions, OPD Notes, Discharge Summaries",
    description: "Free medical typing practice for doctors, residents and medical transcriptionists in India: prescriptions (Tab., BD, TDS), SOAP and OPD notes, lab values with units, discharge summaries and Hindi patient instructions — plus a text-expander trainer.",
    intro: "Doctors spend hours typing notes and prescriptions. Faster, accurate typing gives that time back to patients. Practice the exact text you write every day — dosages, abbreviations, lab units — not random sentences.",
    introHi: "डॉक्टर रोज़ घंटों नोट्स और पर्चे टाइप करते हैं। तेज़ और सही टाइपिंग वह समय मरीज़ों को लौटाती है। वही टेक्स्ट अभ्यास करें जो आप रोज़ लिखते हैं — खुराक, संक्षिप्त रूप, लैब इकाइयाँ।",
    modes: [
      { mode: "medical", label: "Prescriptions & clinical notes", labelHi: "पर्चे और क्लिनिकल नोट्स" },
      { mode: "medical", label: "Hindi patient instructions", labelHi: "मरीज़ के लिए हिंदी निर्देश", hindi: true },
    ],
    benchmarks: [
      { label: "Comfortable for clinic notes", labelHi: "क्लिनिक नोट्स के लिए आरामदायक", value: "35–45 WPM" },
      { label: "Medical transcription jobs", labelHi: "मेडिकल ट्रांसक्रिप्शन नौकरी", value: "60+ WPM, 98% accuracy" },
    ],
    expanderSet: "doctor",
    tools: [
      { href: "/text-expander?set=doctor", label: "Text expander for doctors", labelHi: "डॉक्टरों के लिए टेक्स्ट एक्सपैंडर" },
      { href: "/hindi-keyboard", label: "Type Hindi instructions without installing", labelHi: "बिना इंस्टॉल हिंदी निर्देश टाइप करें" },
      { href: "/drills?d=numbers", label: "Number row drill (doses, lab values)", labelHi: "अंक पंक्ति अभ्यास (खुराक, लैब मान)" },
    ],
    faqs: [
      { q: "Is this medical advice?", a: "No. All passages are generated practice text for typing only. Drug names and doses are examples and must never be used for treatment." },
      { q: "What typing speed should a doctor aim for?", a: "Around 40 WPM with high accuracy makes OPD notes comfortable. Transcriptionists are usually tested at 60 WPM or more with very high accuracy." },
      { q: "Can I practice abbreviations like BD, TDS, SOS?", a: "Yes. The clinical passages are full of them, and the text-expander trainer lets you build shortcuts for phrases you type often." },
    ],
  },
  {
    slug: "lawyers",
    title: "Typing practice for lawyers & court staff",
    titleHi: "वकीलों और न्यायालय कर्मचारियों के लिए टाइपिंग अभ्यास",
    metaTitle: "Legal Typing Test for Lawyers, Court Typists & Stenographers — Petitions, Orders, Citations",
    description: "Free legal typing practice for advocates, law students, court typists and judgment writers: cause titles, petitions, affidavits, court orders, Indian citation formats (AIR, SCC), sections and Latin maxims — in English and Hindi.",
    intro: "Legal drafting is long, formal and full of numbers, sections and citations. One wrong digit in a section number or a date can change the meaning. Practice on real court-style language.",
    introHi: "कानूनी मसौदा लंबा, औपचारिक और धाराओं, हवालों व संख्याओं से भरा होता है। धारा संख्या या तिथि का एक गलत अंक अर्थ बदल सकता है। असली न्यायालयीन भाषा पर अभ्यास करें।",
    modes: [
      { mode: "legal", label: "Orders, petitions & citations", labelHi: "आदेश, याचिकाएँ और हवाले" },
      { mode: "legal", label: "हिंदी न्यायालयीन भाषा", labelHi: "हिंदी न्यायालयीन भाषा", hindi: true },
    ],
    benchmarks: [
      { label: "District court typist tests", labelHi: "जिला न्यायालय टाइपिस्ट परीक्षा", value: "30–40 WPM" },
      { label: "High Court PA / judgment writer", labelHi: "उच्च न्यायालय PA / निर्णय लेखक", value: "40–55 WPM" },
    ],
    expanderSet: "lawyer",
    tools: [
      { href: "/text-expander?set=lawyer", label: "Text expander for advocates", labelHi: "वकीलों के लिए टेक्स्ट एक्सपैंडर" },
      { href: "/steno", label: "Court steno dictation (legal matter)", labelHi: "न्यायालय स्टेनो डिक्टेशन" },
      { href: "/exams?category=court", label: "High Court & district court typing tests", labelHi: "उच्च और जिला न्यायालय टाइपिंग टेस्ट" },
    ],
    faqs: [
      { q: "Are the case citations real?", a: "No. Case names and citation numbers are generated in the correct FORMAT for practice only. Never cite them." },
      { q: "Does it include the new criminal laws?", a: "Yes, passages mention the Bharatiya Nyaya Sanhita, 2023, the Bharatiya Nagarik Suraksha Sanhita, 2023 and the Bharatiya Sakshya Adhiniyam, 2023 alongside older Acts." },
      { q: "Is there Hindi legal practice?", a: "Yes — district-court style Hindi with words like याचिकाकर्ता, प्रत्यर्थी, शपथपत्र and वकालतनामा." },
    ],
  },
  {
    slug: "data-entry",
    title: "Typing practice for data entry",
    titleHi: "डाटा एंट्री के लिए टाइपिंग अभ्यास",
    metaTitle: "Data Entry Typing Test — Invoices, Forms, KPH & 10-Key Numpad Practice",
    description: "Free data-entry practice: invoices, GST lines, addresses, PIN codes, employee records and the 10-key numeric keypad test in keystrokes per hour (KPH). Built for DEO exams and office jobs.",
    intro: "Data entry is about numbers, codes and exact copying, measured in key depressions per hour. Practice forms, invoices and the numeric keypad separately — they are different skills.",
    introHi: "डाटा एंट्री में अंक, कोड और सटीक नकल महत्वपूर्ण है, जिसे प्रति घंटा कुंजी दबाव से मापा जाता है। फॉर्म, बिल और नमपैड का अलग-अलग अभ्यास करें।",
    modes: [
      { mode: "data", label: "Invoices, forms & records", labelHi: "बिल, फॉर्म और रिकॉर्ड" },
      { mode: "mixed", label: "Letters + numbers + symbols", labelHi: "अक्षर + अंक + चिह्न" },
    ],
    benchmarks: [
      { label: "SSC CHSL DEO", labelHi: "SSC CHSL DEO", value: "8,000 KDPH" },
      { label: "10-key data entry jobs", labelHi: "10-की डाटा एंट्री नौकरी", value: "9,000–12,000 KPH" },
    ],
    expanderSet: "clerk",
    tools: [
      { href: "/10-key-test", label: "10-key numpad test (KPH)", labelHi: "10-की नमपैड टेस्ट (KPH)" },
      { href: "/exams/ssc-chsl-deo-typing-test", label: "SSC CHSL DEO skill test", labelHi: "SSC CHSL DEO कौशल परीक्षा" },
      { href: "/word-excel-practice", label: "Excel-style data entry", labelHi: "एक्सेल जैसी डाटा एंट्री" },
    ],
    faqs: [
      { q: "What is KPH / KDPH?", a: "Key depressions (keystrokes) per hour. Every key press counts, including spaces. 8,000 KDPH is roughly 27 WPM of accurate typing." },
      { q: "Should I use the number row or the numpad?", a: "For long lists of numbers the numpad is much faster. The 10-key test tells you which one you used." },
    ],
  },
];

export const professionBySlug = (s: string) => PROFESSIONS.find((p) => p.slug === s);
