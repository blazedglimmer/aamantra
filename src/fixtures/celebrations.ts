// Synthetic fixtures F1–F5 (DATABASE-DESIGN §8; UX §5). Every name, place and number here is
// made up: common names, not data about real people (PO decision 14 Dec 2026). Phone numbers use
// the reserved-looking +91 90000 00000 pattern. Used by tests, the seed and the design gallery.
import type { Source } from "../modules/rendering/idoc.ts";

const id = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const noPhotos = { cover: null, gallery: [] };

export const F1: Source = {
  type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", designKey: "akshar",
  designOptions: { palette: "paithani", voice: "classical", numerals: "native", invocation: true },
  content: {
    intro: { mr: "आमच्या घरी होणाऱ्या मंगलकार्यास आपण सहकुटुंब सहपरिवार उपस्थित राहून वधूवरांस शुभाशीर्वाद द्यावेत, ही आग्रहाची विनंती.", en: "With great joy we invite you and your family to bless the couple with your presence." },
    blessing: { mr: "आपली उपस्थिती व शुभाशीर्वाद हाच आमचा आहेर.", en: "Your presence and blessings are our greatest gift." },
    rsvpNote: { mr: "काही अडचण असल्यास कृपया कुटुंबीयांशी संपर्क साधावा.", en: "For any help, please call the family." },
    contact: { mr: "संपर्क: +91 90000 00000", en: "Contact: +91 90000 00000" },
  },
  principals: [
    { id: id(1), name: { mr: "अनुश्री", en: "Anushree" }, honorific: { mr: "चि.सौ.कां.", en: "" }, roleLabel: { mr: "वधू", en: "Bride" }, parentName: { mr: "श्री. सुधीर व सौ. माधवी कुलकर्णी", en: "Sudhir & Madhavi Kulkarni" }, parentKin: { mr: "यांची ज्येष्ठ कन्या", en: "elder daughter of" }, photoId: null },
    { id: id(2), name: { mr: "सिद्धार्थ", en: "Siddharth" }, honorific: { mr: "चि.", en: "" }, roleLabel: { mr: "वर", en: "Groom" }, parentName: { mr: "श्री. प्रकाश व सौ. वंदना जोशी", en: "Prakash & Vandana Joshi" }, parentKin: { mr: "यांचे सुपुत्र", en: "son of" }, photoId: null },
  ],
  families: [
    { id: id(10), label: { mr: "आमंत्रक", en: "Hosts" }, members: [
      { id: id(11), name: { mr: "सुधीर व माधवी कुलकर्णी", en: "Sudhir & Madhavi Kulkarni" }, honorific: { mr: "श्री. व सौ.", en: "" }, kinLabel: null, isMemorial: false, withFamily: true },
      { id: id(12), name: { mr: "प्रकाश व वंदना जोशी", en: "Prakash & Vandana Joshi" }, honorific: { mr: "श्री. व सौ.", en: "" }, kinLabel: null, isMemorial: false, withFamily: true },
    ] },
    { id: id(13), label: { mr: "स्वागतोत्सुक", en: "Eagerly awaiting your presence" }, members: [
      { id: id(14), name: { mr: "विनायक कुलकर्णी", en: "Vinayak Kulkarni" }, honorific: { mr: "", en: "" }, kinLabel: { mr: "आजोबा", en: "Grandfather" }, isMemorial: true, withFamily: false },
      { id: id(15), name: { mr: "शकुंतला कुलकर्णी", en: "Shakuntala Kulkarni" }, honorific: { mr: "श्रीमती", en: "Smt." }, kinLabel: { mr: "आजी", en: "Grandmother" }, isMemorial: false, withFamily: false },
      { id: id(16), name: { mr: "अजय व स्मिता देशमुख", en: "Ajay & Smita Deshmukh" }, honorific: { mr: "श्री. व सौ.", en: "" }, kinLabel: { mr: "मामा व मामी", en: "Uncle & aunt" }, isMemorial: false, withFamily: true },
      { id: id(17), name: { mr: "कु. ऋतुजा व चि. ओंकार", en: "Rutuja & Omkar" }, honorific: { mr: "", en: "" }, kinLabel: { mr: "भावंडे", en: "Siblings" }, isMemorial: false, withFamily: false },
    ] },
  ],
  venues: [
    { id: id(20), kind: "HOME", name: { mr: "कुलकर्णी निवास", en: "Kulkarni residence" }, address: { mr: "१२, गुलमोहर सोसायटी", en: "12, Gulmohar Society" }, city: { mr: "कोथरूड, पुणे", en: "Kothrud, Pune" }, mapsUrl: null, precision: "AREA", note: null },
    { id: id(21), kind: "VENUE", name: { mr: "श्रीकृष्ण मंगल कार्यालय", en: "Shrikrishna Mangal Karyalay" }, address: { mr: "कर्वे रस्ता", en: "Karve Road" }, city: { mr: "पुणे", en: "Pune" }, mapsUrl: "https://maps.google.com/?q=Karve+Road+Pune", precision: "EXACT", note: { mr: "पार्किंगची सोय आहे", en: "Parking available" } },
    { id: id(22), kind: "VENUE", name: { mr: "नक्षत्र लॉन्स", en: "Nakshatra Lawns" }, address: { mr: "बाणेर रस्ता", en: "Baner Road" }, city: { mr: "पुणे", en: "Pune" }, mapsUrl: "https://maps.google.com/?q=Baner+Road+Pune", precision: "EXACT", note: null },
  ],
  events: [
    { id: id(30), name: { mr: "हळद", en: "Haldi" }, packKey: "mr.haldi", date: "2027-02-11", startTime: "10:00", endTime: "13:00", timePhrase: null, traditionalDate: null, venueId: id(20), note: null },
    { id: id(31), name: { mr: "मेहंदी", en: "Mehendi" }, packKey: "mr.mehendi", date: "2027-02-11", startTime: "17:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(20), note: null },
    { id: id(32), name: { mr: "सीमांतपूजन", en: "Simant Pujan" }, packKey: "mr.simant-pujan", date: "2027-02-12", startTime: "18:30", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(21), note: null },
    { id: id(33), name: { mr: "शुभविवाह", en: "Wedding ceremony" }, packKey: "mr.lagna", date: "2027-02-13", startTime: "11:35", endTime: null, timePhrase: { mr: "शुभमुहूर्त सकाळी ११:३५", en: "Auspicious time 11:35 am" }, traditionalDate: { mr: "माघ शुद्ध सप्तमी", en: "" }, venueId: id(21), note: null },
    { id: id(34), name: { mr: "स्वागत समारंभ", en: "Reception" }, packKey: "mr.reception", date: "2027-02-13", startTime: "19:30", endTime: "22:30", timePhrase: null, traditionalDate: null, venueId: id(22), note: null },
  ],
  photos: noPhotos,
};

export const F2: Source = {
  type: "ENGAGEMENT", typeLabel: null, traditionPack: "mr-engagement@1", contentLocales: ["en", "mr"], primaryLocale: "en", designKey: "utsav",
  designOptions: { palette: "patola", voice: "contemporary", numerals: "latin", invocation: false },
  content: { intro: { en: "Two families, one celebration. Join us as Aarav and Kabir make it official.", mr: "दोन कुटुंबे, एक आनंदसोहळा. आरव आणि कबीर यांच्या साखरपुड्याला अवश्य या." } },
  principals: [
    { id: id(101), name: { en: "Aarav", mr: "आरव" }, honorific: null, roleLabel: { en: "Partner", mr: "जोडीदार" }, parentName: null, parentKin: null, photoId: null },
    { id: id(102), name: { en: "Kabir", mr: "कबीर" }, honorific: null, roleLabel: { en: "Partner", mr: "जोडीदार" }, parentName: null, parentKin: null, photoId: null },
  ],
  families: [
    { id: id(110), label: { en: "The Mehta family", mr: "मेहता परिवार" }, members: [{ id: id(111), name: { en: "Rohan & Priya Mehta", mr: "रोहन व प्रिया मेहता" }, honorific: null, kinLabel: null, isMemorial: false, withFamily: true }] },
    { id: id(112), label: { en: "The Pinto family", mr: "पिंटो परिवार" }, members: [{ id: id(113), name: { en: "Joseph & Maria Pinto", mr: "जोसेफ व मारिया पिंटो" }, honorific: null, kinLabel: null, isMemorial: false, withFamily: true }] },
    { id: id(114), label: { en: "Chosen family", mr: "मित्रपरिवार" }, members: [{ id: id(115), name: { en: "Friends from Bandra", mr: "वांद्र्याचे मित्र" }, honorific: null, kinLabel: null, isMemorial: false, withFamily: false }] },
  ],
  venues: [{ id: id(120), kind: "VENUE", name: { en: "Sea Breeze Terrace", mr: "सी ब्रीझ टेरेस" }, address: { en: "Carter Road", mr: "कार्टर रोड" }, city: { en: "Mumbai", mr: "मुंबई" }, mapsUrl: "https://maps.google.com/?q=Carter+Road+Mumbai", precision: "EXACT", note: null }],
  events: [
    { id: id(130), name: { en: "Ring ceremony", mr: "अंगठी समारंभ" }, packKey: "mr.ring", date: "2027-03-06", startTime: "17:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(120), note: null },
    { id: id(131), name: { en: "Dinner", mr: "स्नेहभोजन" }, packKey: "mr.dinner", date: "2027-03-06", startTime: "19:30", endTime: "23:00", timePhrase: null, traditionalDate: null, venueId: id(120), note: null },
    { id: id(132), name: { en: "Brunch", mr: "ब्रंच" }, packKey: null, date: "2027-03-07", startTime: "11:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(120), note: null },
  ],
  photos: noPhotos,
};

export const F3: Source = {
  type: "CUSTOM", typeLabel: { mr: "अमृत महोत्सव", en: "75th birthday" }, traditionPack: "custom@1", contentLocales: ["mr", "en"], primaryLocale: "mr", designKey: "akshar",
  designOptions: { palette: "bandhani", voice: "classical", numerals: "native", invocation: false },
  content: { intro: { mr: "आमच्या आईच्या अमृत महोत्सवानिमित्त आयोजित स्नेहमेळाव्यास आपण अवश्य उपस्थित राहावे.", en: "Join us to celebrate our mother's 75th birthday." } },
  principals: [{ id: id(201), name: { mr: "सुमन पाटील", en: "Suman Patil" }, honorific: { mr: "श्रीमती", en: "Smt." }, roleLabel: { mr: "सत्कारमूर्ती", en: "In honour of" }, parentName: null, parentKin: null, photoId: null }],
  families: [{ id: id(210), label: { mr: "आमंत्रक", en: "Hosts" }, members: [{ id: id(211), name: { mr: "पाटील परिवार", en: "The Patil family" }, honorific: null, kinLabel: null, isMemorial: false, withFamily: false }] }],
  venues: [{ id: id(220), kind: "VENUE", name: { mr: "स्नेहबंध सभागृह", en: "Snehbandh Hall" }, address: { mr: "स्टेशन रोड", en: "Station Road" }, city: { mr: "नाशिक", en: "Nashik" }, mapsUrl: null, precision: "EXACT", note: null }],
  events: [{ id: id(230), name: { mr: "अमृत महोत्सव सोहळा", en: "Birthday celebration" }, packKey: "custom.main", date: "2027-04-18", startTime: "18:00", endTime: "21:00", timePhrase: null, traditionalDate: null, venueId: id(220), note: null }],
  photos: noPhotos,
};

export const F4: Source = {
  type: "CUSTOM", typeLabel: { en: "Book launch" }, traditionPack: "custom@1", contentLocales: ["en"], primaryLocale: "en", designKey: "utsav",
  designOptions: { palette: "ink", voice: "contemporary", numerals: "latin", invocation: false },
  content: { intro: { en: "A small online evening to launch my first book. Everyone is welcome." } },
  principals: [{ id: id(301), name: { en: "Meera Iyer" }, honorific: null, roleLabel: { en: "Host" }, parentName: null, parentKin: null, photoId: null }],
  families: [],
  venues: [{ id: id(320), kind: "ONLINE", name: { en: "Online (link shared by email)" }, address: null, city: null, mapsUrl: null, precision: "HIDDEN", note: null }],
  events: [{ id: id(330), name: { en: "Launch evening" }, packKey: null, date: null, startTime: null, endTime: null, timePhrase: null, traditionalDate: null, venueId: id(320), note: null }],
  photos: noPhotos,
};

const FIRST = ["आदित्य", "अमृता", "अनिकेत", "अपर्णा", "भूषण", "चैतन्य", "दीपाली", "गौरव", "हर्षदा", "केतकी", "मंगेश", "नेहा", "निखिल"];
const FIRST_EN = ["Aditya", "Amruta", "Aniket", "Aparna", "Bhushan", "Chaitanya", "Deepali", "Gaurav", "Harshada", "Ketaki", "Mangesh", "Neha", "Nikhil"];
const SUR = [["गोखले", "Gokhale"], ["साठे", "Sathe"], ["भावे", "Bhave"], ["पवार", "Pawar"], ["शिंदे", "Shinde"], ["जाधव", "Jadhav"]];

export const F5: Source = {
  ...F1,
  designKey: "utsav",
  designOptions: { palette: "bandhani", voice: "classical", numerals: "native", invocation: true },
  families: SUR.map(([mr, en], g) => ({
    id: id(500 + g * 20), label: { mr: `${mr} परिवार`, en: `The ${en} family` },
    members: FIRST.map((f, i) => ({ id: id(501 + g * 20 + i), name: { mr: `${f} ${mr}`, en: `${FIRST_EN[i]} ${en}` }, honorific: null, kinLabel: null, isMemorial: i === 0 && g % 2 === 0, withFamily: i % 4 === 0 })).concat(
      g < 2 ? [{ id: id(514 + g * 20), name: { mr: `सुरेश ${mr}`, en: `Suresh ${en}` }, honorific: null, kinLabel: null, isMemorial: false, withFamily: false }] : []),
  })),
  events: [
    ...F1.events,
    { id: id(540), name: { mr: "संगीत", en: "Sangeet" }, packKey: "mr.sangeet", date: "2027-02-10", startTime: "19:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(22), note: null },
    { id: id(541), name: { mr: "सत्यनारायण पूजा", en: "Satyanarayan Puja" }, packKey: "mr.satyanarayan", date: "2027-02-14", startTime: "09:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(20), note: null },
    { id: id(542), name: { mr: "स्नेहभोजन", en: "Family lunch" }, packKey: null, date: "2027-02-14", startTime: "13:00", endTime: null, timePhrase: null, traditionalDate: null, venueId: id(20), note: null },
  ],
};

export const FIXTURES = { F1, F2, F3, F4, F5 };
