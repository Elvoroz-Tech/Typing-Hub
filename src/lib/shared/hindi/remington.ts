/**
 * Remington (GAIL) / Kruti Dev keyboard → Unicode Devanagari.
 *
 * On a Remington/Kruti Dev keyboard every key produces a GLYPH in visual
 * order: ि (key f) is typed BEFORE its consonant, half letters have their own
 * keys (D = क्), "half + ा" makes the full letter (Dk = क), and the reph
 * (र्, key Z) is typed AFTER the syllable it sits on (dk;Z = कार्य).
 *
 * `krutiToUnicode` converts such a keystroke string (or text typed with the
 * legacy Kruti Dev 010 font) into correct Unicode, so it doubles as the
 * Kruti Dev → Unicode converter. Output is NFC Unicode — no font is shipped.
 */

const PRE_I = "";
const REPH = "";

/** Key → glyph (Kruti Dev 010 / Remington GAIL). */
export const REMINGTON_MAP: Record<string, string> = {
  // number row
  "`": "ृ", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", "0": "0", "-": ".", "=": "त्र",
  "~": "्", "!": "!", "@": "/", "#": "रु", "$": "+", "%": "ः", "^": "‘", "&": "-", "*": "’", "(": ";", ")": "द्ध", _: "ऋ", "+": "़",
  // top row
  q: "ु", w: "ू", e: "म", r: "त", t: "ज", y: "ल", u: "न", i: "प", o: "व", p: "च", "[": "ख्", "]": ",", "\\": "?",
  Q: "फ", W: "ॅ", E: "म्", R: "त्", T: "ज्", Y: "ल्", U: "न्", I: "प्", O: "व्", P: "च्", "{": "क्ष्", "}": "द्व", "|": "द्य",
  // home row
  a: "ं", s: "े", d: "क", f: PRE_I, g: "ह", h: "ी", j: "र", k: "ा", l: "स", ";": "य", "'": "श्",
  A: "।", S: "ै", D: "क्", F: "थ्", G: "ळ", H: "भ्", J: "श्र", K: "ज्ञ", L: "स्", ":": "रू", '"': "ष्",
  // bottom row
  z: "्र", x: "ग", c: "ब", v: "अ", b: "इ", n: "द", m: "उ", ",": "ए", ".": "ण्", "/": "ध्",
  Z: REPH, X: "ग्", C: "ब्", V: "ट", B: "ठ", N: "छ", M: "ड", "<": "ढ", ">": "झ", "?": "घ्",
  " ": " ",
};

/** Token classes used to decide where a syllable starts (for live typing). */
type Cls = "C" | "H" | "V" | "F" | "M" | "B";
const CLS: Record<string, Cls> = {};
for (const [k, v] of Object.entries(REMINGTON_MAP)) {
  if (v === PRE_I) CLS[k] = "F";
  else if (v === REPH) CLS[k] = "M";
  else if (/^[क-हक़-य़]/.test(v) && v.endsWith("्")) CLS[k] = "H";
  else if (/^[क-हक़-य़]/.test(v)) CLS[k] = "C";
  else if (/^[ऄ-औ]/.test(v)) CLS[k] = "V";
  else if (/^[ऀ-ःऺ-ॏॢॣ]/.test(v)) CLS[k] = "M";
  else CLS[k] = "B";
}

const CONS = /[क-हक़-य़]/;
const SIGN = /[ऀ-ःऺ-ौॎॏॕ-ॗॢॣ़]/;

/** Convert a Remington/Kruti Dev keystroke string to Unicode Devanagari. */
export function krutiToUnicode(input: string): string {
  // 1. glyph map
  let s = "";
  for (const ch of input) s += REMINGTON_MAP[ch] ?? ch;

  // 2. half letter + ा = full letter (Dk → क, {k → क्ष, .k → ण)
  s = s.replace(/्ा/g, "");

  // 3. independent vowel combinations
  s = s
    .replace(/अा/g, "आ")
    .replace(/आे/g, "ओ")
    .replace(/आै/g, "औ")
    .replace(/आॅ/g, "ऑ")
    .replace(/एे/g, "ऐ")
    .replace(/इ/g, "ई")
    .replace(/ाे/g, "ो")
    .replace(/ाै/g, "ौ")
    .replace(/ाॅ/g, "ॉ")
    .replace(/ेा/g, "ो")
    .replace(/ैा/g, "ौ");

  // 4. pre-base ि: move after the following consonant cluster (fLo → स्वि)
  let out = [...s];
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== PRE_I) continue;
    let j = i + 1;
    if (j < out.length && CONS.test(out[j]!)) {
      j++;
      if (out[j] === "़") j++;
      while (out[j] === "्" && j + 1 < out.length && CONS.test(out[j + 1]!)) {
        j += 2;
        if (out[j] === "़") j++;
      }
      out.splice(i, 1);
      out.splice(j - 1, 0, "ि");
    } else {
      out[i] = "ि"; // dangling (nothing typed after it yet)
    }
  }

  // 5. reph: र् goes before the cluster it was typed after (dk;Z → कार्य)
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== REPH) continue;
    let k = i - 1;
    while (k >= 0 && SIGN.test(out[k]!)) k--;
    if (k >= 0 && CONS.test(out[k]!)) {
      while (k - 2 >= 0 && out[k - 1] === "्" && CONS.test(out[k - 2]!)) k -= 2;
      out.splice(i, 1);
      out.splice(k, 0, "र", "्");
      i++;
    } else {
      out.splice(i, 1, "र", "्");
      i++;
    }
  }

  // 6. tidy: ं before matra typed out of order (कं + ा → कां)
  return out.join("").replace(/ं([ािीुूेैोौ])/g, "$1ं").normalize("NFC");
}

/** Index in the keystroke buffer where the last (still editable) syllable starts. */
export function lastSyllableStart(buf: string): number {
  let start = 0;
  let prev: Cls | null = null;
  for (let i = 0; i < buf.length; i++) {
    const c = CLS[buf[i]!] ?? "B";
    if (c === "B") {
      start = i + 1;
    } else if ((c === "C" || c === "H" || c === "V" || c === "F") && prev !== "F" && prev !== "H") {
      start = i;
    }
    prev = c;
  }
  return start;
}

/** For the on-screen keyboard legend. */
export const REMINGTON_LEGEND = REMINGTON_MAP;
