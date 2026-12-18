// Two shells, one composition (SYSTEM-ARCHITECTURE §6.2).
//   Web shell: guest page and builder preview. External hashed CSS, at most one external module
//     script (guest page only), no inline code or style (M2). Our own <head> (Route Handlers get no
//     Metadata API): title, description, OG tags, canonical, robots noindex, lang/dir.
//   Print shell: PDF/PNG/OG renders. CSS inlined, fonts as data URIs, no scripts, images through the
//     intercepted internal origin (D47).
import { escapeHtml as esc, headTag } from "./html.ts";
import { composeHtml, INTERNAL_ASSET_ORIGIN } from "./compose.ts";
import type { IDoc } from "./idoc.ts";
import { LOCALE_INFO, type Locale } from "../content/locales.ts";
import { COMPOSITION_CSS, PAGE_CSS } from "./styles.ts";
import { facesFor, fontFaceCss } from "./fonts.ts";
import type { Surface } from "./designs/common.ts";

const t = (v: Partial<Record<Locale, string>>, l: Locale) => (v[l] ?? "").trim();

export function shareTitle(idoc: IDoc, l: Locale) {
  const names = idoc.principals.map((p) => t(p.name, l)).filter(Boolean);
  const label = t(idoc.typeLabel, l);
  return [names.join(names.length === 2 ? " & " : ", "), label].filter(Boolean).join(" · ") || "Invitation";
}

export function shareDescription(idoc: IDoc, l: Locale) {
  const e = idoc.events.find((x) => x.date) ?? idoc.events[0];
  if (!e) return t(idoc.title, l);
  return [t(e.dateText, l), e.venue ? t(e.venue.name, l) : ""].filter(Boolean).join(" · ");
}

const CHROME: Record<string, Record<Locale, string>> = {
  report: { en: "Report this invitation", mr: "या आमंत्रणाची तक्रार करा", hi: "इस निमंत्रण की शिकायत करें", gu: "આ આમંત્રણની ફરિયાદ કરો" },
  privacy: { en: "Privacy", mr: "गोपनीयता", hi: "गोपनीयता", gu: "ગોપનીયતા" },
  share: { en: "Share", mr: "शेअर करा", hi: "साझा करें", gu: "શેર કરો" },
  language: { en: "Language", mr: "भाषा", hi: "भाषा", gu: "ભાષા" },
};

export type WebShellOptions = {
  idoc: IDoc;
  active: Locale;
  mode: "guest" | "preview";
  cssHref: string;
  jsHref?: string;
  asset: (assetId: string, width: 480 | 960 | 1600) => string;
  publicMediaOrigin?: string;
  canonical?: string;
  ogImage?: string | null;
  langHref?: (l: Locale) => string;
  calendarHref?: (eventId: string) => string;
  reportHref?: string;
  privacyHref?: string;
  shareText?: Partial<Record<Locale, string>>;
  slug?: string;
};

export function webShell(o: WebShellOptions): string {
  const { idoc, active } = o;
  const body = composeHtml(idoc, { surface: "web", locales: idoc.locales, active, asset: o.asset, calendarHref: o.calendarHref, publicMediaOrigin: o.publicMediaOrigin });
  const title = shareTitle(idoc, active);
  const desc = shareDescription(idoc, active);
  const head = [
    '<meta charset="utf-8">',
    headTag.meta({ name: "viewport", content: "width=device-width,initial-scale=1,viewport-fit=cover" }),
    `<title>${esc(title)}</title>`,
    headTag.meta({ name: "description", content: desc }),
    headTag.meta({ name: "robots", content: "noindex, nofollow" }),
    headTag.meta({ name: "referrer", content: "strict-origin-when-cross-origin" }),
    headTag.meta({ name: "theme-color", content: "#fbf6ee" }),
    headTag.meta({ name: "color-scheme", content: "light" }),
  ];
  if (o.canonical) {
    head.push(headTag.link("canonical", o.canonical), headTag.meta({ property: "og:url", content: o.canonical }));
  }
  if (o.mode === "guest") {
    head.push(headTag.meta({ property: "og:type", content: "website" }), headTag.meta({ property: "og:title", content: title }), headTag.meta({ property: "og:description", content: desc }),
      headTag.meta({ property: "og:locale", content: LOCALE_INFO[active].bcp47.replace("-", "_") }));
    if (o.ogImage) head.push(headTag.meta({ property: "og:image", content: o.ogImage }), headTag.meta({ property: "og:image:width", content: "1200" }), headTag.meta({ property: "og:image:height", content: "630" }), headTag.meta({ property: "og:image:type", content: "image/jpeg" }), headTag.meta({ name: "twitter:card", content: "summary_large_image" }));
    else head.push(headTag.meta({ name: "twitter:card", content: "summary" }));
  }
  head.push(headTag.link("stylesheet", o.cssHref));
  if (o.mode === "guest" && o.jsHref) head.push(headTag.moduleScript(o.jsHref));

  const langNav = idoc.locales.length > 1 && o.langHref
    ? `<nav class="g-langs" aria-label="${esc(CHROME.language[active])}" lang="${esc(active)}">${idoc.locales.map((l) => `<a href="${esc(o.langHref!(l))}" data-lang="${esc(l)}" lang="${esc(l)}"${l === active ? ' aria-current="true"' : ""}>${esc(LOCALE_INFO[l].native)}</a>`).join("")}</nav>`
    : "";
  const share = o.mode === "guest" && o.shareText
    ? `<div class="g-share">${idoc.locales.map((l) => `<a class="g-share-btn" href="${esc(`https://wa.me/?text=${encodeURIComponent(o.shareText![l] ?? "")}`)}" data-share-lang="${esc(l)}" lang="${esc(l)}" rel="noopener noreferrer" target="_blank"${l === active ? "" : " hidden"}>${esc(CHROME.share[l])}</a>`).join("")}</div>`
    : "";
  const footer = o.mode === "guest"
    ? `<footer class="g-foot" lang="${esc(active)}">${o.reportHref ? `<a href="${esc(o.reportHref)}" rel="nofollow">${esc(CHROME.report[active])}</a>` : ""}${o.privacyHref ? `<a href="${esc(o.privacyHref)}" rel="nofollow">${esc(CHROME.privacy[active])}</a>` : ""}</footer>`
    : "";
  return `<!DOCTYPE html><html lang="${esc(active)}" dir="ltr"><head>${head.join("")}</head><body class="g-body pal-${esc(idoc.design.palette)}" data-mode="${o.mode}"${o.slug ? ` data-slug="${esc(o.slug)}"` : ""}>${langNav}<main>${body}</main>${share}${footer}</body></html>`;
}

export type PrintShellOptions = { idoc: IDoc; locale: Locale; surface: Exclude<Surface, "web">; fontSrc: (file: string) => string };

export function printShell(o: PrintShellOptions): string {
  const fonts = fontFaceCss(facesFor([o.locale, "en"]), o.fontSrc);
  const body = composeHtml(o.idoc, { surface: o.surface, locales: [o.locale], asset: (id) => `${INTERNAL_ASSET_ORIGIN}/${id}/1600` });
  const page = PAGE_CSS[o.surface] ?? "";
  return `<!DOCTYPE html><html lang="${esc(o.locale)}" dir="ltr"><head><meta charset="utf-8"><style>${fonts}\n${COMPOSITION_CSS}\n${page}\nhtml,body{margin:0;background:#fff}</style></head><body class="p-body">${body}</body></html>`;
}

// Neutral state pages (SYSTEM-ARCHITECTURE §6.2 States; UX §7): no names, no OG, noindex.
export type StateKind = "not-found" | "not-yet" | "removed" | "gone";
const STATE_TEXT: Record<StateKind, Record<"en" | "mr", { title: string; body: string }>> = {
  "not-found": { en: { title: "Invitation not found", body: "Please check the link you were sent." }, mr: { title: "आमंत्रण सापडले नाही", body: "कृपया आपल्याला मिळालेली लिंक तपासा." } },
  "not-yet": { en: { title: "This invitation isn't available yet", body: "Please check back a little later." }, mr: { title: "हे आमंत्रण अद्याप उपलब्ध नाही", body: "कृपया थोड्या वेळाने पुन्हा पाहा." } },
  removed: { en: { title: "This invitation has been removed", body: "It is no longer available." }, mr: { title: "हे आमंत्रण काढून टाकण्यात आले आहे", body: "ते आता उपलब्ध नाही." } },
  gone: { en: { title: "This invitation is no longer available", body: "The family has taken it offline." }, mr: { title: "हे आमंत्रण आता उपलब्ध नाही", body: "कुटुंबाने ते ऑफलाइन केले आहे." } },
};

export function statePage(kind: StateKind, cssHref: string, primary: Locale = "en"): string {
  const langs: ("en" | "mr")[] = primary === "mr" ? ["mr", "en"] : ["en", "mr"];
  const blocks = langs.map((l) => `<section lang="${l}"><h1>${esc(STATE_TEXT[kind][l].title)}</h1><p>${esc(STATE_TEXT[kind][l].body)}</p></section>`).join("");
  return `<!DOCTYPE html><html lang="${langs[0]}" dir="ltr"><head><meta charset="utf-8">${headTag.meta({ name: "viewport", content: "width=device-width,initial-scale=1" })}<title>${esc(STATE_TEXT[kind].en.title)}</title>${headTag.meta({ name: "robots", content: "noindex, nofollow" })}${headTag.link("stylesheet", cssHref)}</head><body class="g-state">${blocks}</body></html>`;
}
