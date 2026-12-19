// Guest countdown and "now / next" use the IST calendar whatever the device zone (CNT-6). The functions
// tested here are the exact source inserted into the guest island.
import { test } from "node:test";
import assert from "node:assert/strict";
import { IST, IST_SOURCE } from "../../src/modules/rendering/ist.ts";

const at = (iso: string) => Date.parse(iso);

test("IST wall clock converts to the right instant, independent of the process zone", () => {
  assert.equal(IST.istToEpoch("2027-02-13T11:35"), at("2027-02-13T06:05:00Z"));
  assert.equal(IST.istToEpoch("2027-02-13"), at("2027-02-12T18:30:00Z"));
  assert.ok(Number.isNaN(IST.istToEpoch("13/02/2027")));
  assert.doesNotMatch(IST_SOURCE, /getHours|getDate\(|getFullYear|toLocale|new Date\(/, "no device-zone reads");
});

test("countdown counts IST calendar days: a guest in New York late on the 12th sees 'today' once it is the 13th in India", () => {
  // 21:00 on 12 Feb in New York = 02:00 UTC 13 Feb = 07:30 IST 13 Feb.
  assert.equal(IST.daysUntil("2027-02-13", at("2027-02-13T02:00:00Z")), 0);
  // 23:00 IST on the 12th is still one day before.
  assert.equal(IST.daysUntil("2027-02-13", at("2027-02-12T17:30:00Z")), 1);
  assert.equal(IST.daysUntil("2027-02-13", at("2027-02-01T00:00:00Z")), 12);
  assert.ok(IST.daysUntil("2027-02-13", at("2027-02-14T00:00:00Z")) < 0);
});

test("now / next: the current event, else the soonest later event the same IST day", () => {
  const evs = [
    { id: "reception", start: "2027-02-13T19:30", end: "2027-02-13T22:30" },
    { id: "wedding", start: "2027-02-13T11:35", end: null },
    { id: "lunch", start: "2027-02-13T13:00", end: "2027-02-13T15:00" },
    { id: "late", start: "2027-02-13T22:00", end: "2027-02-13T01:00" },
  ];
  const ist = (hhmm: string) => IST.istToEpoch(`2027-02-13T${hhmm}`);
  assert.equal(IST.nowNext(evs, ist("09:00")).next?.id, "wedding", "soonest, not first listed");
  assert.equal(IST.nowNext(evs, ist("09:00")).cur, null);
  assert.equal(IST.nowNext(evs, ist("12:00")).cur?.id, "wedding", "default 3-hour length");
  assert.equal(IST.nowNext(evs, ist("16:00")).next?.id, "reception");
  assert.equal(IST.nowNext(evs, ist("23:30")).cur?.id, "late", "an end before the start runs past midnight");
  assert.equal(IST.nowNext(evs, IST.istToEpoch("2027-02-12T20:00")).next, null, "nothing 'next' from another day");
});
