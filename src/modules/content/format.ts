// Locale formatting for dates, times and numerals (PRODUCT-REQUIREMENTS §3; D45).
// Dates and times are stored once and formatted per locale at IDoc assembly, so a published
// version's text never changes when the server's ICU data changes.
// Indian time-of-day phrasing (सकाळी / दुपारी / सायंकाळी / रात्री ...) follows common usage and is
// PENDING SPECIALIST VALIDATION by the native reviewers (N1/N2) before the beta.
import { LOCALE_INFO, type Locale } from "./locales.ts";

export type Numerals = "native" | "latin";

const digitsFor = (l: Locale, n: Numerals) => (n === "native" ? LOCALE_INFO[l].nativeDigits : "latn");
const tag = (l: Locale, n: Numerals) => `${LOCALE_INFO[l].bcp47}-u-nu-${digitsFor(l, n)}`;

export function parseIsoDate(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error("invalid date");
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1) throw new Error("invalid date");
  return d;
}

export function formatDate(iso: string, l: Locale, n: Numerals = "native") {
  return new Intl.DateTimeFormat(tag(l, n), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(parseIsoDate(iso));
}

export function formatDateShort(iso: string, l: Locale, n: Numerals = "native") {
  return new Intl.DateTimeFormat(tag(l, n), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(parseIsoDate(iso));
}

export function dateParts(iso: string, l: Locale, n: Numerals = "native") {
  const d = parseIsoDate(iso);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(l, n), { ...o, timeZone: "UTC" }).format(d);
  return { day: f({ day: "numeric" }), month: f({ month: "long" }), year: f({ year: "numeric" }), weekday: f({ weekday: "long" }) };
}

export function localDigits(s: string, l: Locale, n: Numerals = "native") {
  if (n === "latin" || l === "en") return s;
  const zero = l === "gu" ? 0x0ae6 : 0x0966;
  return s.replace(/[0-9]/g, (d) => String.fromCodePoint(zero + Number(d)));
}

const PERIODS: Record<Exclude<Locale, "en">, [number, string][]> = {
  // [start hour, phrase] — evaluated in order; the last period wraps past midnight.
  mr: [[4, "पहाटे"], [6, "सकाळी"], [12, "दुपारी"], [16, "सायंकाळी"], [20, "रात्री"]],
  hi: [[4, "भोर"], [6, "सुबह"], [12, "दोपहर"], [16, "शाम"], [20, "रात"]],
  gu: [[4, "વહેલી સવારે"], [6, "સવારે"], [12, "બપોરે"], [16, "સાંજે"], [20, "રાત્રે"]],
};
const SUFFIX: Record<Exclude<Locale, "en">, string> = { mr: "वाजता", hi: "बजे", gu: "વાગ્યે" };

function periodFor(l: Exclude<Locale, "en">, hour: number) {
  const list = PERIODS[l];
  let p = list[list.length - 1][1];
  for (const [start, phrase] of list) if (hour >= start) p = phrase;
  if (hour < list[0][0]) p = list[list.length - 1][1];
  return p;
}

export function parseTime(hhmm: string) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error("invalid time");
  return { h: +m[1], m: +m[2] };
}

export function formatTime(hhmm: string, l: Locale, n: Numerals = "native") {
  const { h, m } = parseTime(hhmm);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, "0");
  if (l === "en") return `${h12}${m ? `:${mm}` : ""} ${h < 12 ? "am" : "pm"}`;
  const clock = localDigits(m ? `${h12}:${mm}` : `${h12}`, l, n);
  return `${periodFor(l, h)} ${clock} ${SUFFIX[l]}`;
}

const RANGE: Record<Exclude<Locale, "en">, { to: string; until: string }> = {
  mr: { to: "ते", until: "वाजेपर्यंत" },
  hi: { to: "से", until: "बजे तक" },
  gu: { to: "થી", until: "વાગ્યા સુધી" },
};

function clockPhrase(hhmm: string, l: Exclude<Locale, "en">, n: Numerals) {
  const { h, m } = parseTime(hhmm);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${periodFor(l, h)} ${localDigits(m ? `${h12}:${String(m).padStart(2, "0")}` : `${h12}`, l, n)}`;
}

export function formatTimeRange(start: string | null, end: string | null, l: Locale, n: Numerals = "native") {
  if (!start) return "";
  if (!end) return formatTime(start, l, n);
  if (l === "en") return `${formatTime(start, l, n)} to ${formatTime(end, l, n)}`;
  const r = RANGE[l];
  return `${clockPhrase(start, l, n)} ${r.to} ${clockPhrase(end, l, n)} ${r.until}`;
}

export const DATE_TBA: Record<Locale, string> = { en: "Date to be announced", mr: "दिनांक लवकरच कळवू", hi: "तिथि शीघ्र सूचित की जाएगी", gu: "તારીખ ટૂંક સમયમાં જણાવીશું" };
