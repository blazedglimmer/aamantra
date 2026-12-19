// Design candidate D, "Mudra": a seal unique to every celebration (UX §2.D). Candidate only, for the
// Gate 2 study; not offered to creators unless DESIGN_STUDY_ENABLED (PENDING PRODUCT OWNER DECISION #20).
// The generated seal leads; names and the date sit under it; details follow in quiet bands.
// Not built yet (recorded in docs/DESIGN-COMPARISON.md): "shuffle" for variations, the seal at the QR
// centre and as favicon, the per-tradition pattern families beyond rangoli and geometric.
import { localDigits } from "../../content/format.ts";
import type { Locale } from "../../content/locales.ts";
import type { IDoc } from "../idoc.ts";
import type { SafeHtml } from "../html.ts";
import { sealSpec, sealSvg } from "../seal.ts";
import { type ComposeCtx, article, names, parentLines, eventItem, families, paragraph, photo, gallery, qrBlock, mainEvent, has, txt, ui, movable } from "./common.ts";

// What the seal encodes, in the guest's language. Translations PENDING NATIVE REVIEW.
const KEY_TITLE: Record<Locale, string> = { en: "What this seal means", mr: "या मुद्रेचा अर्थ", hi: "इस मुद्रा का अर्थ", gu: "આ મુદ્રાનો અર્થ" };
const keyText = (l: Locale, e: string, f: string) => ({
  en: `Its petals come from the ${e} events, its rings from the ${f} families, and the date sets its turn. No other celebration has this seal.`,
  mr: `पाकळ्या ${e} कार्यक्रमांतून, वर्तुळे ${f} कुटुंबांतून, आणि तारखेनुसार तिचे वळण ठरते. ही मुद्रा फक्त या समारंभाची आहे.`,
  hi: `पंखुड़ियाँ ${e} कार्यक्रमों से, वृत्त ${f} परिवारों से, और तिथि से इसका घुमाव तय होता है. यह मुद्रा केवल इसी समारोह की है.`,
  gu: `પાંખડીઓ ${e} કાર્યક્રમોમાંથી, વર્તુળો ${f} પરિવારોમાંથી, અને તારીખથી તેનો વળાંક નક્કી થાય છે. આ મુદ્રા ફક્ત આ પ્રસંગની છે.`,
})[l];

export function sealKey(ctx: ComposeCtx, idoc: IDoc): SafeHtml {
  const { h, locale: l } = ctx;
  const spec = sealSpec(idoc);
  const d = (n: number) => localDigits(String(n), l, idoc.numerals);
  return h("details", { className: "seal-key", "data-section": "seal-key" },
    h("summary", { lang: l }, KEY_TITLE[l]),
    h("p", { lang: l }, keyText(l, d(spec.events), d(Math.max(spec.families, 1)))));
}

export function composeMudra(idoc: IDoc, ctx: ComposeCtx): SafeHtml {
  const { h, surface: s, locale: l } = ctx;
  const main = mainEvent(idoc);
  const seal = sealSvg(h, sealSpec(idoc));
  const invocation = idoc.design.invocation && txt(idoc.invocation, l) ? h("p", { className: "invocation", lang: l }, txt(idoc.invocation, l)) : null;
  const label = txt(idoc.typeLabel, l) ? h("p", { className: "type-label", lang: l }, txt(idoc.typeLabel, l)) : null;
  const heroDate = main ? h("p", { className: "hero-date", lang: l }, txt(main.dateText, l)) : null;
  const heroVenue = main?.venue && txt(main.venue.name, l) ? h("p", { className: "hero-venue", lang: l }, txt(main.venue.name, l)) : null;

  if (s === "og") {
    return article(ctx, idoc, "d-mudra", [h("div", { className: "og-wrap", "data-section": "hero" },
      h("div", { className: "seal-wrap" }, seal),
      h("div", { className: "og-text" }, label, names(ctx, idoc), heroDate))]);
  }
  if (s === "story" || s === "portrait") {
    return article(ctx, idoc, "d-mudra", [h("header", { className: "hero", "data-section": "hero" },
      h("div", { className: "seal-wrap" }, seal), invocation, label, names(ctx, idoc), heroDate,
      main && txt(main.timeText, l) ? h("p", { className: "hero-time", lang: l }, txt(main.timeText, l)) : null, heroVenue)]);
  }

  const web = s === "web";
  return article(ctx, idoc, "d-mudra", [
    h("header", { className: "hero", "data-section": "hero" },
      h("div", { className: "seal-wrap" }, seal),
      invocation, label, names(ctx, idoc), heroDate, heroVenue,
      web ? h("p", { className: "countdown", lang: l, hidden: true, "data-countdown": main?.date ?? undefined, "data-digits": localDigits("0123456789", l, idoc.numerals), "data-l-days": ui("daysLeft", l), "data-l-today": ui("today", l) }) : null,
      web ? sealKey(ctx, idoc) : null),
    has(idoc, "hero") ? parentLines(ctx, idoc) : null,
    has(idoc, "gallery") && s !== "a5" ? photo(ctx, idoc.photos.cover, "cover") : null,
    has(idoc, "intro") ? paragraph(ctx, "band intro", "intro", txt(idoc.intro, l)) : null,
    has(idoc, "events") && idoc.events.length ? h("section", { className: "band when", "data-section": "events", id: `when-${l}` },
      h("h2", { className: "sec-title", lang: l }, ui("when", l)),
      h("ol", { className: "events" }, idoc.events.map((e, i) => eventItem(ctx, idoc, e, i, { links: web })))) : null,
    ...movable(idoc, ["family", "gallery", "letter", "blessing"], {
      family: () => families(ctx, idoc),
      gallery: () => (web ? gallery(ctx, idoc) : null),
      letter: () => paragraph(ctx, "band letter", "letter", txt(idoc.letter, l)),
      blessing: () => paragraph(ctx, "band blessing", "blessing", txt(idoc.blessing, l)),
    }),
    has(idoc, "rsvp") && (txt(idoc.rsvpNote, l) || txt(idoc.contact, l)) ? h("footer", { className: "band rsvp", "data-section": "rsvp" },
      txt(idoc.rsvpNote, l) ? h("p", { lang: l }, txt(idoc.rsvpNote, l)) : null,
      txt(idoc.contact, l) ? h("p", { className: "contact", lang: l }, txt(idoc.contact, l)) : null) : null,
    (s === "a5" || s === "a4") && has(idoc, "qr") ? qrBlock(ctx, idoc) : null,
  ]);
}
