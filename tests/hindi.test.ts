import { test } from "node:test";
import assert from "node:assert/strict";
import { krutiToUnicode, lastSyllableStart } from "@/lib/shared/hindi/remington";
import { inscriptChar, toScript } from "@/lib/shared/hindi/inscript";
import { validateDevanagari } from "@/lib/shared/hindi/validate";

const REM: [string, string][] = [
  ["dk;Z", "कार्य"], ["fdrkc", "किताब"], ["jke", "राम"], ["Hkkjr", "भारत"], ["fgUnh", "हिन्दी"], ["ijh{kk", "परीक्षा"],
  ["LorU=", "स्वतन्त्र"], ["vkSj", "और"], ["dk;Zdze", "कार्यक्रम"], ["/keZ", "धर्म"], ["fo|ky;", "विद्यालय"], ["dhfrZ", "कीर्ति"],
  ["fLFkfr", "स्थिति"], ["lwpuk", "सूचना"], ["ljdkj", "सरकार"], ["U;k;ky;", "न्यायालय"], ["vkosnu", "आवेदन"], ["Jfed", "श्रमिक"],
  ["Kku", "ज्ञान"], ["iz/kkuea=h", "प्रधानमंत्री"], ["vf/kdkjh", "अधिकारी"], ["xzke", "ग्राम"], ["fnukad", "दिनांक"], ["ea=ky;", "मंत्रालय"],
  ["ijh{kk dk ifj.kke", "परीक्षा का परिणाम"],
];

test("Remington / Kruti Dev keystrokes convert to correct Unicode", () => {
  for (const [keys, want] of REM) assert.equal(krutiToUnicode(keys), want.normalize("NFC"), keys);
});

test("Remington syllable boundary keeps reph and pre-base i pending", () => {
  assert.equal(lastSyllableStart("dk;Z"), 2); // य + reph still editable
  assert.equal(lastSyllableStart("fLo"), 0); // ि + स् + व is one syllable
  assert.equal(lastSyllableStart("dk "), 3); // space commits everything
});

test("Inscript map + Indic script shift", () => {
  assert.equal(inscriptChar("KeyK", false), "क");
  assert.equal(inscriptChar("Digit7", true), "क्ष");
  assert.equal(toScript("क", "gurmukhi"), "ਕ");
  assert.equal(toScript("क", "gujarati"), "ક");
  assert.equal(toScript("क", "bengali"), "ক");
  assert.equal(toScript("।", "bengali"), "।");
});

test("Devanagari validator", () => {
  assert.ok(validateDevanagari("भारत सरकार ने नई योजना शुरू की है।").ok);
  assert.ok(!validateDevanagari("भारत ाे सरकार").ok);
  assert.ok(!validateDevanagari("भारतabc सरकार").ok);
});
