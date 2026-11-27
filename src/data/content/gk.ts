/**
 * "Learn while you type" — general-awareness passages written for typing
 * practice, each tagged with facts for the short recall quiz after the test.
 * Only stable, well-established facts (polity, history, geography, science).
 * Monthly current affairs are added by admins from the panel (Passage model).
 */

export interface GkFact {
  q: string;
  options: [string, string, string, string];
  answer: number;
}
export interface GkPassage {
  id: string;
  lang: "english" | "hindi";
  topic: string;
  text: string;
  facts: GkFact[];
}

export const GK_PASSAGES: GkPassage[] = [
  // ── English ─────────────────────────────────────────────────────────────
  {
    id: "en-constitution",
    lang: "english",
    topic: "Polity",
    text: "The Constitution of India was adopted by the Constituent Assembly on 26 November 1949 and came into force on 26 January 1950. Dr. B. R. Ambedkar chaired its Drafting Committee. Every year, 26 November is observed as Constitution Day, while 26 January is celebrated as Republic Day across the country.",
    facts: [
      { q: "When did the Constitution of India come into force?", options: ["15 August 1947", "26 November 1949", "26 January 1950", "2 October 1950"], answer: 2 },
      { q: "Who chaired the Drafting Committee of the Constitution?", options: ["Dr. Rajendra Prasad", "Dr. B. R. Ambedkar", "Jawaharlal Nehru", "Sardar Patel"], answer: 1 },
    ],
  },
  {
    id: "en-fundamental-rights",
    lang: "english",
    topic: "Polity",
    text: "Fundamental Rights are listed in Part III of the Constitution, from Article 12 to Article 35. Article 32, the right to constitutional remedies, allows a citizen to approach the Supreme Court directly when a fundamental right is violated. Dr. Ambedkar described Article 32 as the heart and soul of the Constitution.",
    facts: [
      { q: "Fundamental Rights are in which Part of the Constitution?", options: ["Part II", "Part III", "Part IV", "Part V"], answer: 1 },
      { q: "Which Article gives the right to constitutional remedies?", options: ["Article 14", "Article 21", "Article 32", "Article 51A"], answer: 2 },
    ],
  },
  {
    id: "en-panchayat",
    lang: "english",
    topic: "Polity",
    text: "The 73rd Constitutional Amendment of 1992 gave constitutional status to Panchayati Raj institutions, and the 74th Amendment did the same for urban local bodies. Gram Sabhas, Panchayat Samitis and Zila Parishads form the three tiers in most states. National Panchayati Raj Day is observed on 24 April.",
    facts: [
      { q: "Which Constitutional Amendment gave constitutional status to Panchayats?", options: ["42nd", "61st", "73rd", "86th"], answer: 2 },
      { q: "National Panchayati Raj Day is observed on —", options: ["24 April", "5 June", "15 September", "2 October"], answer: 0 },
    ],
  },
  {
    id: "en-rti",
    lang: "english",
    topic: "Governance",
    text: "The Right to Information Act, 2005 lets any citizen ask a public authority for information. The Public Information Officer must normally reply within thirty days. If the information concerns the life or liberty of a person, it must be given within forty-eight hours. Appeals lie first within the department and then to the Information Commission.",
    facts: [
      { q: "Normal time limit to reply to an RTI application?", options: ["7 days", "15 days", "30 days", "60 days"], answer: 2 },
      { q: "Information about life or liberty must be given within —", options: ["24 hours", "48 hours", "7 days", "10 days"], answer: 1 },
    ],
  },
  {
    id: "en-tropic",
    lang: "english",
    topic: "Geography",
    text: "The Tropic of Cancer passes through eight Indian states: Gujarat, Rajasthan, Madhya Pradesh, Chhattisgarh, Jharkhand, West Bengal, Tripura and Mizoram. Indian Standard Time is based on the 82.5 degree east longitude, which passes near Mirzapur in Uttar Pradesh. IST is five and a half hours ahead of Greenwich Mean Time.",
    facts: [
      { q: "Through how many Indian states does the Tropic of Cancer pass?", options: ["Six", "Seven", "Eight", "Ten"], answer: 2 },
      { q: "IST is based on which longitude?", options: ["75° E", "80° E", "82.5° E", "88.5° E"], answer: 2 },
    ],
  },
  {
    id: "en-ganga",
    lang: "english",
    topic: "Geography",
    text: "The Ganga is the longest river of India. It rises from the Gangotri glacier in Uttarakhand as the Bhagirathi and is called the Ganga after it meets the Alaknanda at Devprayag. Along with the Brahmaputra it forms one of the largest deltas in the world, the Sundarbans, which is home to the Royal Bengal tiger.",
    facts: [
      { q: "Where does the Bhagirathi join the Alaknanda to form the Ganga?", options: ["Rishikesh", "Haridwar", "Devprayag", "Rudraprayag"], answer: 2 },
      { q: "The Sundarbans delta is formed by the Ganga and the —", options: ["Yamuna", "Brahmaputra", "Mahanadi", "Godavari"], answer: 1 },
    ],
  },
  {
    id: "en-photosynthesis",
    lang: "english",
    topic: "Science",
    text: "Green plants make their own food by photosynthesis. Using sunlight, they combine carbon dioxide from the air with water from the soil to form glucose and release oxygen. The green pigment chlorophyll, found in chloroplasts, captures the light energy. This process supports almost all life on Earth.",
    facts: [
      { q: "Which gas do plants release during photosynthesis?", options: ["Carbon dioxide", "Nitrogen", "Oxygen", "Hydrogen"], answer: 2 },
      { q: "The pigment that captures light in plants is —", options: ["Haemoglobin", "Chlorophyll", "Melanin", "Keratin"], answer: 1 },
    ],
  },
  {
    id: "en-body",
    lang: "english",
    topic: "Science",
    text: "The skin is the largest organ of the human body. The normal body temperature of a healthy adult is about 37 degrees Celsius, or 98.6 degrees Fahrenheit. Red blood cells carry oxygen with the help of haemoglobin, while white blood cells protect the body against infection.",
    facts: [
      { q: "The largest organ of the human body is the —", options: ["Liver", "Skin", "Brain", "Lungs"], answer: 1 },
      { q: "Normal human body temperature in Celsius is about —", options: ["35°", "36°", "37°", "39°"], answer: 2 },
    ],
  },
  {
    id: "en-isro",
    lang: "english",
    topic: "Science & Technology",
    text: "The Indian Space Research Organisation was set up in 1969. On 23 August 2023, the Vikram lander of Chandrayaan-3 landed near the south pole of the Moon, making India the first country to land in that region. India now observes 23 August as National Space Day.",
    facts: [
      { q: "ISRO was set up in —", options: ["1962", "1969", "1975", "1980"], answer: 1 },
      { q: "National Space Day in India is observed on —", options: ["14 July", "23 August", "1 October", "4 December"], answer: 1 },
    ],
  },
  {
    id: "en-rbi-gst",
    lang: "english",
    topic: "Economy",
    text: "The Reserve Bank of India was established on 1 April 1935 and is the central bank of the country. It issues currency notes and regulates banks. The Goods and Services Tax, a single indirect tax that replaced many central and state taxes, came into effect on 1 July 2017.",
    facts: [
      { q: "The RBI was established on —", options: ["1 April 1935", "15 August 1947", "1 January 1949", "1 July 1969"], answer: 0 },
      { q: "GST came into effect on —", options: ["1 April 2016", "8 November 2016", "1 July 2017", "1 April 2018"], answer: 2 },
    ],
  },
  {
    id: "en-upi",
    lang: "english",
    topic: "Economy",
    text: "The Unified Payments Interface, launched in 2016 by the National Payments Corporation of India, allows instant transfers between bank accounts using a mobile phone. Small shopkeepers, vegetable sellers and auto drivers across the country now accept payments through QR codes, which has made digital payments a part of daily life.",
    facts: [
      { q: "UPI was launched by —", options: ["RBI", "SBI", "NPCI", "SEBI"], answer: 2 },
      { q: "UPI was launched in the year —", options: ["2012", "2014", "2016", "2019"], answer: 2 },
    ],
  },
  {
    id: "en-dandi",
    lang: "english",
    topic: "History",
    text: "Mahatma Gandhi began the Dandi March from Sabarmati Ashram on 12 March 1930 to break the salt law. He reached Dandi on the Gujarat coast on 6 April 1930 and made salt from sea water. The march started the Civil Disobedience Movement. The Quit India Movement was launched later, on 8 August 1942.",
    facts: [
      { q: "The Dandi March began in —", options: ["1920", "1930", "1942", "1947"], answer: 1 },
      { q: "The Quit India Movement was launched on —", options: ["8 August 1942", "15 August 1942", "26 January 1930", "12 March 1930"], answer: 0 },
    ],
  },
  {
    id: "en-1857",
    lang: "english",
    topic: "History",
    text: "The Revolt of 1857, often called the First War of Independence, began at Meerut on 10 May 1857 when sepoys rose against the East India Company. Leaders such as Rani Lakshmibai of Jhansi, Tantia Tope, Begum Hazrat Mahal and Kunwar Singh fought bravely. After the revolt, the British Crown took over the government of India in 1858.",
    facts: [
      { q: "The Revolt of 1857 began at —", options: ["Delhi", "Meerut", "Kanpur", "Lucknow"], answer: 1 },
      { q: "Rani Lakshmibai was the queen of —", options: ["Gwalior", "Jhansi", "Awadh", "Indore"], answer: 1 },
    ],
  },
  {
    id: "en-computer",
    lang: "english",
    topic: "Computers",
    text: "The Central Processing Unit is called the brain of the computer. One byte is made of eight bits. RAM is volatile memory, which means its data is lost when the power goes off, while ROM keeps its data permanently. A keyboard and mouse are input devices, and a monitor and printer are output devices.",
    facts: [
      { q: "One byte is equal to —", options: ["4 bits", "8 bits", "16 bits", "1024 bits"], answer: 1 },
      { q: "Which memory loses its data when power is switched off?", options: ["ROM", "Hard disk", "RAM", "Pen drive"], answer: 2 },
    ],
  },
  {
    id: "en-environment",
    lang: "english",
    topic: "Environment",
    text: "World Environment Day is observed on 5 June every year. The ozone layer in the stratosphere protects life on Earth from harmful ultraviolet rays of the Sun. Planting trees, saving water and reducing single-use plastic are simple steps every citizen can take to protect the environment.",
    facts: [
      { q: "World Environment Day is observed on —", options: ["22 April", "5 June", "16 September", "1 December"], answer: 1 },
      { q: "The ozone layer protects us from —", options: ["Infrared rays", "Ultraviolet rays", "X-rays", "Radio waves"], answer: 1 },
    ],
  },
  {
    id: "en-sports",
    lang: "english",
    topic: "Sports",
    text: "National Sports Day is celebrated in India on 29 August, the birthday of the hockey legend Major Dhyan Chand. The Olympic flag has five interlocking rings that represent the five inhabited continents. India's highest sporting honour is named after Major Dhyan Chand.",
    facts: [
      { q: "National Sports Day in India is on —", options: ["29 August", "15 August", "2 October", "14 November"], answer: 0 },
      { q: "How many rings are there on the Olympic flag?", options: ["Four", "Five", "Six", "Seven"], answer: 1 },
    ],
  },
  // ── हिंदी ────────────────────────────────────────────────────────────────
  {
    id: "hi-constitution",
    lang: "hindi",
    topic: "राजव्यवस्था",
    text: "भारत का संविधान 26 नवंबर 1949 को संविधान सभा द्वारा अंगीकृत किया गया और 26 जनवरी 1950 को लागू हुआ। डॉ. भीमराव अंबेडकर इसकी प्रारूप समिति के अध्यक्ष थे। हर वर्ष 26 नवंबर को संविधान दिवस तथा 26 जनवरी को गणतंत्र दिवस मनाया जाता है।",
    facts: [
      { q: "भारत का संविधान कब लागू हुआ?", options: ["15 अगस्त 1947", "26 नवंबर 1949", "26 जनवरी 1950", "2 अक्टूबर 1950"], answer: 2 },
      { q: "संविधान की प्रारूप समिति के अध्यक्ष कौन थे?", options: ["डॉ. राजेंद्र प्रसाद", "डॉ. भीमराव अंबेडकर", "जवाहरलाल नेहरू", "सरदार पटेल"], answer: 1 },
    ],
  },
  {
    id: "hi-panchayat",
    lang: "hindi",
    topic: "राजव्यवस्था",
    text: "वर्ष 1992 के 73वें संविधान संशोधन द्वारा पंचायती राज संस्थाओं को संवैधानिक दर्जा मिला, जबकि 74वें संशोधन ने शहरी स्थानीय निकायों को यह दर्जा दिया। अधिकांश राज्यों में ग्राम पंचायत, पंचायत समिति और जिला परिषद तीन स्तर हैं। राष्ट्रीय पंचायती राज दिवस 24 अप्रैल को मनाया जाता है।",
    facts: [
      { q: "पंचायतों को संवैधानिक दर्जा किस संशोधन से मिला?", options: ["42वाँ", "61वाँ", "73वाँ", "86वाँ"], answer: 2 },
      { q: "राष्ट्रीय पंचायती राज दिवस कब मनाया जाता है?", options: ["24 अप्रैल", "5 जून", "15 सितंबर", "2 अक्टूबर"], answer: 0 },
    ],
  },
  {
    id: "hi-rti",
    lang: "hindi",
    topic: "शासन",
    text: "सूचना का अधिकार अधिनियम, 2005 के अंतर्गत कोई भी नागरिक लोक प्राधिकारी से सूचना माँग सकता है। जन सूचना अधिकारी को सामान्यतः तीस दिनों के भीतर उत्तर देना होता है। यदि सूचना किसी व्यक्ति के जीवन या स्वतंत्रता से संबंधित हो, तो उसे अड़तालीस घंटों के भीतर देना अनिवार्य है।",
    facts: [
      { q: "RTI आवेदन का उत्तर सामान्यतः कितने दिनों में देना होता है?", options: ["7 दिन", "15 दिन", "30 दिन", "60 दिन"], answer: 2 },
      { q: "जीवन या स्वतंत्रता से जुड़ी सूचना कितने समय में देनी होती है?", options: ["24 घंटे", "48 घंटे", "7 दिन", "10 दिन"], answer: 1 },
    ],
  },
  {
    id: "hi-ganga",
    lang: "hindi",
    topic: "भूगोल",
    text: "गंगा भारत की सबसे लंबी नदी है। यह उत्तराखंड के गंगोत्री हिमनद से भागीरथी के रूप में निकलती है और देवप्रयाग में अलकनंदा से मिलने के बाद गंगा कहलाती है। ब्रह्मपुत्र के साथ मिलकर यह विश्व के सबसे बड़े डेल्टाओं में से एक, सुंदरबन, का निर्माण करती है।",
    facts: [
      { q: "भागीरथी और अलकनंदा कहाँ मिलती हैं?", options: ["ऋषिकेश", "हरिद्वार", "देवप्रयाग", "रुद्रप्रयाग"], answer: 2 },
      { q: "सुंदरबन डेल्टा गंगा और किस नदी से बनता है?", options: ["यमुना", "ब्रह्मपुत्र", "महानदी", "गोदावरी"], answer: 1 },
    ],
  },
  {
    id: "hi-tropic",
    lang: "hindi",
    topic: "भूगोल",
    text: "कर्क रेखा भारत के आठ राज्यों से होकर गुजरती है: गुजरात, राजस्थान, मध्य प्रदेश, छत्तीसगढ़, झारखंड, पश्चिम बंगाल, त्रिपुरा और मिजोरम। भारतीय मानक समय 82.5 अंश पूर्वी देशांतर पर आधारित है, जो उत्तर प्रदेश के मिर्जापुर के पास से गुजरता है।",
    facts: [
      { q: "कर्क रेखा भारत के कितने राज्यों से गुजरती है?", options: ["छह", "सात", "आठ", "दस"], answer: 2 },
      { q: "भारतीय मानक समय किस देशांतर पर आधारित है?", options: ["75° पूर्व", "80° पूर्व", "82.5° पूर्व", "88.5° पूर्व"], answer: 2 },
    ],
  },
  {
    id: "hi-photosynthesis",
    lang: "hindi",
    topic: "विज्ञान",
    text: "हरे पौधे प्रकाश संश्लेषण द्वारा अपना भोजन स्वयं बनाते हैं। सूर्य के प्रकाश की सहायता से वे वायु की कार्बन डाइऑक्साइड और मिट्टी के जल से ग्लूकोज बनाते हैं तथा ऑक्सीजन छोड़ते हैं। पत्तियों में पाया जाने वाला हरा वर्णक क्लोरोफिल प्रकाश ऊर्जा को ग्रहण करता है।",
    facts: [
      { q: "प्रकाश संश्लेषण में पौधे कौन सी गैस छोड़ते हैं?", options: ["कार्बन डाइऑक्साइड", "नाइट्रोजन", "ऑक्सीजन", "हाइड्रोजन"], answer: 2 },
      { q: "पौधों में प्रकाश ग्रहण करने वाला वर्णक कौन सा है?", options: ["हीमोग्लोबिन", "क्लोरोफिल", "मेलानिन", "केराटिन"], answer: 1 },
    ],
  },
  {
    id: "hi-dandi",
    lang: "hindi",
    topic: "इतिहास",
    text: "महात्मा गांधी ने नमक कानून तोड़ने के लिए 12 मार्च 1930 को साबरमती आश्रम से दांडी यात्रा शुरू की। वे 6 अप्रैल 1930 को गुजरात के तट पर दांडी पहुँचे और समुद्र के पानी से नमक बनाया। इसी से सविनय अवज्ञा आंदोलन आरंभ हुआ। भारत छोड़ो आंदोलन 8 अगस्त 1942 को शुरू हुआ।",
    facts: [
      { q: "दांडी यात्रा किस वर्ष शुरू हुई?", options: ["1920", "1930", "1942", "1947"], answer: 1 },
      { q: "भारत छोड़ो आंदोलन कब शुरू हुआ?", options: ["8 अगस्त 1942", "15 अगस्त 1942", "26 जनवरी 1930", "12 मार्च 1930"], answer: 0 },
    ],
  },
  {
    id: "hi-rbi-gst",
    lang: "hindi",
    topic: "अर्थव्यवस्था",
    text: "भारतीय रिज़र्व बैंक की स्थापना 1 अप्रैल 1935 को हुई थी। यह देश का केंद्रीय बैंक है, जो मुद्रा जारी करता है और बैंकों का नियमन करता है। वस्तु एवं सेवा कर, जिसने अनेक केंद्रीय और राज्य करों का स्थान लिया, 1 जुलाई 2017 से लागू हुआ।",
    facts: [
      { q: "भारतीय रिज़र्व बैंक की स्थापना कब हुई?", options: ["1 अप्रैल 1935", "15 अगस्त 1947", "1 जनवरी 1949", "1 जुलाई 1969"], answer: 0 },
      { q: "GST कब से लागू हुआ?", options: ["1 अप्रैल 2016", "8 नवंबर 2016", "1 जुलाई 2017", "1 अप्रैल 2018"], answer: 2 },
    ],
  },
  {
    id: "hi-isro",
    lang: "hindi",
    topic: "विज्ञान एवं प्रौद्योगिकी",
    text: "भारतीय अंतरिक्ष अनुसंधान संगठन की स्थापना 1969 में हुई। 23 अगस्त 2023 को चंद्रयान-3 का विक्रम लैंडर चंद्रमा के दक्षिणी ध्रुव के पास उतरा और भारत उस क्षेत्र में उतरने वाला पहला देश बना। अब हर वर्ष 23 अगस्त को राष्ट्रीय अंतरिक्ष दिवस मनाया जाता है।",
    facts: [
      { q: "इसरो की स्थापना किस वर्ष हुई?", options: ["1962", "1969", "1975", "1980"], answer: 1 },
      { q: "राष्ट्रीय अंतरिक्ष दिवस कब मनाया जाता है?", options: ["14 जुलाई", "23 अगस्त", "1 अक्टूबर", "4 दिसंबर"], answer: 1 },
    ],
  },
  {
    id: "hi-environment",
    lang: "hindi",
    topic: "पर्यावरण",
    text: "विश्व पर्यावरण दिवस हर वर्ष 5 जून को मनाया जाता है। समताप मंडल में स्थित ओज़ोन परत सूर्य की हानिकारक पराबैंगनी किरणों से पृथ्वी के जीवन की रक्षा करती है। पेड़ लगाना, पानी बचाना और एक बार उपयोग होने वाले प्लास्टिक को कम करना हर नागरिक के लिए आसान कदम हैं।",
    facts: [
      { q: "विश्व पर्यावरण दिवस कब मनाया जाता है?", options: ["22 अप्रैल", "5 जून", "16 सितंबर", "1 दिसंबर"], answer: 1 },
      { q: "ओज़ोन परत हमें किससे बचाती है?", options: ["अवरक्त किरणों से", "पराबैंगनी किरणों से", "एक्स-किरणों से", "रेडियो तरंगों से"], answer: 1 },
    ],
  },
];

export const gkFor = (lang: "english" | "hindi") => GK_PASSAGES.filter((p) => p.lang === lang);
