/**
 * Devanagari text validator — used for BOTH AI-generated and template
 * passages (and admin uploads) before they reach users.
 * Catches the typical breakages: broken matra order, double matras, stray
 * halants, mixed scripts inside a word, non-NFC text, absurd word lengths.
 */

const MATRA = "ा-ौॢॣ";
const SIGNS = "ऀ-ः़";
const CONS = "क-हक़-य़";

export interface ValidationResult {
  ok: boolean;
  problems: string[];
  /** Share of Devanagari letters among all letters (0–1). */
  devanagariShare: number;
}

export function validateDevanagari(text: string, opts: { minShare?: number } = {}): ValidationResult {
  const problems: string[] = [];
  if (text !== text.normalize("NFC")) problems.push("text is not NFC-normalised");
  // Matra at the start of a word or right after a space/punctuation.
  if (new RegExp(`(^|[\\s,.।;:!?()"'])[${MATRA}]`, "u").test(text)) problems.push("vowel sign without a consonant");
  // Two dependent vowel signs in a row (e.g. ाे) — invalid in Hindi.
  if (new RegExp(`[${MATRA}][${MATRA}]`, "u").test(text)) problems.push("two vowel signs in a row");
  // Halant followed by a vowel sign or space in the middle of text.
  if (new RegExp(`्[${MATRA}${SIGNS}]`, "u").test(text)) problems.push("halant followed by a vowel sign");
  // Latin letters glued to Devanagari inside one word.
  if (/[ऀ-ॿ][A-Za-z]|[A-Za-z][ऀ-ॿ]/u.test(text)) problems.push("mixed Latin and Devanagari inside a word");
  // Very long "words" usually mean missing spaces.
  if (text.split(/\s+/).some((w) => [...w].length > 28)) problems.push("a word is longer than 28 characters");
  // Nukta not after a consonant.
  if (new RegExp(`(^|[^${CONS}])़`, "u").test(text)) problems.push("nukta without a consonant");

  const letters = text.match(/\p{L}/gu) || [];
  const deva = text.match(/[ऀ-ॿ]/gu) || [];
  const share = letters.length ? deva.length / letters.length : 0;
  if (share < (opts.minShare ?? 0.85)) problems.push(`only ${Math.round(share * 100)}% of letters are Devanagari`);
  return { ok: problems.length === 0, problems, devanagariShare: share };
}
