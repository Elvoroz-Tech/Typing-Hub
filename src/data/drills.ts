import { rng, shuffle } from "@/lib/shared/textgen";

export interface Drill {
  id: string;
  title: string;
  keys: string;
  group: "Rows" | "Hands & fingers" | "Numbers & symbols" | "Patterns" | "Hindi (Inscript)";
  hint: string;
  /** Use real words containing these letters where possible. */
  words?: string[];
  hindi?: boolean;
}

export const DRILLS: Drill[] = [
  { id: "home", title: "Home row", keys: "asdfjkl;", group: "Rows", hint: "Fingers rest on A S D F and J K L ; — feel the bumps on F and J.", words: ["ask", "dad", "lad", "sad", "fall", "flask", "salad", "alas", "glad", "add", "all"] },
  { id: "home-gh", title: "Home row + G H", keys: "asdfghjkl;", group: "Rows", hint: "Index fingers stretch sideways to G and H, then return home.", words: ["has", "had", "dash", "half", "gash", "shall", "glass", "flash", "hall"] },
  { id: "top", title: "Top row", keys: "qwertyuiop", group: "Rows", hint: "Reach up from the home row and come straight back.", words: ["type", "write", "power", "quiet", "pretty", "tower", "query", "route", "equip"] },
  { id: "bottom", title: "Bottom row", keys: "zxcvbnm,./", group: "Rows", hint: "Curl fingers down; keep wrists still.", words: ["zinc", "civic", "mob", "venom", "bomb", "cab", "vex", "numb"] },
  { id: "left", title: "Left hand only", keys: "qwertasdfgzxcvb", group: "Hands & fingers", hint: "All these words use only the left hand.", words: ["street", "water", "great", "after", "desert", "career", "bread", "taxes", "award", "faster"] },
  { id: "right", title: "Right hand only", keys: "yuiophjklnm", group: "Hands & fingers", hint: "All these words use only the right hand.", words: ["only", "pump", "holy", "joy", "kiln", "ink", "plum", "union", "opinion", "phylum"] },
  { id: "index", title: "Index fingers", keys: "rtfgvbyuhjnm", group: "Hands & fingers", hint: "Your strongest fingers cover two columns each.", words: ["bunny", "tuft", "fury", "jump", "much", "hunt", "trunk", "bring"] },
  { id: "pinky", title: "Little fingers", keys: "qaz;p/", group: "Hands & fingers", hint: "Weak fingers need slow, accurate reps.", words: ["quiz", "pizza", "zap", "quaff", "plaza", "aqua"] },
  { id: "numbers", title: "Number row", keys: "1234567890", group: "Numbers & symbols", hint: "Reach up two rows; use the same finger as the letter below." },
  { id: "symbols", title: "Common symbols", keys: "!@#$%&*()-+=", group: "Numbers & symbols", hint: "Hold Shift with the opposite little finger." },
  { id: "punct", title: "Punctuation", keys: ",.;:'\"?!", group: "Numbers & symbols", hint: "Exam passages are full of commas and full stops." },
  { id: "bigrams", title: "Common pairs", keys: "th he in er an re on at en nd", group: "Patterns", hint: "The letter pairs that appear most in English.", words: ["the", "then", "there", "inner", "and", "rent", "near", "atone", "end", "hand"] },
  { id: "capitals", title: "Capital letters", keys: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", group: "Patterns", hint: "Shift with the opposite hand — never the same hand as the letter." },
  { id: "hi-home", title: "Inscript home row", keys: "ोे्िुपरकतचट", group: "Hindi (Inscript)", hint: "Mangal/Inscript home row: ो े ् ि ु | प र क त च ट", hindi: true },
  { id: "hi-top", title: "Inscript top row", keys: "ौैाीूबहगदजड", group: "Hindi (Inscript)", hint: "Matras on the left, consonants on the right.", hindi: true },
  { id: "hi-bottom", title: "Inscript bottom row", keys: "ॆंमनवलस,.य", group: "Hindi (Inscript)", hint: "Includes anusvara (ं) and the common म न स य.", hindi: true },
];

export const drillById = (id: string) => DRILLS.find((d) => d.id === id);

/** Build drill text: real words when available, plus pseudo-words from the key set. */
export function drillText(keys: string, words: string[] = [], count = 40, seed = Date.now()): string {
  const r = rng(seed);
  const chars = [...new Set([...keys.replace(/\s+/g, "")])];
  const pairs = keys.includes(" ") ? keys.split(/\s+/) : null;
  const out: string[] = [];
  const pool = shuffle(words, r);
  for (let i = 0; i < count; i++) {
    if (pool.length && r() < 0.55) {
      out.push(pool[i % pool.length]);
      continue;
    }
    if (pairs) {
      out.push(pairs[Math.floor(r() * pairs.length)] + pairs[Math.floor(r() * pairs.length)]);
      continue;
    }
    const len = 2 + Math.floor(r() * 4);
    let w = "";
    for (let j = 0; j < len; j++) w += chars[Math.floor(r() * chars.length)];
    out.push(w);
  }
  return out.join(" ");
}
