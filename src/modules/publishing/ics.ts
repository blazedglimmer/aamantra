// Calendar file for one event (RFC 5545). Times are local to Asia/Kolkata (floating times are
// avoided: TZID is given and the VTIMEZONE is included). Address only for EXACT venues (D15).
import type { IDoc } from "../rendering/idoc.ts";
import type { Locale } from "../content/locales.ts";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => {
  const out: string[] = []; let cur = ""; let bytes = 0;
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > 73) { out.push(cur); cur = " " + ch; bytes = 1 + b; } else { cur += ch; bytes += b; } }
  out.push(cur); return out.join("\r\n");
};

export function eventIcs(idoc: IDoc, eventId: string, locale: Locale, url: string | null, uidDomain: string) {
  const e = idoc.events.find((x) => x.id === eventId);
  if (!e?.date) return null;
  const d = e.date.replace(/-/g, "");
  // An end at or before the start is past midnight: it belongs to the next day.
  const dEnd = e.start && e.end && e.end <= e.start ? new Date(Date.parse(`${e.date}T00:00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, "") : d;
  const time = (t: string) => `${t.replace(":", "")}00`;
  const t = (v: Partial<Record<Locale, string>>) => v[locale] ?? "";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aamantra//Invitation//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD", "END:VTIMEZONE",
    "BEGIN:VEVENT", `UID:${e.id}@${uidDomain}`, "DTSTAMP:20270101T000000Z",
    ...(e.start ? [`DTSTART;TZID=Asia/Kolkata:${d}T${time(e.start)}`, ...(e.end ? [`DTEND;TZID=Asia/Kolkata:${dEnd}T${time(e.end)}`] : [])] : [`DTSTART;VALUE=DATE:${d}`]),
    `SUMMARY:${esc([t(e.name), idoc.principals.map((p) => t(p.name)).filter(Boolean).join(" & ")].filter(Boolean).join(" — "))}`,
    ...(e.venue ? [`LOCATION:${esc([t(e.venue.name), t(e.venue.lines)].filter(Boolean).join(", "))}`] : []),
    ...(url ? [`URL:${url}`, `DESCRIPTION:${esc(url)}`] : []),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
