"use client";

import { useI18n } from "@/components/providers/I18nProvider";

/** What to do when the exam-centre keyboard fails — plain, bilingual. */
export function KeyboardGuide() {
  const { L } = useI18n();
  const steps: [string, string][] = [
    ["Use the trial (mock) round before the main test to press every key once — Space, both Shifts, Backspace and Enter.", "मुख्य टेस्ट से पहले के ट्रायल राउंड में हर कुंजी एक बार दबाएँ — स्पेस, दोनों Shift, बैकस्पेस और Enter।"],
    ["If a key types twice, sticks or does not work, raise your hand and tell the invigilator BEFORE the main timer starts. Keyboards can usually be changed only before the test begins.", "अगर कोई कुंजी दो बार टाइप हो, अटके या काम न करे, तो मुख्य टाइमर शुरू होने से पहले हाथ उठाकर निरीक्षक को बताएँ। कीबोर्ड आमतौर पर टेस्ट शुरू होने से पहले ही बदला जाता है।"],
    ["Check that the keyboard cable is firmly connected and that the keyboard does not slide on the table.", "देखें कि कीबोर्ड का तार ठीक से लगा है और कीबोर्ड मेज़ पर खिसक नहीं रहा।"],
    ["Make sure Caps Lock is off and the computer is typing in the language of your test.", "ध्यान दें कि कैप्स लॉक बंद हो और कंप्यूटर आपकी परीक्षा की भाषा में ही टाइप कर रहा हो।"],
    ["Practice on a cheap, hard desktop keyboard at home — exam centres rarely have laptop-style keys.", "घर पर सस्ते, सख्त डेस्कटॉप कीबोर्ड पर अभ्यास करें — परीक्षा केंद्रों में लैपटॉप जैसी कुंजियाँ कम ही होती हैं।"],
    ["If a problem happens during the test, keep typing calmly and report it in writing right after the test, mentioning your roll number, lab and seat number.", "अगर टेस्ट के दौरान समस्या हो, तो शांति से टाइप करते रहें और टेस्ट के तुरंत बाद अपना रोल नंबर, लैब और सीट नंबर लिखकर लिखित शिकायत दें।"],
  ];
  return (
    <section className="th-panel" style={{ marginTop: "1.5rem" }}>
      <h2>{L("If the exam keyboard is faulty", "अगर परीक्षा का कीबोर्ड खराब हो")}</h2>
      <ol className="th-steps">
        {steps.map(([en, hi], i) => <li key={i}>{L(en, hi)}</li>)}
      </ol>
      <p className="th-small th-faint">{L("General guidance only — always follow the instructions given at your exam centre.", "यह केवल सामान्य सलाह है — हमेशा अपने परीक्षा केंद्र के निर्देशों का पालन करें।")}</p>
    </section>
  );
}

export function KeyboardCheckHeading() {
  const { L } = useI18n();
  return (
    <p className="th-muted" style={{ maxWidth: "64ch" }}>
      {L("Find a faulty keyboard before it costs you marks. A key that types twice turns one space into two — and SSC counts that as a mistake.", "खराब कीबोर्ड को अंक कटने से पहले पकड़ें। दो बार टाइप होने वाली कुंजी एक स्पेस को दो बना देती है — और SSC इसे गलती गिनता है।")}
    </p>
  );
}
