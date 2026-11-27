/**
 * Mistake explainer — rule-based (works fully without AI).
 *
 * Every marked word in the review carries a rule id from the scoring engine.
 * This turns it into a plain-language explanation in English or Hindi, with
 * the scoring rule of the exam model and a practical tip.
 */

import type { ErrorModel } from "@/data/exams";
import type { MistakeRule, ReviewItem } from "@/lib/shared/scoring";

export interface Explanation {
  title: string;
  why: string;
  rule: string;
  tip: string;
  cost: string;
}

type L = "en" | "hi";

const T: Record<Exclude<MistakeRule, "ok">, { en: Omit<Explanation, "cost">; hi: Omit<Explanation, "cost"> }> = {
  omission: {
    en: { title: "Missing word", why: "You skipped “{target}”.", rule: "Leaving out a word of the passage is a FULL mistake.", tip: "Keep a finger or the cursor on your place in the passage. If you lose your place, re-read the last 3–4 words you typed." },
    hi: { title: "शब्द छूट गया", why: "आपने “{target}” छोड़ दिया।", rule: "अनुच्छेद का कोई शब्द छोड़ना पूरी गलती (Full mistake) है।", tip: "अनुच्छेद में अपनी जगह पर नज़र रखें। जगह खो जाए तो पिछले 3–4 टाइप किए शब्द दोबारा पढ़ें।" },
  },
  addition: {
    en: { title: "Extra word", why: "You typed “{typed}”, which is not in the passage.", rule: "Adding a word that is not in the passage is a FULL mistake.", tip: "Don't repeat words when you look back at the passage. Type only what you see." },
    hi: { title: "अतिरिक्त शब्द", why: "आपने “{typed}” टाइप किया, जो अनुच्छेद में नहीं है।", rule: "अनुच्छेद में न होने वाला शब्द जोड़ना पूरी गलती है।", tip: "अनुच्छेद की ओर दोबारा देखते समय शब्द न दोहराएँ। जो दिखे वही टाइप करें।" },
  },
  substitution: {
    en: { title: "Wrong word", why: "You typed “{typed}” instead of “{target}”.", rule: "A different word in place of the correct one is a FULL mistake. Two words joined (missing space) also count here.", tip: "Read word by word, not letter by letter. If you notice a wrong word immediately, fixing it with Backspace (when allowed) is worth it." },
    hi: { title: "गलत शब्द", why: "आपने “{target}” की जगह “{typed}” टाइप किया।", rule: "सही शब्द की जगह दूसरा शब्द पूरी गलती है। दो शब्द जुड़ जाना (स्पेस छूटना) भी इसी में गिना जाता है।", tip: "अक्षर-अक्षर नहीं, शब्द-शब्द पढ़ें। गलत शब्द तुरंत दिखे तो (अनुमति हो तो) बैकस्पेस से ठीक करना फायदेमंद है।" },
  },
  punctuation: {
    en: { title: "Punctuation", why: "“{target}” was typed as “{typed}” — a comma, full stop or other mark is different.", rule: "A punctuation difference is a HALF mistake.", tip: "Watch the end of every word for , . ; : and brackets. Practice the Symbols mode for a few minutes daily." },
    hi: { title: "विराम चिह्न", why: "“{target}” को “{typed}” टाइप किया — अल्पविराम, पूर्ण विराम या कोई चिह्न अलग है।", rule: "विराम चिह्न का अंतर आधी गलती (Half mistake) है।", tip: "हर शब्द के अंत पर , । ; : और कोष्ठक देखें। रोज़ कुछ मिनट चिह्नों का अभ्यास करें।" },
  },
  capitalization: {
    en: { title: "Capital letter", why: "“{target}” was typed as “{typed}” — capital/small letter is different.", rule: "A wrong capital or small letter is a HALF mistake.", tip: "Press Shift with the little finger of the OPPOSITE hand. Capitals usually come after a full stop and in names." },
    hi: { title: "बड़ा/छोटा अक्षर", why: "“{target}” को “{typed}” टाइप किया — बड़ा/छोटा अक्षर अलग है।", rule: "गलत बड़ा या छोटा अक्षर आधी गलती है।", tip: "Shift को दूसरे हाथ की छोटी उँगली से दबाएँ। पूर्ण विराम के बाद और नामों में बड़ा अक्षर आता है।" },
  },
  spelling: {
    en: { title: "Spelling slip", why: "“{target}” was typed as “{typed}” — one letter is wrong, missing, extra or swapped.", rule: "A one-letter slip in an otherwise correct word is a HALF mistake.", tip: "These come from speed. Try the same passage again 5 WPM slower — accuracy first, speed follows." },
    hi: { title: "वर्तनी की चूक", why: "“{target}” को “{typed}” टाइप किया — एक अक्षर गलत, छूटा, ज़्यादा या आगे-पीछे है।", rule: "बाकी सही शब्द में एक अक्षर की चूक आधी गलती है।", tip: "यह जल्दबाज़ी से होता है। वही अनुच्छेद 5 WPM धीमे दोबारा करें — पहले शुद्धता, गति अपने-आप आएगी।" },
  },
};

const fill = (s: string, it: ReviewItem) => s.replaceAll("{target}", it.target || "—").replaceAll("{typed}", it.typed || "—");

export function explainMistake(item: ReviewItem, model: ErrorModel, lang: L = "en"): Explanation | null {
  if (item.rule === "ok") return null;
  const e = T[item.rule][lang];
  const full = item.verdict === "full";
  let cost: string;
  if (model === "aiims-penalty") cost = lang === "hi" ? "AIIMS नियम: हर गलती पर 50 स्ट्रोक काटे जाते हैं।" : "AIIMS rule: 50 strokes are deducted for every mistake.";
  else if (model === "char-net") cost = lang === "hi" ? "इस परीक्षा में अक्षर गिने जाते हैं: हर गलत अक्षर आपकी नेट गति घटाता है।" : "This exam counts characters: every wrong character reduces your net speed.";
  else cost = full ? (lang === "hi" ? "कीमत: 1 शब्द आपकी नेट गति से घटेगा।" : "Cost: 1 word is taken off your net speed.") : lang === "hi" ? "कीमत: ½ शब्द आपकी नेट गति से घटेगा।" : "Cost: ½ word is taken off your net speed.";
  return { title: e.title, why: fill(e.why, item), rule: e.rule, tip: e.tip, cost };
}

/** Plain-language formula text for the report. */
export function formulaText(model: ErrorModel, lang: L = "en") {
  const en: Record<ErrorModel, string> = {
    "ssc-word": "Net speed = (words typed − full mistakes − ½ × half mistakes) ÷ minutes. Mistake % = mistakes ÷ words typed × 100.",
    "aiims-penalty": "Net speed = (keystrokes − 50 × mistakes) ÷ 5 ÷ minutes.",
    "char-net": "Net speed = (characters typed − wrong characters) ÷ 5 ÷ minutes. Error % = wrong characters ÷ characters typed × 100.",
    "gross-only": "Speed = words typed ÷ minutes (practice preset — mistakes shown but not deducted).",
  };
  const hi: Record<ErrorModel, string> = {
    "ssc-word": "नेट गति = (टाइप किए शब्द − पूरी गलतियाँ − ½ × आधी गलतियाँ) ÷ मिनट। गलती % = गलतियाँ ÷ टाइप किए शब्द × 100।",
    "aiims-penalty": "नेट गति = (कुल स्ट्रोक − 50 × गलतियाँ) ÷ 5 ÷ मिनट।",
    "char-net": "नेट गति = (टाइप किए अक्षर − गलत अक्षर) ÷ 5 ÷ मिनट। त्रुटि % = गलत अक्षर ÷ टाइप किए अक्षर × 100।",
    "gross-only": "गति = टाइप किए शब्द ÷ मिनट (अभ्यास प्रीसेट — गलतियाँ दिखती हैं पर घटाई नहीं जातीं)।",
  };
  return lang === "hi" ? hi[model] : en[model];
}
