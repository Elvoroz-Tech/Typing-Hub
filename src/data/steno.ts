/**
 * Stenography presets (dictation → transcription on computer).
 * Figures are practice replicas of published patterns — verify your notice.
 */

import { sscSplit, type CategoryAllowance } from "@/lib/shared/categories";

export interface StenoPreset {
  id: string;
  name: string;
  nameHi: string;
  body: string;
  /** Dictation speed in words per minute. */
  wpm: number;
  dictationMin: number;
  /** Transcription time in minutes, per language. */
  transcriptionMin: { english: number; hindi: number };
  allowance: CategoryAllowance | null;
  style: "official" | "legal" | "general";
  source: "official" | "reported" | "practice";
  note: string;
}

export const STENO_PRESETS: StenoPreset[] = [
  {
    id: "ssc_steno_c",
    name: "SSC Stenographer Grade C",
    nameHi: "SSC आशुलिपिक ग्रेड C",
    body: "Staff Selection Commission",
    wpm: 100,
    dictationMin: 10,
    transcriptionMin: { english: 40, hindi: 55 },
    allowance: sscSplit(5, 7),
    style: "general",
    source: "official",
    note: "10 minutes dictation at 100 w.p.m.; transcription 40 min (English) / 55 min (Hindi). PwBD candidates who use a scribe get extra time as per the notice.",
  },
  {
    id: "ssc_steno_d",
    name: "SSC Stenographer Grade D",
    nameHi: "SSC आशुलिपिक ग्रेड D",
    body: "Staff Selection Commission",
    wpm: 80,
    dictationMin: 10,
    transcriptionMin: { english: 50, hindi: 65 },
    allowance: sscSplit(7, 10),
    style: "general",
    source: "official",
    note: "10 minutes dictation at 80 w.p.m.; transcription 50 min (English) / 65 min (Hindi).",
  },
  {
    id: "hc_steno",
    name: "High Court Stenographer (general practice)",
    nameHi: "उच्च न्यायालय आशुलिपिक (सामान्य अभ्यास)",
    body: "Various High Courts",
    wpm: 100,
    dictationMin: 5,
    transcriptionMin: { english: 25, hindi: 35 },
    allowance: { UR: 10, EWS: 10, OBC: 10, SC: 10, ST: 10, PwBD: 10, ESM: 10 },
    style: "legal",
    source: "reported",
    note: "Several High Courts dictate legal matter and allow about 5× the dictation time for transcription with ~10% mistakes. Rules differ by court — verify your notice.",
  },
  {
    id: "district_court_steno",
    name: "District Court Stenographer (practice)",
    nameHi: "जिला न्यायालय आशुलिपिक (अभ्यास)",
    body: "District courts",
    wpm: 80,
    dictationMin: 5,
    transcriptionMin: { english: 30, hindi: 40 },
    allowance: { UR: 10, EWS: 10, OBC: 10, SC: 10, ST: 10, PwBD: 10, ESM: 10 },
    style: "legal",
    source: "practice",
    note: "Practice preset for district-court steno tests (80 w.p.m. legal matter).",
  },
  {
    id: "steno_custom",
    name: "Custom speed",
    nameHi: "अपनी गति",
    body: "Practice",
    wpm: 60,
    dictationMin: 3,
    transcriptionMin: { english: 15, hindi: 20 },
    allowance: null,
    style: "general",
    source: "practice",
    note: "Choose any speed from 40 to 140 w.p.m. Start slow and add 10 w.p.m. each week.",
  },
];

export const stenoById = (id: string) => STENO_PRESETS.find((p) => p.id === id);
