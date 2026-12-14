// Builds corpus/corpus.json (INVITATION-RENDERING-ENGINE §3).
// All content is synthetic test data. Names are common, made-up combinations,
// not data about real people. Linguistic correctness is NOT asserted here:
// the native reviewers (group N) are the authority.
import fs from 'node:fs';
import path from 'node:path';

const C = []; // { id, lang, cat, text }
const add = (lang, cat, ...texts) => texts.forEach((text) => C.push({ id: `${lang}-${String(C.filter((c) => c.lang === lang).length + 1).padStart(3, '0')}`, lang, cat, text: text.normalize('NFC') }));
const ZWJ = '‍', ZWNJ = '‌';

// ---------- Marathi (largest share; real-world invitation phrasing) ----------
add('mr', 'conjunct', 'लक्ष्मी', 'पवित्र', 'ज्ञानेश्वर', 'श्रीमती', 'शुद्ध', 'द्वारका', 'विद्या', 'ब्रह्म', 'चिह्न', 'भक्त', 'स्त्री', 'महाराष्ट्र', 'क्षत्रिय', 'संयुक्त');
add('mr', 'reph-half', 'कार्यक्रम', 'धर्म', 'सूर्य', 'आशीर्वाद', 'पूर्ण', 'अल्पोपहार', 'त्यांच्या', 'स्वागत', 'मुहूर्त', 'वर्धापन');
add('mr', 'pre-base', 'किल्ला', 'कृपया', 'प्रिय', 'कृष्ण', 'निमंत्रण', 'दिनांक', 'तिथी');
add('mr', 'marks', 'अंगण', 'दुःख', 'अतः', 'शिवोऽहम्', 'सोहळा', 'संपन्न');
add('mr', 'marathi-specific', 'मंगळवार', 'सकाळी', 'कुळाचार', 'हळद', 'कर्‍हाड', 'दर्‍या', 'शुभ', 'लग्न', 'शनिवार');
add('mr', 'punct-abbr', '॥ श्री गणेशाय नमः ॥', 'ॐ', 'चि. सौ. कां.', 'चि.', 'श्री.', 'सौ.', 'कै.', 'डॉ.', 'आहेर: ₹ ५,०००/- नको।');
add('mr', 'digits', '०१२३४५६७८९', 'शनिवार, दि. १४ फेब्रुवारी २०२७', 'सकाळी ११:३० वाजता', 'संध्याकाळी ७:०० वाजता', 'मुहूर्त: दुपारी १२ वा. ३५ मि.');
add('mr', 'phrase', 'शुभविवाह', 'सस्नेह निमंत्रण', 'आपली उपस्थिती प्रार्थनीय', 'आपण सहकुटुंब सहपरिवार उपस्थित राहावे ही नम्र विनंती.', 'साखरपुडा', 'मेहंदी', 'स्नेहभोजन', 'विवाहस्थळ: श्री मंगल कार्यालय, कर्वे रस्ता, पुणे ४११००४', 'आमच्या कन्येच्या शुभविवाहप्रसंगी आपण अगत्य यावे.', 'स्वागतोत्सुक: देशपांडे व कुलकर्णी परिवार');
add('mr', 'zwj-zwnj', `क्${ZWJ}ष`, `क्${ZWNJ}ष`, `र्${ZWJ}य`);

// ---------- Hindi ----------
add('hi', 'conjunct', 'लक्ष्मी', 'त्रिवेणी', 'ज्ञान', 'श्रीमान', 'शुद्ध', 'द्वार', 'विद्यालय', 'ब्रह्मा', 'चिह्न', 'राष्ट्र');
add('hi', 'reph-half', 'कार्यक्रम', 'धर्म', 'आशीर्वाद', 'पूर्ण');
add('hi', 'pre-base', 'किरण', 'कृपा', 'प्रियजन');
add('hi', 'nukta-marks', 'ज़रूर', 'फ़रवरी', 'क़रीब', 'ज़िंदगी', 'मेहँदी', 'हँसी', 'दुःख', 'संगीत');
add('hi', 'punct-abbr', '॥ श्री गणेशाय नमः ॥', 'आयु.', 'सौ.', 'स्व.', 'डॉ.');
add('hi', 'digits', 'दिनांक १४ फ़रवरी २०२७, शनिवार', 'शाम ७:३० बजे', '०१२३४५६७८९');
add('hi', 'phrase', 'शुभ विवाह', 'सादर आमंत्रण', 'आपकी उपस्थिति प्रार्थनीय है', 'प्रीतिभोज', 'दर्शनाभिलाषी: शर्मा एवं वर्मा परिवार', 'हल्दी एवं संगीत संध्या');

// ---------- Gujarati ----------
add('gu', 'conjunct', 'લક્ષ્મી', 'જ્ઞાન', 'શ્રીમતી', 'શુદ્ધ', 'ચંદ્ર', 'પત્રિકા', 'શાસ્ત્ર', 'દ્વાર');
add('gu', 'reph-half', 'તર્ક', 'ધર્મ', 'કાર્યક્રમ', 'આશીર્વાદ');
add('gu', 'pre-base', 'કિરણ', 'કૃપા', 'પ્રિય');
add('gu', 'marks', 'મંગળવાર', 'મહેંદી', 'દુઃખ', 'સંગીત');
add('gu', 'punct-abbr', '॥ શ્રી ગણેશાય નમઃ ॥', 'ચિ.', 'શ્રી.', 'સૌ.', 'સ્વ.');
add('gu', 'digits', '૦૧૨૩૪૫૬૭૮૯', 'તારીખ ૧૪ ફેબ્રુઆરી ૨૦૨૭, રવિવાર', 'સાંજે ૭:૩૦ વાગ્યે');
add('gu', 'phrase', 'શુભ લગ્ન', 'સ્નેહભર્યું આમંત્રણ', 'આપની ઉપસ્થિતિ પ્રાર્થનીય છે', 'ભોજન સમારંભ', 'લગ્નોત્સવ', 'નિમંત્રક: પટેલ તથા શાહ પરિવાર');
add('gu', 'zwj-zwnj', `ક્${ZWJ}ષ`, `ક્${ZWNJ}ષ`);

// ---------- English ----------
add('en', 'phrase', 'Together with their families', 'request the pleasure of your company', 'at the celebration of their marriage', 'R.S.V.P. by 1 February 2027');
add('en', 'diacritics-quotes', 'Café Rendezvous · naïve façade · Zoë', '“Shubh Vivah” — the auspicious day', '‘Haldi’ at the family home', 'Mr. & Mrs. Deshpande');
add('en', 'digits-symbols', 'Saturday, 14 February 2027 · 7:30 pm', '₹ 1,500 · 0123456789', '10:00 am – 1:00 pm', 'office · affluent · baffle');

// ---------- Mixed-script lines (tagged by primary language) ----------
add('mr', 'mixed', 'Anushka & Advait — शुभविवाह', 'हळदी समारंभ (Haldi) – 11:00 am', 'Venue: श्री मंगल कार्यालय, Pune 411004');
add('hi', 'mixed', 'Riya weds Kabir — शुभ विवाह', 'संगीत संध्या (Sangeet) – 8 pm');
add('gu', 'mixed', 'Pooja weds Rahul — શુભ લગ્ન', 'Venue: પાર્ટી પ્લોટ, Ahmedabad');

// ---------- 50 made-up names and long family lines ----------
const mrFirst = ['अनुष्का', 'अद्वैत', 'सायली', 'ऋतुजा', 'श्रेयस', 'प्राजक्ता', 'अक्षय', 'मृण्मयी', 'तृप्ती', 'ज्ञानदा', 'क्षितिज', 'स्वरूप', 'ऐश्वर्या', 'हृषीकेश', 'वृंदा', 'शर्वरी', 'निरंजन', 'अमृता'];
const mrLast = ['देशपांडे', 'कुलकर्णी', 'जोशी', 'पाटील', 'गोखले', 'साठे', 'चव्हाण', 'शिर्के', 'भोसले', 'केळकर'];
const hiFirst = ['प्रियंका', 'अर्जुन', 'श्रुति', 'क्षमा', 'हर्ष', 'तृषा', 'ऋषभ', 'ज़ोया'];
const hiLast = ['शर्मा', 'वर्मा', 'त्रिपाठी', 'श्रीवास्तव'];
const guFirst = ['પૂજા', 'રાહુલ', 'ક્ષિતિ', 'હર્ષદ', 'ધ્રુવ', 'તૃપ્તિ', 'જ્ઞાનેશ', 'શ્રેયા'];
const guLast = ['પટેલ', 'શાહ', 'મહેતા', 'ત્રિવેદી'];
const enNames = ['Anushka Deshpande', 'Advait Kulkarni', 'Zoë D’Souza', 'Kabir Mehta', 'Riya Shah', 'Aarav Joshi', 'Ishita Patil', 'Rohan Trivedi', 'Meera Kulkarni', 'Dev Chavan'];
let n = 0;
for (let i = 0; i < 18; i++) { add('mr', 'name', `${mrFirst[i]} ${mrLast[i % mrLast.length]}`); n++; }
for (let i = 0; i < 8; i++) { add('hi', 'name', `${hiFirst[i]} ${hiLast[i % hiLast.length]}`); n++; }
for (let i = 0; i < 8; i++) { add('gu', 'name', `${guFirst[i]} ${guLast[i % guLast.length]}`); n++; }
for (const e of enNames) { add('en', 'name', e); n++; }
add('mr', 'family-line',
  'चि. सौ. कां. अनुष्का (श्री. प्रकाश व सौ. मीना देशपांडे यांची ज्येष्ठ कन्या), पुणे',
  'चि. अद्वैत (श्री. विजय व सौ. स्मिता कुलकर्णी यांचे सुपुत्र), नाशिक',
  'कै. श्री. रघुनाथ व कै. सौ. सुमती देशपांडे यांच्या आशीर्वादाने',
  'निमंत्रक: श्री. सुधीर, सौ. सुवर्णा, श्री. निखिल, सौ. ऋता, कु. श्रावणी व समस्त देशपांडे परिवार');
add('hi', 'family-line', 'आयु. अर्जुन (श्री राजेश एवं श्रीमती सुनीता शर्मा के सुपुत्र), लखनऊ');
add('gu', 'family-line', 'ચિ. પૂજા (શ્રી હસમુખભાઈ તથા શ્રીમતી ભાવનાબેન પટેલની સુપુત્રી), સુરત');
n += 6;

const counts = C.reduce((a, c) => ((a[c.lang] = (a[c.lang] || 0) + 1), a), {});
const out = { generated: 'synthetic test data — not real people', counts, total: C.length, nameCount: n, strings: C };
fs.writeFileSync(path.join(import.meta.dirname, 'corpus.json'), JSON.stringify(out, null, 2) + '\n');
console.log(counts, 'total', C.length, 'names+lines', n);
