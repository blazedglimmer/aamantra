// Tradition packs: versioned repository data, never database rows (DATABASE-DESIGN §1).
// A celebration stores a pack key such as "mr-wedding@1". Packs supply labels, honorifics, kin
// terms, ceremony names and wording suggestions in English and Marathi. Free-text overrides are
// always possible: a pack never blocks the family's own wording (UX §6).
//
// REVIEW STATUS: every Marathi string below is PENDING SPECIALIST VALIDATION by two native Marathi
// reviewers (PRODUCT-REQUIREMENTS §3, L2). They are common conventions drafted by engineering, not
// reviewed wording. Hindi and Gujarati packs do not exist: those languages are engine-level only.
import type { CelebrationType } from "../../lib/db.ts";
import type { LocalizedText } from "./locales.ts";

export type PackOption = { key: string; label: LocalizedText };
export type Pack = {
  key: string;
  type: CelebrationType;
  name: LocalizedText;
  reviewStatus: "PENDING_NATIVE_REVIEW" | "REVIEWED";
  typeLabel: LocalizedText;
  principalRoles: PackOption[];
  honorifics: PackOption[];
  parentKin: PackOption[];
  kinTerms: PackOption[];
  familyGroups: PackOption[];
  ceremonies: PackOption[];
  invocations: PackOption[];
  title: LocalizedText;
  intro: PackOption[];
  blessing: PackOption[];
  rsvpNote: PackOption[];
  // How a parent line is ordered per locale: "kin-first" ("son of …") or "name-first" ("… यांचे सुपुत्र").
  parentLineOrder: Partial<Record<"en" | "mr" | "hi" | "gu", "kin-first" | "name-first">>;
};

const o = (key: string, en: string, mr: string): PackOption => ({ key, label: { en, mr } });

const HONORIFICS = [
  o("shri", "Mr", "श्री."), o("sau", "Mrs", "सौ."), o("ku", "Ms", "कु."), o("dr", "Dr", "डॉ."),
  o("chi", "Chi.", "चि."), o("chi-sau-kan", "Chi. Sau. Kan.", "चि.सौ.कां."), o("late", "Late", "कै."),
];
const KIN = [
  o("grandfather", "Grandfather", "आजोबा"), o("grandmother", "Grandmother", "आजी"),
  o("uncle-paternal", "Uncle (father's brother)", "काका"), o("aunt-paternal", "Aunt (father's brother's wife)", "काकू"),
  o("uncle-maternal", "Uncle (mother's brother)", "मामा"), o("aunt-maternal", "Aunt (mother's brother's wife)", "मामी"),
  o("aunt-father-sister", "Aunt (father's sister)", "आत्या"), o("aunt-mother-sister", "Aunt (mother's sister)", "मावशी"),
  o("brother", "Brother", "भाऊ"), o("sister", "Sister", "बहीण"), o("cousin", "Cousin", "चुलत भावंड"),
];
const PARENT_KIN = [
  o("son", "son of", "यांचे सुपुत्र"), o("elder-son", "elder son of", "यांचे ज्येष्ठ चिरंजीव"), o("younger-son", "younger son of", "यांचे कनिष्ठ चिरंजीव"),
  o("daughter", "daughter of", "यांची सुकन्या"), o("elder-daughter", "elder daughter of", "यांची ज्येष्ठ कन्या"), o("younger-daughter", "younger daughter of", "यांची कनिष्ठ कन्या"),
  o("child", "child of", "यांचे अपत्य"),
];
const GROUPS = [
  o("hosts", "Hosts", "आमंत्रक"), o("awaiting", "Eagerly awaiting your presence", "स्वागतोत्सुक"),
  o("well-wishers", "With best wishes", "शुभेच्छुक"), o("family-a", "Family", "परिवार"),
];

export const PACKS: Record<string, Pack> = {
  "mr-wedding@1": {
    key: "mr-wedding@1", type: "WEDDING", name: { en: "Maharashtrian wedding", mr: "महाराष्ट्रीय विवाह" }, reviewStatus: "PENDING_NATIVE_REVIEW",
    typeLabel: { en: "Wedding", mr: "शुभविवाह" },
    principalRoles: [o("bride", "Bride", "वधू"), o("groom", "Groom", "वर"), o("partner", "Partner", "जोडीदार")],
    honorifics: HONORIFICS, parentKin: PARENT_KIN, kinTerms: KIN,
    familyGroups: [o("bride-family", "Bride's family", "वधूपक्ष"), o("groom-family", "Groom's family", "वरपक्ष"), ...GROUPS],
    ceremonies: [
      o("mr.sakharpuda", "Engagement (Sakharpuda)", "साखरपुडा"), o("mr.haldi", "Haldi", "हळद"), o("mr.mehendi", "Mehendi", "मेहंदी"),
      o("mr.sangeet", "Sangeet", "संगीत"), o("mr.simant-pujan", "Simant Pujan", "सीमांतपूजन"), o("mr.lagna", "Wedding ceremony", "शुभविवाह"),
      o("mr.reception", "Reception", "स्वागत समारंभ"), o("mr.satyanarayan", "Satyanarayan Puja", "सत्यनारायण पूजा"),
    ],
    invocations: [o("ganesh", "Shri Ganeshaya Namah", "॥ श्री गणेशाय नमः ॥"), o("shubh", "Shubh Vivah", "॥ शुभ विवाह ॥")],
    title: { en: "You are invited to our wedding", mr: "सस्नेह निमंत्रण" },
    intro: [
      o("warm", "With great joy we invite you and your family to bless the couple with your presence.", "आमच्या घरी होणाऱ्या मंगलकार्यास आपण सहकुटुंब सहपरिवार उपस्थित राहून वधूवरांस शुभाशीर्वाद द्यावेत, ही आग्रहाची विनंती."),
      o("simple", "We would be delighted to celebrate with you.", "आपल्या उपस्थितीने आमचा आनंद द्विगुणित होईल."),
    ],
    blessing: [o("ashirwad", "Your presence and blessings are our greatest gift.", "आपली उपस्थिती व शुभाशीर्वाद हाच आमचा आहेर.")],
    rsvpNote: [o("contact", "For any help, please call the family.", "काही अडचण असल्यास कृपया कुटुंबीयांशी संपर्क साधावा.")],
    parentLineOrder: { en: "kin-first", mr: "name-first" },
  },
  "mr-engagement@1": {
    key: "mr-engagement@1", type: "ENGAGEMENT", name: { en: "Maharashtrian engagement", mr: "महाराष्ट्रीय साखरपुडा" }, reviewStatus: "PENDING_NATIVE_REVIEW",
    typeLabel: { en: "Engagement", mr: "साखरपुडा" },
    principalRoles: [o("bride", "Bride", "वधू"), o("groom", "Groom", "वर"), o("partner", "Partner", "जोडीदार")],
    honorifics: HONORIFICS, parentKin: PARENT_KIN, kinTerms: KIN,
    familyGroups: [o("bride-family", "Bride's family", "वधूपक्ष"), o("groom-family", "Groom's family", "वरपक्ष"), ...GROUPS],
    ceremonies: [o("mr.sakharpuda", "Engagement (Sakharpuda)", "साखरपुडा"), o("mr.ring", "Ring ceremony", "अंगठी समारंभ"), o("mr.dinner", "Dinner", "स्नेहभोजन")],
    invocations: [o("ganesh", "Shri Ganeshaya Namah", "॥ श्री गणेशाय नमः ॥")],
    title: { en: "Join us for our engagement", mr: "साखरपुडा निमंत्रण" },
    intro: [o("warm", "We joyfully invite you to celebrate the engagement with us.", "साखरपुड्याच्या शुभप्रसंगी आपण अवश्य उपस्थित राहावे, ही नम्र विनंती.")],
    blessing: [o("ashirwad", "Your blessings mean the world to us.", "आपले शुभाशीर्वाद हीच आमची प्रेरणा.")],
    rsvpNote: [o("contact", "For any help, please call the family.", "काही अडचण असल्यास कृपया कुटुंबीयांशी संपर्क साधावा.")],
    parentLineOrder: { en: "kin-first", mr: "name-first" },
  },
  "custom@1": {
    key: "custom@1", type: "CUSTOM", name: { en: "Custom or secular celebration", mr: "इतर समारंभ" }, reviewStatus: "PENDING_NATIVE_REVIEW",
    typeLabel: { en: "Celebration", mr: "समारंभ" },
    principalRoles: [o("host", "Host", "यजमान"), o("honouree", "In honour of", "सत्कारमूर्ती"), o("partner", "Partner", "जोडीदार"), o("birthday", "Birthday", "वाढदिवस")],
    honorifics: HONORIFICS, parentKin: PARENT_KIN, kinTerms: KIN, familyGroups: GROUPS,
    ceremonies: [o("custom.main", "Celebration", "समारंभ"), o("custom.dinner", "Dinner", "स्नेहभोजन"), o("custom.puja", "Puja", "पूजा"), o("custom.gathering", "Get-together", "स्नेहमेळावा")],
    invocations: [],
    title: { en: "You are invited", mr: "सस्नेह निमंत्रण" },
    intro: [o("warm", "We would love you to join us for this celebration.", "या आनंदाच्या प्रसंगी आपण अवश्य उपस्थित राहावे, ही विनंती.")],
    blessing: [o("thanks", "Your presence will make the day special.", "आपल्या उपस्थितीने हा दिवस खास होईल.")],
    rsvpNote: [o("contact", "For any help, please call the hosts.", "काही अडचण असल्यास कृपया यजमानांशी संपर्क साधावा.")],
    parentLineOrder: { en: "kin-first", mr: "name-first" },
  },
};

export const PACK_FOR_TYPE: Record<CelebrationType, string[]> = {
  WEDDING: ["mr-wedding@1", "custom@1"],
  ENGAGEMENT: ["mr-engagement@1", "custom@1"],
  CUSTOM: ["custom@1"],
};

export function getPack(key: string): Pack {
  const p = PACKS[key];
  if (!p) throw new Error(`unknown tradition pack ${key}`);
  return p;
}

export const findOption = (list: PackOption[], key: string | null | undefined) => list.find((x) => x.key === key) ?? null;
