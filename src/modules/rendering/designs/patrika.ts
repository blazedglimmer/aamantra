// Design G, "Jeevant Patrika (refined)": the CONTROL of the Gate 2 study (UX §2.G). It shows whether
// novelty beats familiarity, especially with elders, so it deliberately follows the familiar printed
// patrika order: invocation, the inviting families' request, the couple with their parents, the
// ceremonies with muhurta and venue, the inviting family, blessings. Ornament is restrained: a double
// textile-style border and corner marks in CSS, no envelopes, no gold gradients, no imagery that
// favours one community. Candidate only; not offered to creators unless DESIGN_STUDY_ENABLED
// (PENDING PRODUCT OWNER DECISION #20). Motifs PENDING SPECIALIST VALIDATION (designer + cultural review).
import { localDigits } from "../../content/format.ts";
import type { IDoc } from "../idoc.ts";
import type { SafeHtml, Child } from "../html.ts";
import { type ComposeCtx, article, names, parentLines, eventItem, families, paragraph, photo, gallery, qrBlock, mainEvent, has, txt, ui, movable } from "./common.ts";

export function composePatrika(idoc: IDoc, ctx: ComposeCtx): SafeHtml {
  const { h, surface: s, locale: l } = ctx;
  const main = mainEvent(idoc);
  const invocation = idoc.design.invocation && txt(idoc.invocation, l) ? h("p", { className: "invocation", lang: l }, txt(idoc.invocation, l)) : null;
  const label = txt(idoc.typeLabel, l) ? h("p", { className: "type-label", lang: l }, txt(idoc.typeLabel, l)) : null;
  const rule = h("span", { className: "rule", "aria-hidden": "true" });
  const heroDate = main ? h("p", { className: "hero-date", lang: l }, txt(main.dateText, l)) : null;
  const frame = (...kids: Child[]) => h("div", { className: "frame" }, h("span", { className: "corner c1", "aria-hidden": "true" }), h("span", { className: "corner c2", "aria-hidden": "true" }), h("span", { className: "corner c3", "aria-hidden": "true" }), h("span", { className: "corner c4", "aria-hidden": "true" }), ...kids);

  if (s === "og") {
    return article(ctx, idoc, "d-patrika", [frame(h("div", { className: "og-wrap", "data-section": "hero" }, invocation, label, names(ctx, idoc), rule, heroDate))]);
  }
  if (s === "story" || s === "portrait") {
    return article(ctx, idoc, "d-patrika", [frame(h("header", { className: "hero", "data-section": "hero" }, invocation, label, names(ctx, idoc), rule, heroDate,
      main && txt(main.timeText, l) ? h("p", { className: "hero-time", lang: l }, txt(main.timeText, l)) : null,
      main?.venue && txt(main.venue.name, l) ? h("p", { className: "hero-venue", lang: l }, txt(main.venue.name, l)) : null))]);
  }

  const web = s === "web";
  return article(ctx, idoc, "d-patrika", [frame(
    h("header", { className: "hero", "data-section": "hero" },
      invocation, label,
      has(idoc, "intro") ? paragraph(ctx, "intro", "intro", txt(idoc.intro, l)) : null,
      names(ctx, idoc),
      has(idoc, "hero") ? parentLines(ctx, idoc) : null,
      rule, heroDate,
      web ? h("p", { className: "countdown", lang: l, hidden: true, "data-countdown": main?.date ?? undefined, "data-digits": localDigits("0123456789", l, idoc.numerals), "data-l-days": ui("daysLeft", l), "data-l-today": ui("today", l) }) : null),
    has(idoc, "events") && idoc.events.length ? h("section", { className: "muhurta", "data-section": "events", id: `when-${l}` },
      h("h2", { className: "sec-title", lang: l }, ui("program", l)),
      h("ol", { className: "events" }, idoc.events.map((e, i) => eventItem(ctx, idoc, e, i, { links: web })))) : null,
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
  )]);
}
