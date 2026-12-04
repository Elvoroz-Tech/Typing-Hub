/**
 * Starter set of PREMIUM exam passages (v2.9.0) — original text written for Typing Yatra, English, exam style.
 * Installed by the store set-up (`node scripts/ops/store.mjs setup` or Admin → Subscriptions → Store set-up) as
 * approved passages with `premium: true`, so the "Exam Mock Pack" add-on really delivers something on day one.
 * Admins add more in Passages (hand-written or AI batch, then tick "premium"). Each passage: 180–320 words,
 * plain ASCII punctuation (typing tests compare characters exactly).
 */
export interface PremiumMock {
  title: string;
  style: "official" | "legal" | "general" | "news" | "data" | "medical";
  text: string;
}

export const MIN_PREMIUM_FOR_MOCK_PACK = 10;

export const PREMIUM_MOCKS: PremiumMock[] = [
  {
    title: "Office memorandum on file movement",
    style: "official",
    text: `It has been observed that files received in this office are often kept pending at the dealing level for long periods without any recorded reason. Such delay affects the disposal of public grievances and reflects poorly on the functioning of the department. All sections are therefore directed to follow the instructions given below with immediate effect. Every file received in a section shall be entered in the register on the same day and placed before the dealing assistant within one working day. The dealing assistant shall examine the matter and submit the file with a clear note within five working days. Where the matter requires comments from another section, the file shall not be sent physically; a brief reference shall be made and a copy of the relevant papers forwarded. The section officer shall review the pendency register every Friday and bring cases older than fifteen days to the notice of the branch officer. Files involving court cases, parliamentary questions and complaints received from the public shall be treated as urgent and marked accordingly on the cover. Heads of sections are requested to bring these instructions to the notice of all staff working under them and to ensure strict compliance. Any lapse noticed during inspection will be viewed seriously. This issues with the approval of the competent authority.`,
  },
  {
    title: "Circular on leave applications",
    style: "official",
    text: `The undersigned is directed to state that several cases have come to notice in which employees proceed on leave without obtaining prior sanction from the competent authority. In some cases, the leave application is submitted only after the employee resumes duty. This practice is irregular and causes difficulty in the smooth running of the office. All employees are hereby informed that, except in genuine emergencies, leave of any kind shall be availed only after it has been sanctioned in writing. Applications for earned leave shall be submitted at least seven days in advance, and applications for casual leave at least one day in advance. In case of sudden illness or any unforeseen situation, the employee shall inform the section officer by telephone or message on the first day of absence and submit a formal application on the day of joining, along with a medical certificate wherever required under the rules. Unauthorised absence will be treated as a break in service and may invite disciplinary action. Controlling officers shall maintain a leave account for every employee in their section and ensure that the balance is updated after each sanction. All concerned are requested to note these instructions for strict compliance.`,
  },
  {
    title: "Order on a civil revision petition",
    style: "legal",
    text: `This revision petition has been filed against the order of the learned trial court by which the application of the petitioner for amendment of the written statement was dismissed. Learned counsel for the petitioner submits that the proposed amendment does not change the nature of the defence and only seeks to bring on record certain facts which came to the knowledge of the petitioner after the filing of the written statement. It is further submitted that the trial has not yet commenced and no prejudice would be caused to the respondent if the amendment is allowed. On the other hand, learned counsel for the respondent contends that the application has been moved only to delay the proceedings and that the petitioner was aware of the facts from the very beginning. I have heard learned counsel for the parties and perused the record. It is settled law that amendment of pleadings should be allowed liberally at the pre-trial stage, provided it is necessary for determining the real question in controversy and does not withdraw an admission made earlier. In the present case, the evidence of the parties has not begun. The proposed amendment appears to be relevant for deciding the dispute. Accordingly, the petition is allowed, the impugned order is set aside, and the amendment is permitted subject to payment of costs to the respondent.`,
  },
  {
    title: "Bail order in a property dispute",
    style: "legal",
    text: `The applicant seeks regular bail in a case registered for offences of criminal trespass and causing damage to property. According to the prosecution, the applicant along with others entered the disputed land and demolished a boundary wall raised by the complainant. Learned counsel for the applicant submits that the dispute is essentially civil in nature, that a suit regarding the same land is already pending between the parties, and that the applicant has been falsely implicated to put pressure on him. It is also pointed out that the investigation is complete, the charge sheet has been filed, and the applicant has been in custody for more than forty days. Learned public prosecutor opposes the application on the ground that the applicant may threaten the complainant if released. Considering the nature of the allegations, the fact that the investigation is complete, and that the trial is likely to take time, no useful purpose would be served by keeping the applicant in custody any longer. The application is therefore allowed. The applicant shall be released on bail on furnishing a personal bond with one surety to the satisfaction of the trial court. He shall not contact the complainant or witnesses, shall appear on every date of hearing, and shall not leave the district without prior permission of the court.`,
  },
  {
    title: "Digital payments in small towns",
    style: "general",
    text: `In the last few years, the way people pay for everyday goods has changed remarkably, even in small towns and villages. A vegetable seller who once accepted only coins and notes now displays a printed code on a cardboard sheet, and customers pay with a quick scan from their mobile phones. This change has brought several benefits. Shopkeepers no longer need to keep large amounts of change, and the risk of receiving counterfeit notes has reduced. Customers can pay the exact amount, and every transaction leaves a record that can be checked later. For small traders, a history of regular digital receipts can also help when they apply for a loan from a bank. However, the change has not been equally easy for everyone. Many elderly people find it difficult to use payment applications and worry about making mistakes. Poor network coverage in some areas causes payments to fail at the counter, which leads to arguments and lost time. There is also the growing problem of fraud, in which people are tricked into sharing their personal codes over the phone. Spreading awareness is therefore as important as spreading technology. Simple lessons in local languages, patient help from bank staff, and strong rules against fraud can ensure that the benefits of digital payments reach every section of society.`,
  },
  {
    title: "Importance of reading habits",
    style: "general",
    text: `Reading is one of the simplest habits a person can develop, yet its benefits last a lifetime. A student who reads regularly builds a strong vocabulary without memorising word lists, because new words are learned naturally in the context of a sentence. Reading also improves concentration. In an age when attention is divided between countless notifications, sitting with a book for even thirty minutes trains the mind to stay with one idea for a longer time. For candidates preparing for competitive examinations, the habit offers a clear advantage. Comprehension passages become easier to understand, essays become richer in ideas, and the speed of reading increases, which saves valuable time in the examination hall. Newspapers and good magazines keep a reader informed about national and international events, which is useful for general awareness sections. The habit need not begin with heavy books. Short stories, biographies of inspiring people, and well written articles are a good starting point. What matters most is consistency. Reading a few pages every day is far more useful than reading a whole book once in a while. Parents and teachers can encourage children by keeping books at home, visiting libraries together, and discussing what they have read. A reading habit formed early often becomes a source of knowledge and comfort throughout life.`,
  },
  {
    title: "Railway announces new safety drive",
    style: "news",
    text: `The railway administration has announced a month long safety drive across all divisions of the zone, beginning from the first of next month. According to a senior official, the drive will focus on level crossings, track maintenance, fire safety in coaches and the conduct of staff on duty. Special teams have been formed in each division to carry out surprise inspections at stations and in running trains. Unmanned level crossings that remain in use will be reviewed, and the work of replacing them with subways or overbridges will be speeded up. Passengers will also be made aware of the dangers of carrying inflammable material, smoking on trains and crossing tracks at places other than footbridges. Announcements in regional languages, posters at stations and short plays by volunteers will form part of the awareness campaign. The official added that staff found negligent during inspections would face strict action, while those who perform well would be rewarded. Officials said that the number of accidents at level crossings has come down steadily over the past few years, but that there is no room for complacency. The administration has appealed to the public to report any unsafe condition on the tracks to the helpline number displayed at every station, so that timely action can be taken.`,
  },
  {
    title: "District launches water conservation campaign",
    style: "news",
    text: `The district administration on Monday launched a campaign to conserve rainwater and revive old ponds before the onset of the monsoon. Speaking at the launch, the district collector said that the groundwater level in several blocks had fallen sharply over the past decade because of excessive pumping and the neglect of traditional water bodies. Under the campaign, more than two hundred village ponds will be cleaned and deepened with the help of local residents and workers employed under the rural employment scheme. Government buildings, schools and large private institutions have been asked to install rooftop rainwater harvesting systems within the next two months. Farmers will be encouraged to adopt drip irrigation and to grow crops that need less water. The collector said that a committee in every village would monitor the work and that the progress would be reviewed every fortnight. Officials from the agriculture and irrigation departments explained the steps that families can take at home, such as repairing leaking taps and reusing water from washing for gardens. Several self help groups and youth clubs have come forward to take part in the drive. The administration hopes that the campaign will help recharge groundwater and reduce the shortage of drinking water that many villages face every summer.`,
  },
  {
    title: "Report on district enrolment figures",
    style: "data",
    text: `The annual report of the district education office shows a steady rise in school enrolment over the last three years. In the year under review, a total of 1,24,560 students were enrolled in government and aided schools, compared with 1,18,240 in the previous year, an increase of about 5.3 per cent. Enrolment of girls rose by 7.1 per cent, while that of boys rose by 3.6 per cent. The number of students in the secondary classes increased from 31,420 to 34,870. The dropout rate at the upper primary level fell from 4.8 per cent to 3.9 per cent, and at the secondary level from 9.2 per cent to 7.5 per cent. The report credits this improvement to the midday meal scheme, free distribution of bicycles to girl students, and the appointment of 412 new teachers during the year. However, the pupil teacher ratio in 63 schools remains higher than 40 to 1, and 28 schools still do not have separate toilets for girls. The report recommends that priority be given to these schools in the next budget. It also suggests that the attendance of students in remote areas be monitored every month, so that children who stop coming to school can be identified early and brought back to the classroom.`,
  },
  {
    title: "Statement of revenue collection",
    style: "data",
    text: `During the first half of the current financial year, the department collected revenue of Rs. 2,846.75 crore against a target of Rs. 3,010.00 crore, achieving 94.58 per cent of the target. In the same period of the last year, the collection stood at Rs. 2,513.40 crore, which shows a growth of 13.26 per cent. Collection from stamp duty and registration fees increased by 18.4 per cent, mainly because of a rise in property transactions in urban areas. Receipts from motor vehicle tax grew by 11.7 per cent, while excise revenue grew by only 6.2 per cent. Out of 38 circles, 24 achieved more than 95 per cent of their target, nine achieved between 85 and 95 per cent, and five remained below 85 per cent. The circles that lagged behind have been asked to submit an action plan within fifteen days. Arrears of Rs. 412.30 crore are pending for more than two years, of which Rs. 167.85 crore is held up in court cases. The department proposes to hold special recovery camps in the third quarter and to settle small disputes through a one time settlement scheme. It is expected that, with these measures, the annual target of Rs. 6,120.00 crore will be achieved by the end of March.`,
  },
  {
    title: "Health advisory on heat waves",
    style: "medical",
    text: `With temperatures expected to rise above normal in the coming weeks, the health department has issued an advisory to protect the public from heat related illness. Prolonged exposure to high temperature can cause heat exhaustion and, in severe cases, heat stroke, which is a medical emergency. The early signs include heavy sweating, weakness, dizziness, headache, muscle cramps and nausea. People are advised to drink water frequently even when they do not feel thirsty, and to use oral rehydration solution, buttermilk or lemon water to replace lost salts. Outdoor work should be avoided between noon and four in the afternoon as far as possible. Those who must go out should wear light coloured, loose cotton clothes, cover the head, and carry water. Infants, elderly persons, pregnant women, outdoor workers and people with heart disease or high blood pressure are at greater risk and need special care. If a person shows signs of heat stroke, such as a very high body temperature, confusion or loss of consciousness, he should be moved to a shaded place, his body should be cooled with wet cloths, and he should be taken to the nearest health centre without delay. All hospitals have been directed to keep beds, fluids and cooling facilities ready.`,
  },
  {
    title: "Guidelines for immunisation week",
    style: "medical",
    text: `The district health society will observe a special immunisation week from the tenth to the sixteenth of next month to cover children and pregnant women who have missed one or more doses of routine vaccines. Health workers will visit every household in their area during the week before the campaign to prepare a list of eligible beneficiaries. Vaccination sessions will be held at all health centres, anganwadi centres and selected schools from nine in the morning to four in the evening. Mobile teams will cover brick kilns, construction sites, slum areas and other places where families migrate for work. Parents are requested to bring the vaccination card of the child, and those who have lost the card will be given a new one after checking the records. Mild fever or pain at the site of injection is common after vaccination and usually settles within a day or two. Parents are advised not to panic and to contact the health worker if the child develops high fever or any other unusual symptom. Medical officers will supervise the sessions and ensure that vaccines are stored at the correct temperature. Village heads, teachers and religious leaders have been requested to motivate families so that no eligible child is left out.`,
  },
];

/**
 * Starter codes created by the store set-up — always PAUSED (inactive). An admin switches them on in Codes when wanted.
 * Gift codes are never created by a script.
 */
export const STARTER_CODES = [
  {
    code: "LAUNCH20",
    kind: "discount" as const,
    percentOff: 20,
    intervals: ["monthly", "yearly"] as ("monthly" | "yearly")[],
    maxRedemptions: 0,
    validDays: 90,
    note: "Starter: launch offer, 20% off every payment (any member, once each)",
  },
  {
    code: "TRY7",
    kind: "trial" as const,
    trialDays: 7,
    intervals: ["monthly"] as ("monthly" | "yearly")[],
    maxRedemptions: 0,
    validDays: 180,
    note: "Starter: 7 days free on the monthly plan, then the normal price (once per member)",
  },
  {
    code: "YEARLY15",
    kind: "discount" as const,
    percentOff: 15,
    intervals: ["yearly"] as ("monthly" | "yearly")[],
    maxRedemptions: 0,
    validDays: 180,
    note: "Starter: 15% off the yearly plan, every year (once per member)",
  },
];
