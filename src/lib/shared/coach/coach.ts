/**
 * Coach — rule-based "your next 3 steps" after every test (no AI needed).
 *
 * ~40 rules look at the result (speed vs target, mistake types, rhythm,
 * stamina, fingers, rows, Hindi matras/conjuncts, backspace habits …). Each
 * rule that fires gets an impact score; the top 3 are shown, each with a
 * concrete drill link. Deterministic and instant. When an AI key exists the
 * AI only rewrites the wording of the SAME facts (see /api/ai/coach).
 */

import { keyForChar, KEYS, type Finger } from "@/data/keyboard";

export interface CoachInput {
  lang: "en" | "hi";
  hindiTyping?: boolean;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  backspaces: number;
  totalKeystrokes: number;
  errorKeystrokes: number;
  elapsedSec: number;
  samples: { t: number; wpm: number; raw: number; errors?: number }[];
  problemKeys: Record<string, number>;
  confusions: Record<string, number>;
  typed: string;
  pauses?: number;
  backspaceAllowed?: boolean;
  realExamMode?: boolean;
  exam?: {
    required: number;
    netWpm: number;
    errorPct: number;
    allowance: number | null;
    passed: boolean;
    official: boolean;
    full: number;
    half: number;
    reasons: { omission: number; substitution: number; addition: number; punctuation: number; capitalization: number; spelling: number };
  } | null;
}

export interface CoachTip {
  id: string;
  title: string;
  text: string;
  drill?: { href: string; label: string };
  impact: number;
}

type Rule = (i: CoachInput, L: (en: string, hi: string) => string) => Omit<CoachTip, "id"> | null;

const FINGER_HI: Record<Finger, string> = { lp: "बाएँ हाथ की छोटी उँगली", lr: "बाएँ हाथ की अनामिका", lm: "बाएँ हाथ की मध्यमा", li: "बाएँ हाथ की तर्जनी", lt: "बायाँ अँगूठा", rt: "दायाँ अँगूठा", ri: "दाएँ हाथ की तर्जनी", rm: "दाएँ हाथ की मध्यमा", rr: "दाएँ हाथ की अनामिका", rp: "दाएँ हाथ की छोटी उँगली" };
const FINGER_EN: Record<Finger, string> = { lp: "left little finger", lr: "left ring finger", lm: "left middle finger", li: "left index finger", lt: "left thumb", rt: "right thumb", ri: "right index finger", rm: "right middle finger", rr: "right ring finger", rp: "right little finger" };

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const topKeys = (o: Record<string, number>, n = 4) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const MATRAS = new Set(["ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ", "ं", "ँ", "ृ", "ॉ"]);

function thirds(samples: CoachInput["samples"]) {
  const s = samples.filter((x) => x.raw > 0);
  if (s.length < 30) return null;
  const n = Math.floor(s.length / 3);
  const avg = (a: typeof s) => a.reduce((x, y) => x + y.raw, 0) / Math.max(1, a.length);
  return { first: avg(s.slice(0, n)), mid: avg(s.slice(n, 2 * n)), last: avg(s.slice(2 * n)) };
}

const RULES: Record<string, Rule> = {
  // ── Speed vs target ──────────────────────────────────────────────────
  closeToPass: (i, L) => {
    if (!i.exam || i.exam.passed) return null;
    const gap = i.exam.required - i.exam.netWpm;
    if (gap <= 0 || gap > 3) return null;
    return { impact: 95, title: L(`Only ${gap.toFixed(1)} WPM to go`, `बस ${gap.toFixed(1)} WPM और`), text: L("You are very close. Do two more full-length tests today at the same pace — most candidates gain 2–3 WPM within a week of daily full tests.", "आप बहुत करीब हैं। आज इसी गति से दो और पूरे समय के टेस्ट दें — रोज़ पूरे टेस्ट से एक हफ्ते में 2–3 WPM बढ़ जाती है।"), drill: { href: "/exams", label: L("Take another full test", "एक और पूरा टेस्ट") } };
  },
  midGap: (i, L) => {
    if (!i.exam || i.exam.passed) return null;
    const gap = i.exam.required - i.exam.netWpm;
    if (gap <= 3 || gap > 10) return null;
    return { impact: 80, title: L(`Build ${Math.ceil(gap)} WPM of speed`, `${Math.ceil(gap)} WPM गति बढ़ाएँ`), text: L("Split practice: 10 minutes of common-word drills at a slightly faster pace than comfortable, then one full test. Repeat daily.", "अभ्यास बाँटें: 10 मिनट आम शब्दों का अभ्यास थोड़ी तेज़ गति पर, फिर एक पूरा टेस्ट। रोज़ दोहराएँ।"), drill: { href: "/drills", label: L("Speed drills", "गति अभ्यास") } };
  },
  bigGap: (i, L) => {
    if (!i.exam || i.exam.passed) return null;
    const gap = i.exam.required - i.exam.netWpm;
    if (gap <= 10) return null;
    return { impact: 85, title: L("Strengthen the basics first", "पहले बुनियाद मज़बूत करें"), text: L("You need more than 10 WPM. Spend a week on finger drills (home row → top row → bottom row) without looking at the keyboard. Speed comes after correct finger habits.", "आपको 10 WPM से ज़्यादा चाहिए। एक हफ्ता कीबोर्ड देखे बिना उँगली अभ्यास करें (बीच की पंक्ति → ऊपर → नीचे)। सही आदत के बाद गति अपने-आप आती है।"), drill: { href: "/drills", label: L("Finger drills", "उँगली अभ्यास") } };
  },
  // ── Mistake limit ────────────────────────────────────────────────────
  overLimit: (i, L) => {
    if (!i.exam || i.exam.allowance == null || i.exam.errorPct <= i.exam.allowance) return null;
    return { impact: 98, title: L("Too many mistakes — slow down a little", "गलतियाँ ज़्यादा — थोड़ा धीमे करें"), text: L(`Your mistakes are ${i.exam.errorPct}% (limit ${i.exam.allowance}%). Mistakes fail you even at high speed. Type 3–5 WPM slower and read each word fully before typing it.`, `आपकी गलतियाँ ${i.exam.errorPct}% हैं (सीमा ${i.exam.allowance}%)। ज़्यादा गति पर भी गलतियाँ फेल कर देती हैं। 3–5 WPM धीमे टाइप करें और हर शब्द पूरा पढ़कर टाइप करें।`) };
  },
  nearLimit: (i, L) => {
    if (!i.exam || i.exam.allowance == null) return null;
    const d = i.exam.allowance - i.exam.errorPct;
    if (d < 0 || d > 1.2) return null;
    return { impact: 70, title: L("Mistakes are right at the limit", "गलतियाँ सीमा के बिल्कुल पास"), text: L("One bad minute on exam day can push you over. Aim for at least 2% below the limit in practice.", "परीक्षा के दिन एक खराब मिनट आपको सीमा से ऊपर ले जा सकता है। अभ्यास में सीमा से कम से कम 2% नीचे रहें।") };
  },
  // ── Mistake types ────────────────────────────────────────────────────
  omissions: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.omission < 3 || r.omission < r.substitution) return null;
    return { impact: 75, title: L("You are skipping words", "आप शब्द छोड़ रहे हैं"), text: L(`${r.omission} words were missed. Each one is a FULL mistake. Keep your eyes moving word by word and re-read the last few words if you lose your place.`, `${r.omission} शब्द छूट गए। हर एक पूरी गलती है। नज़र शब्द-दर-शब्द चलाएँ और जगह खोने पर पिछले कुछ शब्द दोबारा पढ़ें।`) };
  },
  additions: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.addition < 3) return null;
    return { impact: 65, title: L("Extra words are creeping in", "अतिरिक्त शब्द आ रहे हैं"), text: L("You typed words that are not in the passage — usually by repeating a word after looking back. Pause your eyes, not your fingers.", "आपने ऐसे शब्द टाइप किए जो अनुच्छेद में नहीं हैं — अक्सर पीछे देखने के बाद शब्द दोहराने से। उँगलियाँ नहीं, नज़र रोकें।") };
  },
  substitutions: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.substitution < 4) return null;
    return { impact: 68, title: L("Wrong words: read before you type", "गलत शब्द: पढ़कर टाइप करें"), text: L("Many words were replaced by others (or joined because a space was missed). Read the whole word before typing; don't guess from the first letters.", "कई शब्द दूसरे शब्दों से बदल गए (या स्पेस छूटने से जुड़ गए)। पूरा शब्द पढ़कर टाइप करें; पहले अक्षरों से अंदाज़ा न लगाएँ।") };
  },
  capitals: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.capitalization < 2 || i.hindiTyping) return null;
    return { impact: 55, title: L("Capital letters", "बड़े अक्षर"), text: L("Half mistakes from wrong capitals. Use the Shift key of the opposite hand, and watch for capitals after every full stop and in names.", "गलत बड़े अक्षरों से आधी गलतियाँ। दूसरे हाथ का Shift इस्तेमाल करें, और हर पूर्ण विराम के बाद तथा नामों में बड़े अक्षर पर ध्यान दें।"), drill: { href: "/drills?d=capitals", label: L("Capitals drill", "बड़े अक्षर अभ्यास") } };
  },
  punctuation: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.punctuation < 2) return null;
    return { impact: 52, title: L("Commas and full stops", "अल्पविराम और पूर्ण विराम"), text: L("Punctuation slips cost half marks each. Look at the END of every word for a comma, full stop or bracket.", "हर विराम चिह्न की चूक आधी गलती है। हर शब्द के अंत में अल्पविराम, पूर्ण विराम या कोष्ठक देखें।"), drill: { href: "/drills?d=punctuation", label: L("Punctuation drill", "विराम चिह्न अभ्यास") } };
  },
  spelling: (i, L) => {
    const r = i.exam?.reasons;
    if (!r || r.spelling < 4) return null;
    return { impact: 60, title: L("Speed slips", "जल्दबाज़ी की चूक"), text: L("Lots of one-letter slips mean your fingers are ahead of your eyes. Retry the same passage 5 WPM slower — accuracy first.", "एक-अक्षर की कई चूक का मतलब है उँगलियाँ आँखों से आगे हैं। वही अनुच्छेद 5 WPM धीमे दोबारा करें — पहले शुद्धता।") };
  },
  // ── Backspace habits ─────────────────────────────────────────────────
  overCorrecting: (i, L) => {
    if (!i.totalKeystrokes || i.backspaces / i.totalKeystrokes < 0.08) return null;
    return { impact: 62, title: L("Too many backspaces", "बहुत ज़्यादा बैकस्पेस"), text: L(`You pressed Backspace ${i.backspaces} times. Every correction costs 2+ keystrokes. Fix only whole-word mistakes; ignore tiny slips if time is short.`, `आपने ${i.backspaces} बार बैकस्पेस दबाया। हर सुधार में 2+ कुंजियाँ लगती हैं। केवल पूरे शब्द की गलती सुधारें; समय कम हो तो छोटी चूक छोड़ दें।`) };
  },
  neverCorrecting: (i, L) => {
    if (i.backspaceAllowed === false || i.backspaces > 0 || !i.exam || i.exam.full < 6) return null;
    return { impact: 50, title: L("Fix wrong words straight away", "गलत शब्द तुरंत सुधारें"), text: L("Backspace is allowed in this exam. If you notice a wrong word immediately, fixing it turns a full mistake into nothing.", "इस परीक्षा में बैकस्पेस की अनुमति है। गलत शब्द तुरंत दिखे तो सुधारने से पूरी गलती खत्म हो जाती है।") };
  },
  noBackspaceExam: (i, L) => {
    if (i.backspaceAllowed !== false || i.accuracy >= 95) return null;
    return { impact: 66, title: L("No-backspace exam: accuracy is everything", "बिना बैकस्पेस वाली परीक्षा: शुद्धता ही सब कुछ"), text: L("You can't correct mistakes here (RRB style). Practice with Backspace OFF every day and type at a pace where you rarely miss.", "यहाँ गलती सुधार नहीं सकते (RRB जैसा)। रोज़ बैकस्पेस बंद करके अभ्यास करें और ऐसी गति रखें जिसमें गलती कम हो।") };
  },
  // ── Rhythm & stamina ─────────────────────────────────────────────────
  unsteady: (i, L) => {
    if (i.consistency >= 62 || i.elapsedSec < 45) return null;
    return { impact: 48, title: L("Keep a steady rhythm", "एक समान लय रखें"), text: L(`Your pace jumps up and down (consistency ${i.consistency}%). An even speed is faster overall. Try typing to a slow mental beat, like a clock ticking.`, `आपकी गति ऊपर-नीचे होती है (स्थिरता ${i.consistency}%)। एक समान गति कुल मिलाकर तेज़ होती है। मन में धीमी ताल रखें, जैसे घड़ी की टिक-टिक।`) };
  },
  stamina: (i, L) => {
    const th = thirds(i.samples);
    if (!th || th.first <= 0 || (th.first - th.last) / th.first < 0.15) return null;
    return { impact: 72, title: L("You slow down towards the end", "अंत में गति कम हो जाती है"), text: L(`Your speed drops about ${Math.round(((th.first - th.last) / th.first) * 100)}% in the last part. Build stamina: one full 10–15 minute test every day, and relax your shoulders and wrists.`, `आखिरी हिस्से में गति लगभग ${Math.round(((th.first - th.last) / th.first) * 100)}% गिरती है। सहनशक्ति बढ़ाएँ: रोज़ एक पूरा 10–15 मिनट का टेस्ट, और कंधे-कलाई ढीले रखें।`) };
  },
  slowStart: (i, L) => {
    const th = thirds(i.samples);
    if (!th || th.mid <= 0 || (th.mid - th.first) / th.mid < 0.2) return null;
    return { impact: 40, title: L("Warm up before the test", "टेस्ट से पहले वॉर्म-अप"), text: L("Your first minutes are much slower. Use the trial round (or a 1-minute warm-up) to get your fingers moving.", "शुरू के मिनट बहुत धीमे हैं। उँगलियाँ चलाने के लिए ट्रायल राउंड (या 1 मिनट का वॉर्म-अप) करें।") };
  },
  pauses: (i, L) => {
    if (!i.pauses || i.pauses < 4) return null;
    return { impact: 45, title: L("Long pauses", "लंबे ठहराव"), text: L(`You stopped for more than 2 seconds ${i.pauses} times. Read one or two words ahead while your fingers finish the current word.`, `आप ${i.pauses} बार 2 सेकंड से ज़्यादा रुके। उँगलियाँ जब मौजूदा शब्द पूरा करें, तब नज़र एक-दो शब्द आगे पढ़े।`) };
  },
  rushEnd: (i, L) => {
    const s = i.samples;
    if (s.length < 40) return null;
    const cut = Math.floor(s.length * 0.8);
    const before = s[cut]?.errors ?? 0;
    const after = (s[s.length - 1]?.errors ?? 0) - before;
    if (after < 6 || after < before * 0.6) return null;
    return { impact: 42, title: L("Don't rush the last minutes", "आखिरी मिनटों में जल्दबाज़ी न करें"), text: L("Mistakes jump near the end. Keep the same calm pace until the clock stops — extra speed at the end rarely helps.", "अंत में गलतियाँ बढ़ जाती हैं। घड़ी रुकने तक वही शांत गति रखें — अंत की जल्दी शायद ही काम आती है।") };
  },
  // ── Accuracy vs speed balance ────────────────────────────────────────
  lowAccuracy: (i, L) => {
    if (i.accuracy >= 92 || i.totalKeystrokes < 50) return null;
    return { impact: 78, title: L("Accuracy before speed", "गति से पहले शुद्धता"), text: L(`Accuracy ${i.accuracy}%. Below 92% the wrong keys cost more time than you gain. Use strict drills (they don't move on until you hit the right key).`, `शुद्धता ${i.accuracy}%। 92% से कम पर गलत कुंजियाँ जितना समय लेती हैं उतना आप बचाते नहीं। सख्त अभ्यास करें (सही कुंजी दबाने तक आगे नहीं बढ़ता)।`), drill: { href: "/drills", label: L("Strict drills", "सख्त अभ्यास") } };
  },
  accurateButSlow: (i, L) => {
    if (i.accuracy < 98 || !i.exam || i.exam.passed) return null;
    return { impact: 58, title: L("You can afford more speed", "आप गति बढ़ा सकते हैं"), text: L("Your accuracy is excellent. Push the pace a little — a few more small mistakes are fine within the limit.", "आपकी शुद्धता बहुत अच्छी है। गति थोड़ी बढ़ाएँ — सीमा के भीतर कुछ छोटी गलतियाँ चल जाती हैं।"), drill: { href: "/games", label: L("Speed games", "गति वाले खेल") } };
  },
  veryLowSpeed: (i, L) => {
    if (i.rawWpm >= 18 || i.elapsedSec < 30) return null;
    return { impact: 82, title: L("Learn touch typing step by step", "टच टाइपिंग कदम-दर-कदम सीखें"), text: L("Below 18 WPM, the fastest way up is learning finger positions properly. Start with the home row drill and the finger guide on.", "18 WPM से कम पर सबसे तेज़ तरीका है सही उँगली की जगह सीखना। बीच की पंक्ति के अभ्यास और उँगली गाइड से शुरू करें।"), drill: { href: "/drills", label: L("Home row drill", "बीच की पंक्ति") } };
  },
  // ── Keys / fingers / rows ────────────────────────────────────────────
  confusionPair: (i, L) => {
    const [pair, n] = topKeys(i.confusions, 1)[0] || [];
    if (!pair || (n ?? 0) < 3) return null;
    const [a, b] = pair.split("→");
    return { impact: 54, title: L(`“${a}” keeps becoming “${b}”`, `“${a}” बार-बार “${b}” बन रहा है`), text: L(`This happened ${n} times. Drill these two keys slowly together until each has its own finger feeling.`, `ऐसा ${n} बार हुआ। इन दोनों कुंजियों का धीरे-धीरे एक साथ अभ्यास करें, जब तक हर एक की उँगली पक्की न हो जाए।`), drill: { href: `/drills?keys=${encodeURIComponent(`${a}${b}`.replace(/␣/g, ""))}`, label: L("Drill these keys", "इन कुंजियों का अभ्यास") } };
  },
  weakFinger: (i, L) => {
    if (i.hindiTyping) return null;
    const byFinger: Partial<Record<Finger, number>> = {};
    for (const [k, n] of Object.entries(i.problemKeys)) {
      const hit = keyForChar(k === "␣" ? " " : k, "qwerty");
      const def = hit ? KEYS.find((x) => x.code === hit.code) : null;
      if (def && def.finger !== "lt" && def.finger !== "rt") byFinger[def.finger] = (byFinger[def.finger] || 0) + n;
    }
    const total = sum(byFinger as Record<string, number>);
    const [f, n] = (Object.entries(byFinger) as [Finger, number][]).sort((a, b) => b[1] - a[1])[0] || [];
    if (!f || !n || total < 8 || n / total < 0.35) return null;
    return { impact: 50, title: L(`Your ${FINGER_EN[f]} needs work`, `आपकी ${FINGER_HI[f]} पर काम करें`), text: L(`${Math.round((n / total) * 100)}% of your wrong keys belong to the ${FINGER_EN[f]}. Turn on the finger guide and practice that finger's keys.`, `आपकी ${Math.round((n / total) * 100)}% गलत कुंजियाँ ${FINGER_HI[f]} की हैं। उँगली गाइड चालू करें और उस उँगली की कुंजियों का अभ्यास करें।`), drill: { href: "/drills?d=fingers", label: L("Finger drill", "उँगली अभ्यास") } };
  },
  numberRow: (i, L) => {
    const n = Object.entries(i.problemKeys).filter(([k]) => /^\d$/.test(k)).reduce((a, [, v]) => a + v, 0);
    if (n < 4) return null;
    return { impact: 46, title: L("Numbers slow you down", "अंक आपको धीमा करते हैं"), text: L("Dates, amounts and section numbers appear in almost every exam passage. Practice the number row for 5 minutes a day.", "तिथियाँ, राशि और धारा संख्या लगभग हर परीक्षा अनुच्छेद में होती हैं। रोज़ 5 मिनट अंकों की पंक्ति का अभ्यास करें।"), drill: { href: "/drills?d=numbers", label: L("Number row drill", "अंक पंक्ति अभ्यास") } };
  },
  spaceErrors: (i, L) => {
    const n = i.problemKeys["␣"] || 0;
    if (n < 4) return null;
    return { impact: 57, title: L("Space bar mistakes", "स्पेस बार की गलतियाँ"), text: L("Missed or extra spaces join or split words — each becomes a FULL mistake. Press Space with your thumb firmly, once.", "छूटी या अतिरिक्त स्पेस शब्दों को जोड़ या तोड़ देती है — हर एक पूरी गलती बनती है। अँगूठे से स्पेस एक बार मज़बूती से दबाएँ।") };
  },
  doubleSpaces: (i, L) => {
    const n = (i.typed.match(/ {2,}/g) || []).length;
    if (n < 2) return null;
    return { impact: 56, title: L("Double spaces", "दोहरी स्पेस"), text: L(`You typed two spaces together ${n} times. In SSC this is a half mistake each time. If your keyboard does it by itself, run the keyboard check.`, `आपने ${n} बार दो स्पेस एक साथ टाइप कीं। SSC में हर बार यह आधी गलती है। अगर कीबोर्ड खुद ऐसा करता है तो कीबोर्ड जाँच चलाएँ।`), drill: { href: "/keyboard-check", label: L("Keyboard check", "कीबोर्ड जाँच") } };
  },
  // ── Hindi ────────────────────────────────────────────────────────────
  hindiMatras: (i, L) => {
    if (!i.hindiTyping) return null;
    const n = Object.entries(i.problemKeys).filter(([k]) => MATRAS.has(k)).reduce((a, [, v]) => a + v, 0);
    if (n < 4) return null;
    return { impact: 64, title: L("Matra mistakes", "मात्रा की गलतियाँ"), text: L("Most of your Hindi errors are matras (ि ी ु ू े ै ो ौ ं). Practice word pairs like कि–की, कुल–कूल, मेल–मैल slowly.", "आपकी ज़्यादातर हिंदी गलतियाँ मात्राओं (ि ी ु ू े ै ो ौ ं) की हैं। कि–की, कुल–कूल, मेल–मैल जैसे शब्द-जोड़ों का धीरे अभ्यास करें।"), drill: { href: "/drills?d=hindi", label: L("Hindi drills", "हिंदी अभ्यास") } };
  },
  hindiConjuncts: (i, L) => {
    if (!i.hindiTyping) return null;
    const n = (i.problemKeys["्"] || 0) + (i.confusions["्→ा"] || 0);
    if (n < 3) return null;
    return { impact: 58, title: L("Half letters and conjuncts", "आधे अक्षर और संयुक्ताक्षर"), text: L("Words like क्षेत्र, प्रशासन, स्वास्थ्य are tripping you. On Remington, learn the half-letter keys; on Inscript, practice the halant (्) key.", "क्षेत्र, प्रशासन, स्वास्थ्य जैसे शब्द आपको रोकते हैं। रेमिंगटन पर आधे अक्षरों की कुंजियाँ सीखें; इनस्क्रिप्ट पर हलंत (्) का अभ्यास करें।"), drill: { href: "/hindi-keyboard", label: L("Hindi keyboard chart", "हिंदी कीबोर्ड चार्ट") } };
  },
  hindiNukta: (i, L) => {
    if (!i.hindiTyping) return null;
    const n = (i.problemKeys["़"] || 0) + (i.problemKeys["ँ"] || 0);
    if (n < 2) return null;
    return { impact: 35, title: L("Nukta and chandrabindu", "नुक्ता और चंद्रबिंदु"), text: L("Small marks like ़ and ँ are being missed. Look closely at words like ज़रूरी, गाँव and पहुँच.", "़ और ँ जैसे छोटे चिह्न छूट रहे हैं। ज़रूरी, गाँव और पहुँच जैसे शब्द ध्यान से देखें।") };
  },
  // ── Next level ───────────────────────────────────────────────────────
  shortTest: (i, L) => {
    if (i.elapsedSec >= 240 || !i.exam) return null;
    return { impact: 44, title: L("Practice the full exam time", "परीक्षा का पूरा समय अभ्यास करें"), text: L("Short tests feel easy; the real test is 10–15 minutes. Do at least one full-length attempt every day.", "छोटे टेस्ट आसान लगते हैं; असली टेस्ट 10–15 मिनट का होता है। रोज़ कम से कम एक पूरा टेस्ट दें।") };
  },
  passedTryStrict: (i, L) => {
    if (!i.exam?.passed || i.realExamMode) return null;
    return { impact: 60, title: L("Now try Real Exam Mode", "अब असली परीक्षा मोड आज़माएँ"), text: L("You passed with help on screen. The real exam has no highlighting and no auto-scroll — practice that way so exam day feels familiar.", "आप स्क्रीन की मदद से पास हुए। असली परीक्षा में न रंग होता है न अपने-आप स्क्रॉल — वैसे ही अभ्यास करें ताकि परीक्षा का दिन जाना-पहचाना लगे।") };
  },
  passedWithMargin: (i, L) => {
    if (!i.exam?.passed || i.exam.netWpm < i.exam.required + 5) return null;
    return { impact: 38, title: L("Keep a safety margin", "सुरक्षा का अंतर बनाए रखें"), text: L("Great margin! Keep 5+ WPM above the requirement and switch passage styles (legal, data) so nothing surprises you.", "बहुत अच्छा अंतर! आवश्यकता से 5+ WPM ऊपर रहें और अनुच्छेद शैली (कानूनी, डाटा) बदलते रहें ताकि कुछ भी अचानक न लगे।") };
  },
  passedOnce: (i, L) => {
    if (!i.exam?.passed || !i.exam.official) return null;
    return { impact: 30, title: L("Make it a habit", "इसे आदत बनाएँ"), text: L("One pass is good; pass 8 of 10 full attempts and you're truly ready. Your readiness score tracks this.", "एक बार पास होना अच्छा है; 10 में से 8 पूरे प्रयास पास करें तब आप सच में तैयार हैं। आपका तैयारी स्कोर यही देखता है।") };
  },
};

/** Run every rule; return the top `n` tips (always at least one). */
export function coachTips(i: CoachInput, n = 3): CoachTip[] {
  const L = (en: string, hi: string) => (i.lang === "hi" ? hi : en);
  const out: CoachTip[] = [];
  for (const [id, rule] of Object.entries(RULES)) {
    try {
      const r = rule(i, L);
      if (r) out.push({ id, ...r });
    } catch {
      /* a broken rule must never break the results screen */
    }
  }
  out.sort((a, b) => b.impact - a.impact);
  if (!out.length) {
    out.push({
      id: "keepGoing",
      impact: 1,
      title: L("Keep practicing daily", "रोज़ अभ्यास जारी रखें"),
      text: L("No big problem found in this attempt. 20–30 minutes of daily practice keeps your speed growing.", "इस प्रयास में कोई बड़ी समस्या नहीं मिली। रोज़ 20–30 मिनट का अभ्यास गति बढ़ाता रहता है।"),
    });
  }
  return out.slice(0, n);
}

export const COACH_RULE_COUNT = Object.keys(RULES).length;

/** Count pauses > 2 s from the replay timeline. */
export function countPauses(timeline: [number, string | number][] | undefined, minGapMs = 2000): number {
  if (!timeline?.length) return 0;
  let n = 0;
  for (let k = 1; k < timeline.length; k++) if (timeline[k]![0] - timeline[k - 1]![0] > minGapMs) n++;
  return n;
}
