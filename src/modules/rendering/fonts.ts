// Font registry (INVITATION-RENDERING-ENGINE §3, §9). All OFL; licences in public/fonts/licences.
// Static instances only (the PoC avoided variable fonts in PDFs). Fonts are self-hosted and never
// loaded from a third-party network. Every family stack ends in our own fonts: there is no generic
// family, so Chromium has no reason to pick an operating-system font (PO decision 14 Dec 2026).
// Selection follows the Gate 1 PoC: Tiro Devanagari Marathi (display) + Mukta (body) for Marathi,
// Noto Serif + Noto Sans for English. Hindi and Gujarati are engine-level (L1) only.
import type { Locale } from "../content/locales.ts";

export type Face = { family: string; file: string; weight: 400 | 700 };

export const FACES: Face[] = [
  { family: "Aam Tiro Mr", file: "TiroDevanagariMarathi-Regular.ttf", weight: 400 },
  { family: "Aam Tiro Hi", file: "TiroDevanagariHindi-Regular.ttf", weight: 400 },
  { family: "Aam Mukta", file: "Mukta-Regular.ttf", weight: 400 },
  { family: "Aam Mukta", file: "Mukta-Bold.ttf", weight: 700 },
  { family: "Aam Serif", file: "NotoSerif-Regular.ttf", weight: 400 },
  { family: "Aam Serif", file: "NotoSerif-Bold.ttf", weight: 700 },
  { family: "Aam Sans", file: "NotoSans-Regular.ttf", weight: 400 },
  { family: "Aam Sans", file: "NotoSans-Bold.ttf", weight: 700 },
  { family: "Aam Serif Gu", file: "NotoSerifGujarati-Regular.ttf", weight: 400 },
  { family: "Aam Sans Gu", file: "NotoSansGujarati-Regular.ttf", weight: 400 },
  { family: "Aam Sans Gu", file: "NotoSansGujarati-Bold.ttf", weight: 700 },
];

// Display and body stacks per locale and voice. The Latin faces close every stack.
export const STACKS: Record<Locale, Record<"classical" | "contemporary", { disp: string; body: string }>> = {
  en: { classical: { disp: '"Aam Serif"', body: '"Aam Sans"' }, contemporary: { disp: '"Aam Sans"', body: '"Aam Sans"' } },
  mr: { classical: { disp: '"Aam Tiro Mr", "Aam Serif"', body: '"Aam Mukta", "Aam Sans"' }, contemporary: { disp: '"Aam Mukta", "Aam Sans"', body: '"Aam Mukta", "Aam Sans"' } },
  hi: { classical: { disp: '"Aam Tiro Hi", "Aam Serif"', body: '"Aam Mukta", "Aam Sans"' }, contemporary: { disp: '"Aam Mukta", "Aam Sans"', body: '"Aam Mukta", "Aam Sans"' } },
  gu: { classical: { disp: '"Aam Serif Gu", "Aam Serif"', body: '"Aam Sans Gu", "Aam Sans"' }, contemporary: { disp: '"Aam Sans Gu", "Aam Sans"', body: '"Aam Sans Gu", "Aam Sans"' } },
};

// Faces a document needs for the given locales (all voices), so print shells embed only those.
export function facesFor(locales: Locale[]): Face[] {
  const fams = new Set<string>();
  for (const l of locales) for (const v of ["classical", "contemporary"] as const) {
    for (const stack of [STACKS[l][v].disp, STACKS[l][v].body]) for (const f of stack.split(",")) fams.add(f.trim().replaceAll('"', ""));
  }
  return FACES.filter((f) => fams.has(f.family));
}

// display: "block" for print and image renders (the renderer waits for fonts anyway); "swap" for the
// guest web page, so slow mobile connections show readable fallback text instead of a blank page.
export function fontFaceCss(faces: Face[], src: (file: string) => string, display: "block" | "swap" = "block") {
  return faces.map((f) => `@font-face{font-family:"${f.family}";src:url("${src(f.file)}") format("truetype");font-weight:${f.weight};font-style:normal;font-display:${display}}`).join("\n");
}

export const FONT_URL_BASE = "/fonts/";

// ---- Web (guest page, builder preview, app UI) ----------------------------------------------------
// Per-script WOFF2 subsets built by `npm run fonts:build` (scripts/fonts-build.ts), all layout
// features kept. Each @font-face carries a unicode-range, so a browser downloads a file only when the
// page has characters in that range: an English-only page never fetches Devanagari, and a
// Marathi-only page never fetches the Latin files for spaces and punctuation (each script subset
// also covers the shared characters and is declared last so it wins for them). Print and image
// renders keep the original TTFs (fontFaceCss above), so PDF embedding is unchanged.
import WEB_FONTS from "./web-fonts.json" with { type: "json" };

export type WebFont = { family: string; weight: 400 | 700; subset: string; file: string; source: string; unicodeRange: string; bytes: number; sha256: string };
export const WEB_FONT_FILES = WEB_FONTS as WebFont[];
export const WEB_FONT_URL_BASE = "/fonts/web/";

export function webFontFaceCss(display: "swap" | "block" = "swap", families?: Set<string>) {
  return WEB_FONT_FILES.filter((f) => !families || families.has(f.family))
    .map((f) => `@font-face{font-family:"${f.family}";src:url("${WEB_FONT_URL_BASE}${f.file}?v=${f.sha256.slice(0, 10)}") format("woff2");font-weight:${f.weight};font-style:normal;font-display:${display};unicode-range:${f.unicodeRange}}`)
    .join("\n");
}
