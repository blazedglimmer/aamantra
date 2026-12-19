// Event times are Indian Standard Time wall-clock values (policy: docs/PRODUCT-TRACEABILITY.md §3,
// "Time zone"). The guest island must not read them in the device's zone: a relative in Dubai or
// New Jersey must see the same "now / next" and countdown as a guest in Pune.
// The functions are pure and zone-independent (UTC arithmetic only). They are kept as one plain-JS
// source string that is inserted verbatim into the guest island (guest-assets.ts) and evaluated here
// for the tests, so the tested code is exactly the shipped code (no bundler renaming in between).
//   istToEpoch("2027-02-13T11:35") -> epoch ms        istDay(ms) -> IST calendar day number
//   daysUntil("2027-02-13", now)   -> whole IST days  nowNext(events, now) -> { cur, next }
//   nowNext: the event happening now, else the soonest later the same IST day (default length 3 h;
//   an end earlier than the start means it ends after midnight).
export const IST_SOURCE = `
function istToEpoch(wall) {
  const m = /^(\\d{4})-(\\d{2})-(\\d{2})(?:T(\\d{2}):(\\d{2}))?$/.exec(wall || "");
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - 19800000;
}
function istDay(ms) { return Math.floor((ms + 19800000) / 86400000); }
function daysUntil(date, now) { return istDay(istToEpoch(date)) - istDay(now); }
function nowNext(events, now) {
  let cur = null, next = null;
  for (const e of events) {
    const s = istToEpoch(e.start);
    if (Number.isNaN(s)) continue;
    let end = e.end ? istToEpoch(e.end) : s + 10800000;
    if (!(end > s)) end += 86400000;
    if (s <= now && now < end) cur = e;
    else if (s > now && istDay(s) === istDay(now) && (!next || s < istToEpoch(next.start))) next = e;
  }
  return { cur, next };
}
`;

type Ev = { start: string; end?: string | null };
type Fns = {
  istToEpoch: (wall: string) => number;
  istDay: (ms: number) => number;
  daysUntil: (date: string, now: number) => number;
  nowNext: <E extends Ev>(events: E[], now: number) => { cur: E | null; next: E | null };
};
export const IST: Fns = new Function(`${IST_SOURCE}\nreturn { istToEpoch, istDay, daysUntil, nowNext };`)() as Fns;
