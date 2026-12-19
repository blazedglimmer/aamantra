// Design candidate C, "Utsav Line": time and place are the hero (UX §2.C; the itinerary-led
// experience of D42). Candidate only, chosen or not at Gate 2 (PENDING PRODUCT OWNER DECISION #20).
// The celebration is drawn as one route line; each event is a stop.
import { localDigits } from "../../content/format.ts";
import type { IDoc } from "../idoc.ts";
import type { SafeHtml } from "../html.ts";
import { type ComposeCtx, article, names, parentLines, eventItem, families, paragraph, photo, gallery, qrBlock, mainEvent, has, txt, ui, movable } from "./common.ts";

function dateBlock(ctx: ComposeCtx, idoc: IDoc) {
  const { h, locale: l } = ctx;
  const main = mainEvent(idoc);
  const parts = main?.dateParts?.[l];
  if (!main || !parts) return main ? h("p", { className: "date-tba", lang: l }, txt(main.dateText, l)) : null;
  return h("div", { className: "date-block", "data-section": "date" },
    h("span", { className: "db-day", lang: l }, parts.day),
    h("span", { className: "db-month", lang: l }, parts.month),
    h("span", { className: "db-meta", lang: l }, `${parts.weekday} · ${parts.year}`));
}

export function composeUtsav(idoc: IDoc, ctx: ComposeCtx): SafeHtml {
  const { h, surface: s, locale: l } = ctx;
  const main = mainEvent(idoc);
  const label = txt(idoc.typeLabel, l) ? h("p", { className: "type-label", lang: l }, txt(idoc.typeLabel, l)) : null;
  const invocation = idoc.design.invocation && txt(idoc.invocation, l) ? h("p", { className: "invocation", lang: l }, txt(idoc.invocation, l)) : null;

  if (s === "og") {
    return article(ctx, idoc, "d-utsav", [h("div", { className: "og-wrap", "data-section": "hero" }, dateBlock(ctx, idoc), h("div", { className: "og-text" }, label, names(ctx, idoc),
      main?.venue ? h("p", { className: "hero-venue", lang: l }, txt(main.venue.name, l)) : null))]);
  }
  if (s === "story" || s === "portrait") {
    const stops = idoc.events.slice(0, s === "story" ? 4 : 3);
    return article(ctx, idoc, "d-utsav", [
      h("header", { className: "hero", "data-section": "hero" }, invocation, label, names(ctx, idoc), dateBlock(ctx, idoc)),
      h("section", { className: "route", "data-section": "events" }, h("ol", { className: "events line" }, stops.map((e, i) => eventItem(ctx, idoc, e, i, { links: false, dot: true })))),
    ]);
  }

  const web = s === "web";
  return article(ctx, idoc, "d-utsav", [
    h("header", { className: "hero", "data-section": "hero" },
      invocation, label, dateBlock(ctx, idoc), names(ctx, idoc),
      web ? h("p", { className: "countdown", lang: l, hidden: true, "data-countdown": main?.date ?? undefined, "data-digits": localDigits("0123456789", l, idoc.numerals), "data-l-days": ui("daysLeft", l), "data-l-today": ui("today", l) }) : null,
      web ? h("p", { className: "companion", lang: l, hidden: true, "data-l-now": ui("now", l), "data-l-next": ui("next", l) }) : null),
    has(idoc, "hero") ? parentLines(ctx, idoc) : null,
    has(idoc, "intro") ? paragraph(ctx, "intro", "intro", txt(idoc.intro, l)) : null,
    has(idoc, "events") && idoc.events.length ? h("section", { className: "route", "data-section": "events", id: `when-${l}` },
      h("h2", { className: "sec-title", lang: l }, s === "web" ? ui("when", l) : ui("program", l)),
      h("ol", { className: "events line" }, idoc.events.map((e, i) => eventItem(ctx, idoc, e, i, { links: web, dot: true })))) : null,
    has(idoc, "gallery") && s !== "a5" ? photo(ctx, idoc.photos.cover, "cover") : null,
    ...movable(idoc, ["family", "gallery", "letter", "blessing"], {
      family: () => families(ctx, idoc),
      gallery: () => (web ? gallery(ctx, idoc) : null),
      letter: () => paragraph(ctx, "letter", "letter", txt(idoc.letter, l)),
      blessing: () => paragraph(ctx, "blessing", "blessing", txt(idoc.blessing, l)),
    }),
    has(idoc, "rsvp") && (txt(idoc.rsvpNote, l) || txt(idoc.contact, l)) ? h("footer", { className: "rsvp", "data-section": "rsvp" },
      txt(idoc.rsvpNote, l) ? h("p", { lang: l }, txt(idoc.rsvpNote, l)) : null,
      txt(idoc.contact, l) ? h("p", { className: "contact", lang: l }, txt(idoc.contact, l)) : null) : null,
    (s === "a5" || s === "a4") && has(idoc, "qr") ? qrBlock(ctx, idoc) : null,
  ]);
}
