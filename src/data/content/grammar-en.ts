/**
 * English sentence grammar for the no-AI passage generator.
 *
 * Each style has templates with {slot} placeholders. Slots resolve to a pool
 * (lists below) or a built-in generator ({date} {num} {amt} {pct} {time}
 * {year} {fy} {pin} {phone} {ref} {days} {count}). Pools may themselves
 * contain {slots}, so one template can produce thousands of variants and the
 * whole grammar produces millions of distinct, natural-sounding sentences.
 *
 * All text is original, written for this project.
 */

export type Pools = Record<string, readonly string[]>;
export interface StyleGrammar {
  templates: readonly string[];
  pools: Pools;
}

// ── Shared pools ──────────────────────────────────────────────────────────
export const EN_SHARED: Pools = {
  city: ["New Delhi", "Mumbai", "Kolkata", "Chennai", "Bengaluru", "Hyderabad", "Lucknow", "Patna", "Jaipur", "Bhopal", "Chandigarh", "Dehradun", "Shimla", "Ranchi", "Raipur", "Bhubaneswar", "Guwahati", "Shillong", "Imphal", "Agartala", "Thiruvananthapuram", "Panaji", "Gandhinagar", "Ahmedabad", "Pune", "Nagpur", "Indore", "Kanpur", "Varanasi", "Prayagraj", "Agra", "Meerut", "Ludhiana", "Amritsar", "Jammu", "Srinagar", "Visakhapatnam", "Vijayawada", "Madurai", "Coimbatore", "Mysuru", "Mangaluru", "Kochi", "Surat", "Vadodara", "Rajkot", "Jodhpur", "Udaipur", "Kota", "Gwalior", "Jabalpur", "Gorakhpur", "Bareilly", "Aligarh", "Dhanbad", "Jamshedpur", "Cuttack", "Siliguri", "Durgapur", "Asansol"],
  state: ["Uttar Pradesh", "Bihar", "Madhya Pradesh", "Rajasthan", "Maharashtra", "Gujarat", "Punjab", "Haryana", "Himachal Pradesh", "Uttarakhand", "Jharkhand", "Chhattisgarh", "Odisha", "West Bengal", "Assam", "Karnataka", "Kerala", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Goa", "Tripura", "Meghalaya", "Manipur", "Nagaland", "Mizoram", "Sikkim", "Arunachal Pradesh"],
  person: ["Shri Ramesh Kumar", "Smt. Sunita Devi", "Shri Anil Sharma", "Ms. Priya Verma", "Shri Mohan Lal", "Dr. Kavita Singh", "Shri Rajesh Gupta", "Smt. Meena Kumari", "Shri Suresh Yadav", "Ms. Neha Agarwal", "Shri Vikram Chauhan", "Smt. Asha Rani", "Shri Deepak Mishra", "Ms. Pooja Joshi", "Shri Arvind Patel", "Smt. Rekha Thakur", "Shri Manoj Tiwari", "Ms. Anjali Rao", "Shri Harish Nair", "Smt. Lakshmi Iyer"],
  weekday: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  month: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

// ── Official notices / circulars (SSC, EPFO, KVS, ministries) ─────────────
export const EN_OFFICIAL_G: StyleGrammar = {
  pools: {
    org: ["the Ministry of {ministry}", "the Department of {dept}", "the {commission}", "the Office of the {officer}", "the Directorate of {dept}", "the {state} Government", "the competent authority", "the Regional Office, {city}"],
    ministry: ["Finance", "Home Affairs", "Education", "Health and Family Welfare", "Rural Development", "Railways", "Labour and Employment", "Agriculture and Farmers Welfare", "Personnel, Public Grievances and Pensions", "Housing and Urban Affairs", "Road Transport and Highways", "Electronics and Information Technology", "Women and Child Development", "Jal Shakti", "Panchayati Raj", "Commerce and Industry", "Social Justice and Empowerment", "Environment, Forest and Climate Change"],
    dept: ["Personnel and Training", "Expenditure", "School Education and Literacy", "Higher Education", "Revenue", "Posts", "Telecommunications", "Consumer Affairs", "Food and Public Distribution", "Land Resources", "Sports", "Youth Affairs", "Pension and Pensioners Welfare", "Administrative Reforms", "Official Language", "Economic Affairs", "Public Enterprises", "Training and Employment"],
    commission: ["Staff Selection Commission", "Union Public Service Commission", "Election Commission", "Finance Commission", "State Public Service Commission", "Subordinate Services Selection Board", "Railway Recruitment Board", "National Commission for Women"],
    officer: ["Chief Commissioner", "Director General", "Joint Secretary", "Deputy Commissioner", "Registrar General", "Controller of Accounts", "Chief Executive Officer", "District Magistrate", "Collector", "Principal Secretary"],
    decided: ["has decided to", "has been pleased to", "has approved a proposal to", "has issued orders to", "proposes to", "has resolved to"],
    action: ["extend the last date for", "revise the schedule of", "simplify the procedure for", "introduce online facility for", "review the progress of", "streamline the process of", "conduct a special drive for", "issue fresh guidelines for", "constitute a committee for", "launch a portal for"],
    object: ["submission of online applications", "verification of documents", "the skill test of shortlisted candidates", "disbursement of scholarships", "payment of pending arrears", "renewal of licences", "issue of caste and income certificates", "registration of new beneficiaries", "grant of annual increments", "processing of pension cases", "allotment of government accommodation", "redressal of public grievances", "recruitment to Group C posts", "the typing test for clerical posts", "the computer proficiency test", "disposal of pending files"],
    group: ["all candidates", "eligible applicants", "serving employees", "retired pensioners", "contract workers", "newly appointed officers", "students of Class 10 and 12", "small and marginal farmers", "senior citizens", "persons with benchmark disabilities", "women self-help groups", "ex-servicemen"],
    must: ["are advised to", "are requested to", "are directed to", "must", "should", "are required to"],
    task: ["read the instructions carefully before filling in the form", "carry a valid photo identity card to the examination centre", "upload a recent passport-size photograph", "submit the completed form along with self-attested copies", "report at the venue thirty minutes before the scheduled time", "check the official website regularly for updates", "keep a printout of the confirmation page for future reference", "ensure that all entries are correct before final submission", "complete the e-KYC process within the stipulated time", "link their Aadhaar number with the bank account", "mark their attendance through the biometric system", "update their contact details on the portal"],
    reason: ["on account of administrative reasons", "in view of the forthcoming elections", "due to heavy rainfall in several districts", "in the interest of the general public", "keeping in view the large number of requests received", "to ensure transparency in the selection process", "owing to technical difficulties on the portal", "as a special measure for the festival season"],
    doc: ["The circular", "This notice", "The office memorandum", "The notification", "The revised schedule", "The list of shortlisted candidates", "The answer key", "The final result", "The provisional merit list", "The detailed advertisement"],
    place: ["on the official website", "on the notice board of the office", "in the Employment News", "on the e-office portal", "at all regional offices", "in two leading newspapers"],
    verbpub: ["has been uploaded", "has been published", "is available", "has been displayed", "will be placed", "has been notified"],
    closing: ["This issues with the approval of the competent authority.", "All concerned are requested to note the above for strict compliance.", "Any deviation from these instructions will be viewed seriously.", "Requests received after the due date shall not be entertained.", "The decision of the Commission in this regard shall be final.", "Copies of this order may be circulated to all sections for information."],
    meeting: ["review meeting", "standing committee meeting", "departmental promotion committee meeting", "coordination meeting", "grievance redressal camp", "training programme on e-office", "workshop on cyber security", "awareness programme on the Right to Information Act"],
    room: ["Conference Room No. {count}", "the Committee Room", "the auditorium of the {city} office", "Room No. {num} of the main building", "the training hall on the second floor"],
    scheme: ["the national pension scheme", "the rural housing scheme", "the skill development mission", "the mid-day meal scheme", "the crop insurance scheme", "the digital literacy campaign", "the drinking water mission", "the scholarship scheme for minorities", "the free ration scheme", "the employment guarantee programme"],
  },
  templates: [
    "{org|cap} {decided} {action} {object} up to {date}.",
    "{org|cap} {decided} {action} {object} {reason}.",
    "{group|cap} {must} {task}.",
    "{doc} {verbpub} {place} for the information of {group}.",
    "{doc} regarding {object} {verbpub} {place}.",
    "A {meeting} will be held in {room} at {time} on {weekday}, {date}.",
    "In partial modification of the notice dated {date}, the date of {object} has been changed to {date}.",
    "Applications for {object} received after {date} will not be considered under any circumstances.",
    "Under {scheme}, an amount of {amt} has been sanctioned for {group} in {state}.",
    "The budget allocation for {scheme} has been increased by {pct} for the financial year {fy}.",
    "As per the instructions issued vide letter No. {ref} dated {date}, {group} {must} {task}.",
    "It has been observed that {group} are not able to complete {object} within the prescribed time.",
    "The last date for {object} has been extended by {days} days {reason}.",
    "{group|cap} who wish to apply for {object} {must} {task} before {date}.",
    "The competent authority has approved the revised fee of {amt} for {object}.",
    "A total of {count} {posts} posts will be filled through {object} in the {fy} recruitment cycle.",
    "{closing}",
    "Heads of all offices {must} ensure that {object} is completed by {date}.",
    "The help desk at the {city} office will remain open from {time} to {time} on all working days.",
    "{group|cap} may contact the help desk on {phone} or write to the regional office for any clarification.",
    "The examination for {object} will be conducted in {count} cities, including {city}, {city} and {city}.",
    "A sum of {amt} was spent on {scheme} during {fy}, which is {pct} more than the previous year.",
    "The office will remain closed on {date} on account of the national holiday, and urgent work will be handled by the duty officer.",
    "Instructions issued from time to time on {object} should be followed by all concerned.",
    "{person} has been nominated as the nodal officer for {object} in {state}.",
    "All pending cases relating to {object} shall be disposed of within {days} days.",
  ],
};
// add a posts pool used above
(EN_OFFICIAL_G.pools as Record<string, readonly string[]>).posts = ["Lower Division Clerk", "Junior Secretariat Assistant", "Data Entry Operator", "Multi-Tasking Staff", "Stenographer Grade D", "Tax Assistant", "Upper Division Clerk", "Junior Assistant", "Assistant Section Officer", "Head Constable (Ministerial)"];

// ── Legal / court ─────────────────────────────────────────────────────────
export const EN_LEGAL_G: StyleGrammar = {
  pools: {
    party: ["the petitioner", "the respondent", "the appellant", "the applicant", "the plaintiff", "the defendant", "the accused", "the complainant", "the State", "the opposite party"],
    counsel: ["learned counsel for the petitioner", "learned counsel for the respondents", "learned Additional Advocate General", "learned Public Prosecutor", "learned Senior Counsel appearing for the appellant", "learned standing counsel for the Union of India", "learned amicus curiae"],
    court: ["the learned Additional District Judge", "the learned trial court", "the learned Civil Judge (Senior Division)", "the learned Sessions Judge", "the learned Chief Judicial Magistrate", "the Rent Control Tribunal", "the Motor Accident Claims Tribunal", "the Family Court", "the learned Single Judge", "the Central Administrative Tribunal"],
    order: ["the impugned order", "the judgment and decree", "the order of dismissal", "the order of termination", "the award", "the order rejecting the application", "the order of conviction and sentence", "the eviction order"],
    act: ["the Code of Civil Procedure, 1908", "the Indian Contract Act, 1872", "the Transfer of Property Act, 1882", "the Negotiable Instruments Act, 1881", "the Hindu Marriage Act, 1955", "the Arbitration and Conciliation Act, 1996", "the Specific Relief Act, 1963", "the Limitation Act, 1963", "the Consumer Protection Act, 2019", "the Motor Vehicles Act, 1988", "the Right to Information Act, 2005", "the Industrial Disputes Act, 1947", "the Indian Evidence Act, 1872", "the Bharatiya Nyaya Sanhita, 2023", "the Bharatiya Nagarik Suraksha Sanhita, 2023", "the Bharatiya Sakshya Adhiniyam, 2023"],
    contend: ["contended that", "submitted that", "argued that", "urged that", "vehemently contended that", "fairly conceded that"],
    claim: ["the impugned order was passed without application of mind", "no opportunity of hearing was given before passing the order", "the findings of the trial court are perverse", "the suit was barred by limitation", "the petitioner is entitled to the benefit of the scheme", "the respondent has failed to prove the alleged debt", "the delay in filing the appeal was neither wilful nor deliberate", "the charges were framed without any material on record", "the terms of the agreement were never disputed", "the authorities acted in violation of the principles of natural justice", "the property in question is ancestral in nature", "the accused has been in custody for more than two years"],
    direct: ["The respondents are directed to", "The petitioner is permitted to", "The trial court is directed to", "The authorities shall", "The registry is directed to", "Let the respondents"],
    remedy: ["file a counter affidavit within four weeks", "reconsider the case of the petitioner in accordance with law", "decide the application within a period of three months", "release the pending dues along with interest", "list the matter before the appropriate bench", "supply a certified copy of the order to the parties", "conclude the trial as expeditiously as possible", "pass a speaking order after hearing the petitioner"],
    result: ["the writ petition is allowed", "the appeal is dismissed", "the petition is disposed of", "the revision petition is partly allowed", "the impugned order is set aside", "the matter is remanded for fresh consideration", "the bail application is allowed", "the application for condonation of delay is allowed"],
    principle: ["audi alteram partem", "nemo judex in causa sua", "natural justice", "res judicata", "proportionality", "legitimate expectation"],
    maxim: ["prima facie", "tentative", "interim", "provisional"],
    maxim_old: ["audi alteram partem", "res judicata", "sub judice", "prima facie", "bona fide", "mala fide", "ultra vires", "inter alia", "suo motu", "locus standi", "ratio decidendi", "obiter dicta", "mutatis mutandis", "ex parte", "status quo"],
    cite: ["{year} SCC OnLine SC {num}", "AIR {year} SC {num}", "({year}) {count} SCC {num}", "{year} (4) SCR {num}", "{year} CrLJ {num}"],
    case: ["State of {state} v. {surname}", "{surname} v. Union of India", "{surname} v. {surname}", "Municipal Corporation of {city} v. {surname}", "{surname} v. State of {state}"],
    surname: ["Ram Prasad", "Kamla Devi", "Hari Singh", "Suresh Chand", "Sunil Kumar", "Shanti Bai", "Mohd. Iqbal", "Gurpreet Kaur", "Rajendra Nath", "Lalita Sharma", "Om Prakash", "Bhagwati Devi"],
    age: ["28", "34", "41", "46", "52", "58", "63"],
    advocate: ["Shri R. K. Sharma", "Ms. Anita Verma", "Shri Mohd. Arif", "Smt. Kiran Bala", "Shri Harpreet Singh", "Ms. S. Lakshmi"],
    bond: ["Rs. 10,000", "Rs. 20,000", "Rs. 25,000", "Rs. 50,000", "Rs. 1,00,000"],
    sect: ["Section {sec}", "Section {sec}", "Order {count} Rule {count}", "Section {sec}(1)(b)", "Section {sec}(2)"],
    sec: ["9", "11", "34", "96", "100", "115", "138", "148", "151", "156", "173", "319", "420", "438", "439", "482", "498A", "5", "21", "25"],
    article: ["Article 14", "Article 16", "Article 21", "Article 32", "Article 226", "Article 227", "Article 311", "Article 300A"],
  },
  templates: [
    "{party|cap} has challenged {order} dated {date} passed by {court}.",
    "Heard {counsel} and perused the material available on record.",
    "{counsel|cap} {contend} {claim}.",
    "{direct} {remedy}.",
    "In view of the aforesaid facts and circumstances, {result}.",
    "The present petition has been filed under {sect} of {act} seeking quashing of {order} dated {date}.",
    "The writ petition under {article} of the Constitution of India challenges {order} dated {date}.",
    "It is well settled that the principle of {principle} must be followed by every quasi-judicial authority.",
    "The finding is only {maxim} in nature and shall not influence the final decision on merits.",
    "Reliance has been placed on the judgment in {case}, reported as {cite}.",
    "The provisions of {sect} of {act} are clearly attracted in the facts of the present case.",
    "{court|cap} has rightly held that {claim}.",
    "On a careful reading of the record, this Court finds that {claim}.",
    "List the matter on {date} for final hearing.",
    "Interim order passed earlier shall continue till the next date of hearing.",
    "No order as to costs.",
    "A copy of this order be sent to {court} for information and compliance.",
    "The case of {party} is that {claim}.",
    "{counsel|cap} {contend} the petition is not maintainable under {sect} of {act}.",
    "The suit was filed by {party} for declaration and permanent injunction in respect of the property situated at {city}.",
    "The accused was charged under {sect} of {act} and was tried by {court}.",
    "The question that arises for consideration is whether {claim}.",
    "Having regard to the long period of custody and the stage of trial, {result}.",
    "The petitioner shall furnish a personal bond of {bond} with one surety of the like amount.",
    "IN THE HIGH COURT OF {state|upper} AT {city|upper}, Writ Petition (Civil) No. {num} of {year}.",
    "IN THE COURT OF THE CIVIL JUDGE (SENIOR DIVISION), {city|upper}, Civil Suit No. {num}/{year}.",
    "I, {person}, aged about {age} years, resident of {city}, do hereby solemnly affirm and state as under.",
    "Verified at {city} on {date} that the contents of paragraphs 1 to {count} of this affidavit are true to my knowledge.",
    "It is, therefore, most respectfully prayed that this Hon'ble Court may be pleased to {remedy}.",
    "I hereby appoint and retain {advocate}, Advocate, to appear, act and plead for me in the above matter.",
    "The matter is adjourned to {date} at the request of {counsel}, subject to costs of {bond}.",
    "Service of notice upon {party} is complete; no one appears on their behalf despite service.",
    "Under {sect} of {act}, no suit shall be instituted after the expiry of the period of limitation.",
    "The appellant shall deposit {pct} of the decretal amount within six weeks as a condition for stay.",
    "Section {count}(2)(a) read with Section {count}(4) of {act} is relevant for deciding this issue.",
    "Annexure P-{count} is a true copy of the order dated {date} passed by {court}.",
  ],
};

// ── General awareness / news / essay style ───────────────────────────────
export const EN_GENERAL_G: StyleGrammar = {
  pools: {
    topic: ["The digital payment system", "Clean energy", "The rural road network", "Primary education", "Public health", "Water conservation", "Space research", "Organic farming", "Skill training", "Tourism", "The small-industries sector", "Railway modernisation", "Women's participation in the workforce", "Waste management", "Online learning", "Disaster preparedness", "Forest cover", "Cooperative banking", "Mobile connectivity", "Road safety"],
    effect: ["has changed the lives of millions of people", "has created new opportunities for young people", "has improved the quality of public services", "has reduced the cost of doing business", "has made rural areas more self-reliant", "has attracted the attention of policy makers", "needs sustained public support to succeed", "depends on the active participation of citizens"],
    adj: ["remarkable", "steady", "significant", "gradual", "impressive", "uneven", "encouraging", "visible"],
    sector: ["agriculture", "manufacturing", "the services sector", "renewable energy", "information technology", "healthcare", "textiles", "logistics", "food processing", "handicrafts"],
    people: ["farmers", "students", "workers", "teachers", "small traders", "young entrepreneurs", "women", "villagers", "patients", "senior citizens"],
    habit: ["read newspapers regularly", "save a part of their income", "plant trees around their homes", "use public transport", "keep their surroundings clean", "conserve electricity and water", "follow traffic rules", "spend time with books instead of screens"],
    value: ["honesty", "discipline", "patience", "hard work", "punctuality", "kindness", "self-confidence", "teamwork", "curiosity", "respect for others"],
    place: ["the village panchayat", "the district hospital", "the public library", "the local school", "the weekly market", "the railway station", "the community centre", "the block office"],
  },
  templates: [
    "{topic} {effect}.",
    "There has been {adj} growth in {sector} over the last {count} years.",
    "According to a recent report, nearly {pct} of {people} in {state} now benefit from better facilities.",
    "Experts believe that {sector} can create lakhs of jobs if it receives adequate investment.",
    "It is the duty of every citizen to {habit}.",
    "{value|cap} is the key to success in every field of life.",
    "A person who practises {value} every day earns the respect of society.",
    "{people|cap} in many districts have started to {habit}, which is a welcome change.",
    "The government has set a target of covering {count} lakh households under the new programme by {year}.",
    "In {year}, {city} hosted a national conference on {topic|lower}.",
    "Many {people} visit {place} every morning to get information about government schemes.",
    "The growth of {sector} depends on good roads, reliable electricity and trained manpower.",
    "{topic} is one of the most discussed subjects in competitive examinations.",
    "Small steps such as learning to {habit} can bring a big change over time.",
    "With the help of technology, {people} can now access services without visiting {place}.",
    "The literacy rate in {state} has improved steadily over the last decade.",
    "Regular practice, {value} and a positive attitude help candidates clear the typing test.",
    "Clean drinking water, sanitation and nutrition are the foundation of a healthy society.",
    "In {city}, more than {count} thousand {people} took part in a campaign on {topic|lower} last {month}.",
    "A survey of {count} districts in {state} found that {pct} of {people} now {habit}.",
    "The {place} in {city} now opens at {time} so that {people} can {habit}.",
    "{topic} was the theme of a seminar organised by the district administration of {city} on {date}.",
    "Between {year} and {year}, {sector} in {state} grew at an average rate of {pct} every year.",
    "{person} from {city} said that {topic|lower} {effect}.",
    "Students who {habit} every day are more confident in interviews and group discussions.",
    "A good habit, once formed, lasts for life; learning to {habit} is one such habit.",
    "Volunteers from {count} villages near {city} helped {people} understand {topic|lower}.",
    "The report released on {date} ranks {state} among the top states in {sector}.",
    "{people|cap} in {state} received training in {sector} under a programme that began in {year}.",
    "Experts at a conference in {city} said that {value} and {value} matter as much as skill.",
  ],
};

// ── Data entry ────────────────────────────────────────────────────────────
export const EN_DATA_G: StyleGrammar = {
  pools: {
    item: ["A4 paper reams", "ink cartridges", "office chairs", "LED tube lights", "steel almirahs", "files and folders", "stapler pins", "desktop computers", "UPS batteries", "printer toner", "register books", "ceiling fans", "water coolers", "network cables"],
    vendor: ["M/s Sharma Traders", "M/s Gupta Enterprises", "M/s National Suppliers", "M/s Bharat Stationers", "M/s Shree Ganesh Agencies", "M/s Om Sai Electronics", "M/s City Office Mart", "M/s Royal Furnishers"],
    status: ["approved", "pending", "rejected", "under verification", "dispatched", "delivered"],
    field: ["Employee ID", "Account No.", "Invoice No.", "Roll No.", "Application No.", "Voucher No.", "Order ID", "File No."],
  },
  templates: [
    "Invoice No. {ref} dated {date}: {count} {item} from {vendor} at {amt} each, total {amt}.",
    "{field}: {ref}, Name: {person}, City: {city}, PIN: {pin}, Mobile: {phone}.",
    "Received {count} {item} on {date} against Order No. {ref}; status: {status}.",
    "Opening balance {amt}, receipts {amt}, payments {amt}, closing balance {amt}.",
    "GST @ {pct} on {amt} is {amt}; net payable {amt}.",
    "{person}, {city}, {state} - {pin}; Phone: {phone}; Ref: {ref}.",
    "Stock register entry {count}: {item}, quantity {count}, rate {amt}, value {amt}.",
    "Salary for {month} {year}: basic {amt}, allowances {amt}, deductions {amt}, net {amt}.",
    "Application No. {ref} submitted on {date} at {time} is {status}.",
    "Cheque No. {num}{num} dated {date} for {amt} drawn on State Bank, {city} branch.",
  ],
};

// ── Medical (practice text, not advice) ───────────────────────────────────
export const EN_MEDICAL_G: StyleGrammar = {
  pools: {
    pt: ["A {age}-year-old male", "A {age}-year-old female", "The patient, aged {age} years,", "A {age}-year-old farmer", "A {age}-year-old schoolteacher", "An elderly woman aged {age} years"],
    complaint: ["fever with chills for {count} days", "cough and breathlessness for one week", "pain in the right lower abdomen since morning", "headache and vomiting for two days", "burning micturition for three days", "swelling of both feet for one month", "chest pain radiating to the left arm", "loose motions and weakness since yesterday", "joint pain and morning stiffness", "itching and rash over both arms", "giddiness on standing up", "loss of appetite and weight loss"],
    finding: ["Pulse {num}/min, BP {bp} mmHg, temperature {temp} F, SpO2 {spo2}% on room air.", "On examination, the patient was conscious, oriented and afebrile.", "Chest was clear on auscultation and heart sounds were normal.", "Abdomen was soft with mild tenderness in the epigastric region.", "There was no pallor, icterus, cyanosis or lymphadenopathy.", "Bilateral pedal oedema was present up to the ankles."],
    drug: ["Tab. Paracetamol 650 mg", "Tab. Pantoprazole 40 mg", "Cap. Amoxicillin 500 mg", "Tab. Cetirizine 10 mg", "Tab. Metformin 500 mg", "Tab. Amlodipine 5 mg", "Syp. Cough Expectorant 10 ml", "Tab. Ondansetron 4 mg", "Tab. Azithromycin 500 mg", "Tab. Vitamin D3 60,000 IU", "Tab. Iron and Folic Acid", "ORS sachets"],
    freq: ["OD", "BD", "TDS", "SOS", "HS", "once a week"],
    when: ["after food", "before breakfast", "at bedtime", "with plenty of water", "on an empty stomach"],
    test: ["CBC", "blood sugar fasting and PP", "HbA1c", "lipid profile", "LFT", "KFT", "urine routine", "chest X-ray PA view", "ECG", "ultrasound abdomen", "thyroid profile", "serum electrolytes"],
    diag: ["acute gastritis", "viral fever", "lower respiratory tract infection", "urinary tract infection", "type 2 diabetes mellitus", "essential hypertension", "iron deficiency anaemia", "allergic dermatitis", "acute gastroenteritis", "osteoarthritis of both knees"],
    advice: ["Plenty of oral fluids and rest are advised.", "Review after {count} days with reports.", "Avoid oily and spicy food.", "Return immediately if symptoms worsen.", "Monitor blood sugar at home and maintain a diary.", "Regular walking for thirty minutes is advised."],
  },
  templates: [
    "{pt} presented with {complaint}.",
    "{finding}",
    "{drug} {freq} {when} for {count} days.",
    "Investigations advised: {test}, {test} and {test}.",
    "Provisional diagnosis: {diag}.",
    "{advice}",
    "The patient was admitted on {date} and discharged on {date} in a stable condition.",
    "Haemoglobin {hb} g/dL, total leucocyte count {num}0 /cumm, platelets {count}.{count} lakh /cumm.",
    "Known case of {diag} for {count} years, on regular medication.",
    "Follow up in the outpatient department on {date} at {time}.",
    "S: {complaint|cap}. O: {finding} A: {diag|cap}. P: {drug} {freq} {when}.",
    "DISCHARGE SUMMARY — Diagnosis: {diag}. Course in hospital: uneventful. Condition at discharge: stable. Advice: {advice}",
    "Rx: {drug} {freq} x {count} days; {drug} {freq} x {count} days.",
    "Allergies: {allergy}. Past history: {diag} since {year}.",
    "Referred to the Department of {dept} for further evaluation.",
    "Investigations on {date}: {test} within normal limits; {test} awaited.",
    "Vitals at {time}: BP {bp} mmHg, pulse {num}/min, SpO2 {spo2}%, temperature {temp} F.",
    "Consent was taken from the patient and attendant after explaining the procedure in Hindi and English.",
    "Diet: {diet}. Activity: as tolerated. Next review on {date}.",
  ],
};
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).allergy = ["no known drug allergies", "allergic to penicillin", "allergic to sulpha drugs", "NSAID intolerance", "allergic to dust and pollen"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).dept = ["Cardiology", "Neurology", "Nephrology", "Gastroenterology", "Pulmonology", "Orthopaedics", "General Surgery", "Ophthalmology", "ENT", "Dermatology", "Psychiatry", "Obstetrics and Gynaecology", "Paediatrics"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).diet = ["diabetic diet with 1800 kcal per day", "low-salt diet", "soft diet for three days", "high-protein diet", "plenty of oral fluids", "liquid diet till tomorrow morning"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).age = ["24", "31", "38", "42", "45", "52", "58", "63", "67", "71"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).bp = ["120/80", "130/86", "140/90", "150/94", "110/70", "126/84"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).temp = ["98.6", "99.4", "100.2", "101.4", "102.0"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).spo2 = ["96", "97", "98", "99", "94"];
(EN_MEDICAL_G.pools as Record<string, readonly string[]>).hb = ["9.8", "10.6", "11.2", "12.4", "13.1", "14.0"];

// ── Customer support / office email ───────────────────────────────────────
export const EN_CUSTOMER_G: StyleGrammar = {
  pools: {
    greet: ["Dear Customer,", "Dear Sir/Madam,", "Hello,", "Greetings from the support team."],
    issue: ["your refund request", "the delay in delivery", "the incorrect bill", "your complaint about the network", "the failed transaction", "your request for a new connection", "the damaged product", "your account verification"],
    resolve: ["has been resolved", "has been escalated to the concerned team", "will be resolved within {count} working days", "is under review", "has been processed successfully"],
    ask: ["share your registered mobile number", "reply to this email with the order ID", "keep the reference number for future use", "visit the nearest service centre", "update the app to the latest version"],
  },
  templates: [
    "{greet} We regret the inconvenience caused regarding {issue}.",
    "Please note that {issue} {resolve}.",
    "Kindly {ask} so that we can assist you better.",
    "Your ticket number is {ref} and our team will contact you on {phone}.",
    "An amount of {amt} will be credited to your account by {date}.",
    "Thank you for your patience and for choosing our services.",
  ],
};

// ── Software / IT office ──────────────────────────────────────────────────
export const EN_SOFTWARE_G: StyleGrammar = {
  pools: {
    thing: ["the login page", "the payment module", "the user dashboard", "the reporting service", "the database backup", "the mobile app", "the search feature", "the email notifications", "the API gateway", "the admin panel"],
    did: ["was deployed to production", "failed the automated tests", "was rolled back after a bug was found", "now loads in under two seconds", "needs a security review", "was migrated to the new server"],
  },
  templates: [
    "The update to {thing} {did} on {date}.",
    "Please raise a ticket if {thing} shows an error after the release.",
    "Version {count}.{count}.{count} of {thing} fixes {count} known issues.",
    "The team will review {thing} in the sprint meeting at {time}.",
  ],
};

export const EN_GRAMMARS = {
  official: EN_OFFICIAL_G,
  legal: EN_LEGAL_G,
  general: EN_GENERAL_G,
  news: EN_GENERAL_G,
  data: EN_DATA_G,
  medical: EN_MEDICAL_G,
  customer: EN_CUSTOMER_G,
  software: EN_SOFTWARE_G,
} as const;
