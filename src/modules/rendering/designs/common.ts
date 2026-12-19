// Shared composition pieces used by every design (UX §4.1: built once). Pure functions over the
// IDoc that return SafeHtml from the Aamantra HTML builder. Language rule (PO decision
// 14 Dec 2026): every element that holds text carries `lang`, on every surface.
import type { H, SafeHtml, Child } from "../html.ts";
import type { IDoc, SectionKey, MovableSection } from "../idoc.ts";
import type { Locale } from "../../content/locales.ts";
import { qrModel } from "../qr.ts";

export type Surface = "web" | "a5" | "a4" | "story" | "portrait" | "og";
export const SURFACES: Surface[] = ["web", "a5", "a4", "story", "portrait", "og"];

export type ComposeCtx = {
  h: H;
  surface: Surface;
  locale: Locale;
  hidden: boolean;
  asset: (assetId: string, width: 480 | 960 | 1600) => string;
  calendarHref?: (eventId: string) => string;
};

export const UI: Record<string, Record<Locale, string>> = {
  when: { en: "When", mr: "कार्यक्रम", hi: "कार्यक्रम", gu: "કાર્યક્રમ" },
  where: { en: "Where", mr: "स्थळ", hi: "स्थान", gu: "સ્થળ" },
  family: { en: "Family", mr: "कुटुंबीय", hi: "परिवार", gu: "પરિવાર" },
  words: { en: "With love", mr: "शुभेच्छा", hi: "शुभकामनाएँ", gu: "શુભેચ્છા" },
  directions: { en: "Directions", mr: "नकाशा", hi: "नक्शा", gu: "નકશો" },
  calendar: { en: "Add to calendar", mr: "कॅलेंडरमध्ये जोडा", hi: "कैलेंडर में जोड़ें", gu: "કેલેન્ડરમાં ઉમેરો" },
  scan: { en: "Scan to open the invitation", mr: "आमंत्रण पाहण्यासाठी स्कॅन करा", hi: "निमंत्रण देखने के लिए स्कैन करें", gu: "આમંત્રણ જોવા માટે સ્કેન કરો" },
  photos: { en: "Photos", mr: "छायाचित्रे", hi: "तस्वीरें", gu: "ફોટા" },
  contact: { en: "Contact", mr: "संपर्क", hi: "संपर्क", gu: "સંપર્ક" },
  program: { en: "Programme", mr: "कार्यक्रम पत्रिका", hi: "कार्यक्रम", gu: "કાર્યક્રમ" },
  online: { en: "Online", mr: "ऑनलाइन", hi: "ऑनलाइन", gu: "ઓનલાઇન" },
  daysLeft: { en: "days to go", mr: "दिवस बाकी", hi: "दिन शेष", gu: "દિવસ બાકી" },
  today: { en: "Today", mr: "आज", hi: "आज", gu: "આજે" },
  now: { en: "Now", mr: "आता", hi: "अभी", gu: "હવે" },
  next: { en: "Next", mr: "पुढे", hi: "आगे", gu: "આગળ" },
  amp: { en: "&", mr: "आणि", hi: "और", gu: "અને" },
};
export const ui = (k: string, l: Locale) => UI[k]?.[l] ?? UI[k]?.en ?? k;

export const has = (idoc: IDoc, s: SectionKey) => idoc.design.sections.includes(s);

// The movable sections (family, gallery, letter, blessing), visible ones only, in the creator's order
// if they chose one, otherwise in the design's own order (defaultOrder).
export function movable(idoc: IDoc, defaultOrder: MovableSection[], render: Record<MovableSection, () => Child>): Child[] {
  const order = idoc.design.order?.length ? idoc.design.order : defaultOrder;
  return order.filter((k) => has(idoc, k)).map((k) => render[k]());
}
export const txt = (v: Partial<Record<Locale, string>> | undefined, l: Locale) => (v?.[l] ?? "").trim();

// Length bucket for text-fit (shrink first, then wrap; flagged on the review step).
export function lenClass(s: string, m = 16, l = 26, xl = 38) {
  const n = [...s].length;
  return n > xl ? "len-xl" : n > l ? "len-l" : n > m ? "len-m" : "len-s";
}

export function article(ctx: ComposeCtx, idoc: IDoc, designClass: string, kids: Child[]): SafeHtml {
  const { h, locale, surface } = ctx;
  return h("article", {
    className: `inv ${designClass} pal-${idoc.design.palette} voice-${idoc.design.voice} s-${surface}`,
    lang: locale, dir: "ltr", id: `inv-${locale}`, "data-locale": locale, hidden: ctx.hidden || undefined,
  }, ...kids);
}

export function names(ctx: ComposeCtx, idoc: IDoc, cls = "names"): SafeHtml {
  const { h, locale: l } = ctx;
  const ps = idoc.principals.filter((p) => txt(p.name, l));
  const parts: Child[] = [];
  ps.forEach((p, i) => {
    if (i > 0) parts.push(h("span", { className: "amp", lang: l, "aria-hidden": i === ps.length - 1 ? undefined : "true" }, ps.length === 2 ? "&" : "·"));
    const n = txt(p.name, l);
    parts.push(h("span", { className: `pname ${lenClass(n)}`, lang: l },
      txt(p.honorific, l) ? h("span", { className: "hon", lang: l }, txt(p.honorific, l)) : null,
      h("span", { className: "nm", lang: l }, n)));
  });
  return h("h1", { className: cls, lang: l }, ...parts);
}

export function parentLines(ctx: ComposeCtx, idoc: IDoc): SafeHtml | null {
  const { h, locale: l } = ctx;
  const ps = idoc.principals.filter((p) => p.parentLine && (txt(p.parentLine.first, l) || txt(p.parentLine.second, l)));
  if (!ps.length) return null;
  return h("div", { className: "parents", "data-section": "parents" },
    ps.map((p) => h("p", { className: "parent", lang: l },
      h("span", { className: "pl-name", lang: l }, txt(p.name, l)),
      h("span", { className: "pl-1", lang: l }, txt(p.parentLine!.first, l)),
      h("span", { className: "pl-2", lang: l }, txt(p.parentLine!.second, l)))));
}

export function eventItem(ctx: ComposeCtx, idoc: IDoc, e: IDoc["events"][number], i: number, opts: { links: boolean; dot?: boolean }): SafeHtml {
  const { h, locale: l } = ctx;
  const venue = e.venue;
  return h("li", { className: `event ev-c${i % 4}`, "data-section": `event-${i}`, id: `ev-${e.id}-${l}`, "data-start": e.date && e.start ? `${e.date}T${e.start}` : undefined, "data-end": e.date && e.end ? `${e.date}T${e.end}` : undefined, "data-date": e.date ?? undefined },
    opts.dot ? h("span", { className: "dot", "aria-hidden": "true" }) : null,
    h("div", { className: "ev-body" },
      h("p", { className: "ev-name", lang: l }, txt(e.name, l)),
      h("p", { className: "ev-date", lang: l }, txt(e.dateText, l)),
      txt(e.timeText, l) ? h("p", { className: "ev-time", lang: l }, txt(e.timeText, l)) : null,
      txt(e.traditionalDate, l) ? h("p", { className: "ev-trad", lang: l }, txt(e.traditionalDate, l)) : null,
      venue && txt(venue.name, l) ? h("p", { className: "ev-venue", lang: l }, txt(venue.name, l)) : null,
      venue && txt(venue.lines, l) ? h("p", { className: "ev-addr", lang: l }, txt(venue.lines, l)) : null,
      txt(e.note, l) ? h("p", { className: "ev-note", lang: l }, txt(e.note, l)) : null,
      opts.links && (venue?.mapsUrl || (ctx.calendarHref && e.date)) ? h("p", { className: "ev-links", lang: l },
        venue?.mapsUrl ? h("a", { className: "btn-link", href: venue.mapsUrl, rel: "noopener noreferrer", target: "_blank", lang: l }, ui("directions", l)) : null,
        ctx.calendarHref && e.date ? h("a", { className: "btn-link", href: ctx.calendarHref(e.id), lang: l }, ui("calendar", l)) : null) : null));
}

export function families(ctx: ComposeCtx, idoc: IDoc, title = true): SafeHtml | null {
  const { h, locale: l } = ctx;
  const gs = idoc.families.map((g) => ({ g, ms: g.members.filter((m) => txt(m.text, l)) })).filter((x) => x.ms.length);
  if (!gs.length) return null;
  return h("section", { className: "family", "data-section": "family", id: `family-${l}` },
    title ? h("h2", { className: "sec-title", lang: l }, ui("family", l)) : null,
    gs.map(({ g, ms }) => h("div", { className: "fgroup" },
      txt(g.label, l) ? h("h3", { className: "fg-label", lang: l }, txt(g.label, l)) : null,
      h("ul", { className: "fg-list" }, ms.map((m) => h("li", { className: m.isMemorial ? "memorial" : undefined, lang: l },
        h("span", { className: "fm-name", lang: l }, txt(m.text, l)),
        txt(m.kin, l) ? h("span", { className: "fm-kin", lang: l }, txt(m.kin, l)) : null))))));
}

export function paragraph(ctx: ComposeCtx, cls: string, section: string, text: string): SafeHtml | null {
  const { h, locale: l } = ctx;
  if (!text) return null;
  return h("section", { className: cls, "data-section": section }, text.split(/\n{2,}/).map((p) => h("p", { lang: l }, p)));
}

export function photo(ctx: ComposeCtx, p: IDoc["photos"]["cover"], cls: string, sizes = "(min-width: 600px) 560px, 100vw"): SafeHtml | null {
  const { h, locale: l, surface } = ctx;
  if (!p) return null;
  const fx = Math.round(Math.min(1, Math.max(0, p.focal.x)) * 10), fy = Math.round(Math.min(1, Math.max(0, p.focal.y)) * 10);
  const web = surface === "web";
  return h("figure", { className: `${cls} fx-${fx} fy-${fy}`, "data-section": "photo" },
    h("img", {
      src: ctx.asset(p.assetId, web ? 960 : 1600),
      srcset: web ? `${ctx.asset(p.assetId, 480)} 480w, ${ctx.asset(p.assetId, 960)} 960w, ${ctx.asset(p.assetId, 1600)} 1600w` : undefined,
      sizes: web ? sizes : undefined,
      alt: txt(p.alt ?? undefined, l), lang: l, width: p.width, height: p.height, decoding: web ? "async" : "sync", loading: web ? "lazy" : undefined,
    }));
}

export function gallery(ctx: ComposeCtx, idoc: IDoc): SafeHtml | null {
  const { h, locale: l } = ctx;
  if (!idoc.photos.gallery.length) return null;
  return h("section", { className: "gallery", "data-section": "gallery", id: `photos-${l}` },
    h("h2", { className: "sec-title", lang: l }, ui("photos", l)),
    h("div", { className: "g-grid" }, idoc.photos.gallery.map((g) => photo(ctx, g, "g-item", "(min-width: 600px) 280px, 50vw"))));
}

export function qrBlock(ctx: ComposeCtx, idoc: IDoc): SafeHtml | null {
  const { h, locale: l } = ctx;
  if (!idoc.shareUrl) return null;
  const m = qrModel(idoc.shareUrl);
  const q = m.quietZone;
  return h("figure", { className: "qr", "data-section": "qr" },
    h("svg", { className: "qr-code", viewBox: `${-q} ${-q} ${m.totalModules} ${m.totalModules}`, width: `${m.totalMm}mm`, height: `${m.totalMm}mm`, role: "img", "aria-label": idoc.shareUrl, "data-qr-version": m.version, xmlns: "http://www.w3.org/2000/svg" },
      h("rect", { x: -q, y: -q, width: m.totalModules, height: m.totalModules, fill: "#ffffff" }),
      h("path", { d: m.path, fill: "#000000" })),
    h("figcaption", { className: "qr-cap", lang: l }, ui("scan", l)));
}

export function mainEvent(idoc: IDoc) {
  return idoc.events.find((e) => e.id === idoc.mainEventId) ?? idoc.events.find((e) => e.date) ?? idoc.events[0] ?? null;
}

export function sortedEvents(idoc: IDoc) {
  return [...idoc.events];
}
