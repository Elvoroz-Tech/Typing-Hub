import type { Metadata } from "next";
import { OfficePractice } from "@/components/office/OfficePractice";

export const metadata: Metadata = {
  title: "Word & Excel Practice — Computer Skill Test for Government Exams",
  description: "Practice the computer formatting and data-entry tasks used in Delhi Police HCM, ESIC, AIIMS and state skill tests: format an office memo and enter data with a SUM formula.",
  alternates: { canonical: "/word-excel-practice" },
};

export default function Page() {
  return (
    <div className="th-container th-page">
      <h1>Word & Excel practice</h1>
      <p className="th-muted" style={{ maxWidth: "64ch" }}>Some exams add a computer skill test after typing — formatting a letter or entering data in a spreadsheet. Practice both here, timed.</p>
      <OfficePractice />
    </div>
  );
}
