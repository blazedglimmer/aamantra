// Indic date, time and numeral formatting (F; D45). Outputs are pinned so that a change in ICU
// data or in our phrasing is caught. Wording is PENDING NATIVE REVIEW (not approved copy).
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatTime, formatTimeRange, localDigits, dateParts, DATE_TBA } from "../../src/modules/content/format.ts";
import { tr, cleanText } from "../../src/modules/content/locales.ts";

test("full dates in four locales, native digits by default", () => {
  assert.equal(formatDate("2027-02-13", "en"), "Saturday, 13 February 2027");
  assert.equal(formatDate("2027-02-13", "mr"), "शनिवार, १३ फेब्रुवारी, २०२७");
  assert.match(formatDate("2027-02-13", "hi"), /^शनिवार, १३ फ़रवरी २०२७$/);
  assert.match(formatDate("2027-02-13", "gu"), /^શનિવાર, ૧૩ ફેબ્રુઆરી, ૨૦૨૭$/);
});

test("latin numerals when the family chooses them", () => {
  assert.equal(formatDate("2027-02-13", "mr", "latin"), "शनिवार, 13 फेब्रुवारी, 2027");
  assert.equal(localDigits("10:30", "mr", "latin"), "10:30");
  assert.equal(localDigits("10:30", "mr"), "१०:३०");
  assert.equal(localDigits("10:30", "gu"), "૧૦:૩૦");
  assert.equal(localDigits("10:30", "en"), "10:30");
});

test("dates are calendar dates: no timezone shift at the day boundary", () => {
  for (const d of ["2027-01-01", "2027-12-31", "2028-02-29"]) assert.equal(dateParts(d, "en", "latin").day, String(Number(d.slice(8))));
});

test("times use Indian day-period words in Indic locales", () => {
  assert.equal(formatTime("18:30", "en"), "6:30 pm");
  assert.equal(formatTime("06:30", "mr"), "सकाळी ६:३० वाजता"); // period boundaries PENDING NATIVE REVIEW
  assert.equal(formatTimeRange("18:30", "21:00", "mr"), "सायंकाळी ६:३० ते रात्री ९ वाजेपर्यंत");
  assert.equal(formatTimeRange("18:30", "21:00", "hi"), "शाम ६:३० से रात ९ बजे तक");
  assert.equal(formatTimeRange("18:30", "21:00", "gu"), "સાંજે ૬:૩૦ થી રાત્રે ૯ વાગ્યા સુધી");
  assert.equal(formatTimeRange("18:30", "21:00", "en"), "6:30 pm to 9 pm");
  assert.equal(formatTimeRange(null, null, "en"), "");
});

test("no fallback mixing: a missing translation is empty, never another language (D45)", () => {
  assert.equal(tr({ en: "Pune" }, "mr"), "");
  assert.equal(tr({ mr: "पुणे" }, "mr"), "पुणे");
  assert.equal(tr(null, "en"), "");
  assert.ok(DATE_TBA.mr && DATE_TBA.gu && DATE_TBA.hi && DATE_TBA.en);
});

test("text cleaning: NFC, control characters removed, spaces collapsed", () => {
  assert.equal(cleanText("  a\u0000b \t c "), "ab c");
  // Decomposed nukta sequence normalises to the composed form.
  assert.equal(cleanText("क़"), "क़".normalize("NFC"));
  assert.equal(cleanText("x‍y"), "x‍y"); // ZWJ is meaningful in Indic text and kept
});
