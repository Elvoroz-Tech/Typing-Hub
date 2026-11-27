/** Starter shortcut sets for the text-expander trainer (users can edit freely). */
export interface Expansion {
  short: string;
  long: string;
}

export const EXPANDER_SETS: Record<"doctor" | "lawyer" | "clerk", { title: string; titleHi: string; items: Expansion[] }> = {
  doctor: {
    title: "Doctors",
    titleHi: "डॉक्टर",
    items: [
      { short: "pt", long: "patient" },
      { short: "c/o", long: "complaints of" },
      { short: "h/o", long: "history of" },
      { short: "nkda", long: "no known drug allergies" },
      { short: "oe", long: "On examination," },
      { short: "pfa", long: "pulse, BP and temperature are within normal limits" },
      { short: "cvs", long: "CVS: S1 S2 heard, no murmur" },
      { short: "rs", long: "RS: bilateral air entry equal, no added sounds" },
      { short: "pa", long: "P/A: soft, non-tender, no organomegaly" },
      { short: "af", long: "after food" },
      { short: "rev", long: "Review after one week with reports." },
      { short: "adv", long: "Advised plenty of oral fluids and rest." },
    ],
  },
  lawyer: {
    title: "Advocates",
    titleHi: "वकील",
    items: [
      { short: "hnbl", long: "Hon'ble" },
      { short: "lc", long: "learned counsel" },
      { short: "lcp", long: "learned counsel for the petitioner" },
      { short: "lcr", long: "learned counsel for the respondents" },
      { short: "io", long: "impugned order" },
      { short: "mrp", long: "It is, therefore, most respectfully prayed that this Hon'ble Court may be pleased to" },
      { short: "wrt", long: "with reference to" },
      { short: "ufc", long: "in view of the aforesaid facts and circumstances" },
      { short: "cpc", long: "Code of Civil Procedure, 1908" },
      { short: "bns", long: "Bharatiya Nyaya Sanhita, 2023" },
      { short: "bnss", long: "Bharatiya Nagarik Suraksha Sanhita, 2023" },
      { short: "pfi", long: "prima facie" },
    ],
  },
  clerk: {
    title: "Office clerks",
    titleHi: "कार्यालय लिपिक",
    items: [
      { short: "fyi", long: "for information and necessary action" },
      { short: "ca", long: "competent authority" },
      { short: "wef", long: "with effect from" },
      { short: "ref", long: "with reference to the letter No." },
      { short: "pfa", long: "Please find attached" },
      { short: "rgds", long: "With regards," },
      { short: "dept", long: "Department" },
      { short: "govt", long: "Government" },
      { short: "asap", long: "at the earliest" },
      { short: "cc", long: "Copy forwarded to:" },
    ],
  },
};
