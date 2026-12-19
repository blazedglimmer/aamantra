// Design candidate A, "Akshar": the names are the art (UX §2.A; the typography-led experience of
// D42). Candidate only: the two MVP designs are chosen at Gate 2 (PENDING PRODUCT OWNER DECISION #20).
// The headline thread runs from the names to the date and through every panel.
import { localDigits } from "../../content/format.ts";
import type { IDoc } from "../idoc.ts";
import type { SafeHtml } from "../html.ts";
import { type ComposeCtx, article, names, parentLines, eventItem, families, paragraph, photo, gallery, qrBlock, mainEvent, has, txt, ui, movable } from "./common.ts";

export function composeAkshar(idoc: IDoc, ctx: ComposeCtx): SafeHtml {
  const { h, surface: s, locale: l } = ctx;
  const main = mainEvent(idoc);
  const invocation = idoc.design.invocation && txt(idoc.invocation, l) ? h("p", { className: "invocation", lang: l }, txt(idoc.invocation, l)) : null;
  const label = txt(idoc.typeLabel, l) ? h("p", { className: "type-label", lang: l }, txt(idoc.typeLabel, l)) : null;
  const heroDate = main ? h("p", { className: "hero-date", lang: l }, txt(main.dateText, l)) : null;

  if (s === "og") {
    return article(ctx, idoc, "d-akshar", [h("div", { className: "og-wrap", "data-section": "hero" }, label, names(ctx, idoc), h("span", { className: "thread", "aria-hidden": "true" }), heroDate)]);
  }
  if (s === "story" || s === "portrait") {
    return article(ctx, idoc, "d-akshar", [
      h("header", { className: "hero", "data-section": "hero" }, invocation, label, names(ctx, idoc), h("span", { className: "thread", "aria-hidden": "true" }), heroDate,
        main && txt(main.timeText, l) ? h("p", { className: "hero-time", lang: l }, txt(main.timeText, l)) : null,
        main?.venue ? h("p", { className: "hero-venue", lang: l }, [txt(main.venue.name, l), txt(main.venue.lines, l)].filter(Boolean).join(" · ")) : null),
      s === "story" ? photo(ctx, idoc.photos.cover, "cover") : null,
    ]);
  }

  const web = s === "web";
  const events = idoc.events.length ? h("section", { className: "panel when", "data-section": "events", id: `when-${l}` },
    h("h2", { className: "sec-title", lang: l }, ui("when", l)),
    h("ol", { className: "events" }, idoc.events.map((e, i) => eventItem(ctx, idoc, e, i, { links: web })))) : null;

  return article(ctx, idoc, "d-akshar", [
    h("header", { className: "hero", "data-section": "hero" },
      invocation, label,
      h("div", { className: "lockup" }, names(ctx, idoc)),
      h("span", { className: "thread", "aria-hidden": "true" }),
      heroDate,
      web ? h("p", { className: "countdown", lang: l, hidden: true, "data-countdown": main?.date ?? undefined, "data-digits": localDigits("0123456789", l, idoc.numerals), "data-l-days": ui("daysLeft", l), "data-l-today": ui("today", l) }) : null),
    has(idoc, "hero") ? parentLines(ctx, idoc) : null,
    has(idoc, "gallery") && s !== "a5" ? photo(ctx, idoc.photos.cover, "cover") : null,
    has(idoc, "intro") ? paragraph(ctx, "panel intro", "intro", txt(idoc.intro, l)) : null,
    has(idoc, "events") ? events : null,
    ...movable(idoc, ["family", "gallery", "letter", "blessing"], {
      family: () => families(ctx, idoc),
      gallery: () => (web ? gallery(ctx, idoc) : null),
      letter: () => paragraph(ctx, "panel letter", "letter", txt(idoc.letter, l)),
      blessing: () => paragraph(ctx, "panel blessing", "blessing", txt(idoc.blessing, l)),
    }),
    has(idoc, "rsvp") && (txt(idoc.rsvpNote, l) || txt(idoc.contact, l)) ? h("footer", { className: "panel rsvp", "data-section": "rsvp" },
      txt(idoc.rsvpNote, l) ? h("p", { lang: l }, txt(idoc.rsvpNote, l)) : null,
      txt(idoc.contact, l) ? h("p", { className: "contact", lang: l }, txt(idoc.contact, l)) : null) : null,
    (s === "a5" || s === "a4") && has(idoc, "qr") ? qrBlock(ctx, idoc) : null,
  ]);
}
