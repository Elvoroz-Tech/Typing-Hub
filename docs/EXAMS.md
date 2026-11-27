# Exams catalog — research notes & full list

> Source of truth in code: `src/data/exams.ts`. This file documents **why** each value is what it is.
> If you add/change an exam, update both (see `AI_DOCS_UPDATE_RULES.md`).

## How the catalog works

Every exam is a **practice preset** with:

| Field | Meaning |
|---|---|
| `id` | Stable id. Exams that existed in the old app keep their old ids (`ssc_chsl`, `rrb_ntpc`, …) so existing leaderboard rows still match. **Never rename an id.** |
| `slug` | URL: `/exams/<slug>` — written to match how people search (e.g. `ssc-chsl-typing-test`). |
| `languages` | Required speed + duration per language. |
| `languageMode` | `either` (candidate picks one) or `both` (must clear both). |
| `metric` | `wpm`, `kdph` (key depressions per hour) or `kd-total` (fixed key-depression passage). |
| `errorModel` | Scoring model — see `08-typing-engine-and-scoring.md`. |
| `errorAllowancePct` / `minAccuracy` | Pass limits used for the verdict. `null` = varies by notice/category. |
| `backspace` | Default for the "Backspace allowed" toggle (RRB disallows editing). |
| `wordHighlight` | Whether the real test UI highlights the current word (UPSSSC does). |
| `source` | `official` = taken from an official notice/document · `reported` = consistent across multiple preparation sources · `practice` = our own preset. Shown as a badge on every exam page. |

The UI **always** tells users to confirm rules in their current notification.

## Changes vs. the old app (16 → 44 exams)

* **Removed:** `ssc_mts` — SSC MTS / Havaldar has **no** typing test. Keeping it would mislead candidates.
* **Relabelled:** `banking_clerk_typing` → "Bank Office Typing — Practice Preset". IBPS/SBI clerk recruitments have no typing test; the preset is kept for on-the-job practice and labelled honestly.
* **Corrected:** `aiims_cre` — duration set to the 15-minute test in the AIIMS CRE skill-test scheme; `mp_cpct` — 30 NWPM English / **20** NWPM Hindi, 15 min each, both required (old app had 30 Hindi / 15 min); `upsssc_ja` — two separate **5-minute** tests (Hindi 25 + English 30), both required; `raj_clerk` (Rajasthan) — now RSSB LDC Grade-II/JA with Hindi + English speed and efficiency tests; `ssc_steno` — clarified as transcription practice (the real test is shorthand dictation).
* **Added:** 28 new exams — SSC CHSL DEO (8,000 and 15,000 KDPH), Delhi Police HCM, CAPF HCM, RRB JSA, Supreme Court JCA, Delhi HC JJA and PA/SPA, Allahabad HC Group C and RO/ARO, Patna HC, MP HC Assistant Gr-III, Rajasthan HC, HP HC clerk, EPFO SSA, ESIC UDC, DDA JSA, CBSE JA, DRDO CEPTAM, UP Police ASI/SI, BPSC LDC, BSSC, HSSC, PSSSB, HPRCA/HPSSC, UKSSSC, and generic 25/35 WPM presets.

## Research summary (November 2026)

Key facts and where they came from:

* **SSC CHSL (LDC/JSA):** 35 w.p.m. English (≈10,500 KDPH) or 30 w.p.m. Hindi (≈9,000 KDPH), 10 minutes, qualifying. DEO: 8,000 KDPH on 2,000–2,200 KD in 15 min; C&AG DEO 15,000 KDPH on 3,700–4,000 KD. *(SSC skill-test instructions; PW / Testbook summaries of the 2026 notice.)*
* **SSC CGL DEST:** passage of about 2,000 key depressions in 15 minutes, qualifying. Category-wise error limits vary by year. *(SSC CGL exam pattern notice.)*
* **RRB NTPC CBTST:** 30 w.p.m. English / 25 w.p.m. Hindi, 10 minutes; 300 / 250 words must be typed to be evaluated; editing tools not permitted. *(RRB Chennai/Kolkata/Ahmedabad CBTST notices.)*
* **Delhi Police HCM:** 10 minutes, 30 English / 25 Hindi; typing carries marks. *(SSC notice addendum.)*
* **CAPF / CRPF / CISF HCM:** 35 English / 30 Hindi on computer. *(CISF/CRPF notices via PW/Testbook.)*
* **Supreme Court JCA:** 35 w.p.m. English, 10 min, max 3% mistakes (reported).
* **Delhi High Court:** PA/SPA Stage I — 10-minute English test at 40 w.p.m. *(DHC exam scheme.)* JJA — 35 w.p.m., characters-with-space, ≤3% (reported).
* **Allahabad High Court:** Group C — English ~300 words / Hindi ~250 words in 10 min, Hindi on Mangal (Inscript), backspace enabled; RO/ARO — ~500 words in 20 min at 25 w.p.m. (reported).
* **Patna High Court:** Computer Operator-cum-Typist — 40 English / 30 Hindi, accuracy 90% / 85% (reported).
* **Rajasthan High Court:** Hindi or dual-language speed test; 10 min Hindi, or 5 + 5 min dual with Hindi first. *(RHC instructions PDF.)*
* **HP High Court / district judiciary clerk:** English 30 / Hindi 25; up to 10% mistakes. *(HP HC results + rules.)*
* **EPFO SSA:** passage in 10 min; 35 English / 30 Hindi (10,500 / 9,000 KDPH). *(EPFO typing-test instructions PDF.)*
* **AIIMS CRE:** Group 3 (LDC/UDC/DEO) — 35 English / 30 Hindi on a 15-minute test; stroke-penalty error model. *(AIIMS CRE scheme of skill test.)*
* **CSIR JSA / DDA JSA / CBSE JA:** 35 / 30 w.p.m. with net-speed formulas published by CSIR labs, DDA and CBSE.
* **UPSSSC Junior Assistant:** separate 5-min Hindi and English tests, 25 / 30 w.p.m., both required; Mangal or Kruti Dev. *(UPSSSC notices via PW/Testbook, 2025–26.)*
* **UP Police SI/ASI clerk:** 15 min each, English ~500 words at 30, Hindi ~400 at 25, 85% accuracy (reported).
* **RSSB LDC/JA:** speed and efficiency tests in Hindi and English, 25 marks each, minimum 9/25 (reported).
* **MP CPCT:** English and Hindi 15 min each, minimum 30 NWPM English and 20 NWPM Hindi. *(CPCT pattern summaries.)*
* **BPSC LDC:** 300 Hindi words in 10 minutes with very high accuracy (reported for the Jan 2026 test).
* **PSSSB (Punjab):** character-based gross speed and accuracy formula. *(PSSSB typing instructions PDF.)*

## Full catalog

### SSC

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `ssc_chsl` | [SSC CHSL](/exams/ssc-chsl-typing-test) | Staff Selection Commission | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `ssc_chsl_deo` | [CHSL DEO](/exams/ssc-chsl-deo-typing-test) | Staff Selection Commission | 27 WPM / 15 min | — | either | 5% | yes | ssc-word | official |
| `ssc_chsl_deo_cag` | [DEO C&AG](/exams/ssc-chsl-deo-cag-typing-test) | Staff Selection Commission | 50 WPM / 15 min | — | either | 5% | yes | ssc-word | official |
| `ssc_cgl_dest` | [SSC CGL DEST](/exams/ssc-cgl-dest-typing-test) | Staff Selection Commission | 27 WPM / 15 min | — | either | notice | yes | ssc-word | official |
| `ssc_steno` | [SSC Steno](/exams/ssc-stenographer-transcription-practice) | Staff Selection Commission | 35 WPM / 10 min | 30 WPM / 10 min | either | 7% | yes | ssc-word | practice |

### Railways

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `rrb_ntpc` | [RRB NTPC](/exams/rrb-ntpc-typing-skill-test) | Railway Recruitment Boards | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | no | ssc-word | official |
| `rrb_jsa` | [RRB JSA](/exams/rrb-ministerial-jsa-typing-test) | Railway Recruitment Boards | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | no | ssc-word | reported |

### Courts

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `supreme_court_jca` | [SC JCA](/exams/supreme-court-junior-court-assistant-typing-test) | Supreme Court of India (New Delhi) | 35 WPM / 10 min | — | either | 3% | yes | ssc-word | reported |
| `delhi_hc_jja` | [DHC JJA](/exams/delhi-high-court-jja-typing-test) | High Court of Delhi (Delhi) | 35 WPM / 10 min | — | either | 3% | yes | char-net | reported |
| `delhi_hc_pa` | [DHC PA/SPA](/exams/delhi-high-court-personal-assistant-typing-test) | High Court of Delhi (Delhi) | 40 WPM / 10 min | — | either | 3% | yes | char-net | official |
| `allahabad_hc_group_c` | [Allahabad HC](/exams/allahabad-high-court-group-c-typing-test) | High Court of Judicature at Allahabad (Uttar Pradesh) | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `allahabad_hc_ro_aro` | [AHC RO/ARO](/exams/allahabad-high-court-ro-aro-typing-test) | High Court of Judicature at Allahabad (Uttar Pradesh) | 25 WPM / 20 min | — | either | 5% | yes | ssc-word | reported |
| `patna_hc_typist` | [Patna HC](/exams/patna-high-court-computer-operator-typist-test) | Patna High Court (Bihar) | 40 WPM / 10 min | 30 WPM / 10 min | both | 5% | yes | ssc-word | reported |
| `mp_hc_asst` | [MP HC Gr-III](/exams/mp-high-court-assistant-grade-3-typing-test) | High Court of Madhya Pradesh (Madhya Pradesh) | — | 25 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `rajasthan_hc` | [Rajasthan HC](/exams/rajasthan-high-court-clerk-typing-test) | Rajasthan High Court (Rajasthan) | 25 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `hp_hc_clerk` | [HP HC Clerk](/exams/himachal-high-court-clerk-typing-test) | High Court of Himachal Pradesh (Himachal Pradesh) | 30 WPM / 10 min | 25 WPM / 10 min | both | 10% | yes | ssc-word | official |
| `hc_clerk` | [HC Clerk](/exams/high-court-clerk-typing-test) | Various High Courts | 40 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | practice |
| `dc_clerk` | [District Court](/exams/district-court-clerk-typing-test) | District Courts (various states) | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | practice |

### Police & CAPF

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `delhi_police_hcm` | [Delhi Police HCM](/exams/delhi-police-head-constable-ministerial-typing-test) | Staff Selection Commission / Delhi Police (Delhi) | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `capf_hcm` | [CAPF HCM](/exams/crpf-cisf-bsf-head-constable-ministerial-typing-test) | Central Armed Police Forces | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `up_police_asi` | [UP Police ASI](/exams/up-police-asi-clerk-typing-test) | UP Police Recruitment & Promotion Board (Uttar Pradesh) | 30 WPM / 15 min | 25 WPM / 15 min | both | 5% | yes | ssc-word | reported |
| `state_police_clerk` | [Police Clerk](/exams/state-police-clerk-typing-test) | State police recruitment boards | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | practice |

### Central Bodies

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `epfo_ssa` | [EPFO SSA](/exams/epfo-ssa-typing-test) | EPFO / National Testing Agency | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `esic_udc` | [ESIC UDC](/exams/esic-udc-typing-skill-test) | Employees' State Insurance Corporation | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `aiims_cre` | [AIIMS CRE](/exams/aiims-cre-ldc-udc-typing-test) | All India Institute of Medical Sciences | 35 WPM / 15 min | 30 WPM / 15 min | either | 5% | yes | aiims-penalty | official |
| `kvs_nvs_ldc` | [KVS / NVS](/exams/kvs-nvs-jsa-ldc-typing-test) | Kendriya / Navodaya Vidyalaya Sangathan | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `csir_jsa` | [CSIR JSA](/exams/csir-jsa-typing-test) | Council of Scientific & Industrial Research | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `dda_jsa` | [DDA JSA](/exams/dda-jsa-typing-test) | Delhi Development Authority (Delhi) | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `cbse_ja` | [CBSE JA](/exams/cbse-junior-assistant-typing-test) | Central Board of Secondary Education | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | official |
| `drdo_ceptam_admin` | [DRDO CEPTAM](/exams/drdo-ceptam-admin-assistant-typing-test) | DRDO — CEPTAM | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |

### State Boards

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `upsssc_ja` | [UPSSSC JA](/exams/upsssc-junior-assistant-typing-test) | UP Subordinate Services Selection Commission (Uttar Pradesh) | 30 WPM / 5 min | 25 WPM / 5 min | both | 10% | yes | ssc-word | reported |
| `raj_clerk` | [RSSB LDC](/exams/rsmssb-ldc-junior-assistant-typing-test) | Rajasthan Staff Selection Board (Rajasthan) | 25 WPM / 10 min | 25 WPM / 10 min | both | notice | yes | ssc-word | reported |
| `dsssb_ldc` | [DSSSB LDC](/exams/dsssb-ldc-typing-test) | Delhi Subordinate Services Selection Board (Delhi) | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `bpsc_ldc` | [BPSC LDC](/exams/bpsc-ldc-hindi-typing-test) | Bihar Public Service Commission (Bihar) | — | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `bssc_inter` | [BSSC](/exams/bssc-inter-level-typing-test) | Bihar Staff Selection Commission (Bihar) | 30 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `hssc_clerk` | [HSSC Clerk](/exams/hssc-clerk-typing-test) | Haryana Staff Selection Commission (Haryana) | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `psssb_clerk` | [PSSSB Clerk](/exams/psssb-clerk-typing-test) | Subordinate Services Selection Board, Punjab (Punjab) | 30 WPM / 10 min | — | either | 5% | yes | char-net | official |
| `hp_clerk` | [HP Clerk](/exams/hprca-hp-clerk-typing-test) | HP Rajya Chayan Aayog (Himachal Pradesh) | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | reported |
| `uksssc_clerk` | [UKSSSC](/exams/uksssc-clerk-typing-test) | Uttarakhand Subordinate Service Selection Commission (Uttarakhand) | 30 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | reported |

### Certification

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `mp_cpct` | [MP CPCT](/exams/mp-cpct-typing-test) | MPSEDC, Govt. of Madhya Pradesh (Madhya Pradesh) | 30 WPM / 15 min | 20 WPM / 15 min | both | 5% | yes | char-net | reported |

### Practice Presets

| ID | Exam | Body | English | Hindi | Languages | Mistakes | Backspace | Model | Source |
|---|---|---|---|---|---|---|---|---|---|
| `banking_clerk_typing` | [Bank Practice](/exams/bank-office-typing-practice) | Practice preset | 30 WPM / 5 min | — | either | 5% | yes | ssc-word | practice |
| `practice_25` | [25 WPM](/exams/25-wpm-typing-test) | Practice preset | 25 WPM / 10 min | 25 WPM / 10 min | either | 5% | yes | ssc-word | practice |
| `practice_35` | [35 WPM](/exams/35-wpm-typing-test) | Practice preset | 35 WPM / 10 min | 30 WPM / 10 min | either | 5% | yes | ssc-word | practice |
| `custom` | [Custom](/exams/custom-exam-typing-test) | You | 40 WPM / 2 min | 30 WPM / 2 min | either | 5% | yes | ssc-word | practice |


## Ideas for future additions

State boards not yet covered (need verified rules before adding): Jharkhand JSSC, Chhattisgarh Vyapam, Gujarat (Gujarati typing), Maharashtra (Marathi typing), Odisha OSSSC, West Bengal (Bengali), Tamil Nadu TNPSC (Tamil). Regional-language exams need an extra keyboard layout and passage bank — see `20-known-limitations-and-roadmap.md`.
