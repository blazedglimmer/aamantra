// D34 reference images ("goldens"): renders the typography sheets and one snapshot per design surface,
// and compares two images. Deterministic input only: synthetic fixtures, our own font files, no clock, no
// network, no scripts. A golden records what the product draws today. It does NOT say that the drawing is
// right: only a native reader and the designer can (docs/review/HUMAN-REVIEW-PACK.md).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer-core";
import sharp from "sharp";
import "../../scripts/load-env.ts";
import { F1 } from "../../src/fixtures/celebrations.ts";
import { assembleIdoc } from "../../src/modules/rendering/idoc.ts";
import { printShell, webShell } from "../../src/modules/rendering/shells.ts";
import { guestAssets } from "../../src/modules/rendering/guest-assets.ts";
import { facesFor, fontFaceCss } from "../../src/modules/rendering/fonts.ts";
import { DESIGN_KEYS } from "../../src/modules/rendering/designs/registry.ts";
import { findLocalChrome, fontDataUri, PRESETS, RENDER_ARGS, type Preset } from "../../src/modules/rendering/renderer.ts";
import type { Locale } from "../../src/modules/content/locales.ts";

export const DIR = path.join(process.cwd(), "test", "visual", "goldens");
export const MANIFEST = path.join(DIR, "manifest.json");
export { CHROME_VERSION, PLATFORM } from "./pinned.ts";

const SHARE = "https://share.example/i/anushree-siddharth-k7m2pq", ORIGIN = "http://goldens.invalid";

// ---- Typography sheets, one per language ---------------------------------------------------------
// Conjuncts, reph, rakar, vowel signs above and below, nukta, eyelash ra, Marathi ल and श forms, digits.
// English and Marathi are the beta languages. Hindi and Gujarati are engine-level only (D45).
const SAMPLES: Record<Locale, string[]> = {
  mr: ["अनुश्री व सिद्धार्थ", "श्री. ज्ञानेश्वर क्षीरसागर", "शुभविवाह · लग्नमुहूर्त", "वऱ्हाडी तऱ्हा दुसऱ्या", "कृपया पृथ्वी हृदय दृष्टी", "ॲड. ऑक्टोबर ऐश्वर्या", "विठ्ठल उद्धव पद्मिनी द्वितीय", "स्त्री राष्ट्र ट्रस्ट ड्रॉप", "र्कि र्की र्कें र्कों कुंकू", "०१२३४५६७८९ ॥ श्री गणेशाय नमः ॥"],
  en: ["Anushree & Siddharth", "Affinity, office, fjord, waffle", "“With joy, we invite you”", "AVATAR To Wa Yo LT Ty", "Saturday, 13 February 2027 · 11:35 am", "Kṛṣṇa Śrī Āśā Mahārāṣṭra", "0123456789 – — … ₹ № °"],
  hi: ["श्रीमती क्षमा त्रिवेदी", "गृहप्रवेश · विवाह संस्कार", "ज़िंदगी फ़रवरी पढ़ाई बड़ा", "लक्ष्मी कार्यक्रम अद्वितीय", "०१२३४५६७८९"],
  gu: ["શ્રીમતી ક્ષમા ત્રિવેદી", "ગૃહપ્રવેશ · લગ્નોત્સવ", "જ્ઞાનેશ્વર દ્વારકા કૃષ્ણ", "સ્ત્રી રાષ્ટ્ર પદ્મિની", "૦૧૨૩૪૫૬૭૮૯"],
};
const FACES: Record<Locale, [string, number][]> = {
  mr: [["Aam Tiro Mr", 400], ["Aam Mukta", 400], ["Aam Mukta", 700]], hi: [["Aam Tiro Hi", 400], ["Aam Mukta", 400], ["Aam Mukta", 700]],
  en: [["Aam Serif", 400], ["Aam Serif", 700], ["Aam Sans", 400], ["Aam Sans", 700]], gu: [["Aam Serif Gu", 400], ["Aam Sans Gu", 400], ["Aam Sans Gu", 700]],
};
export type SheetChange = { lang?: string; css?: string; text?: (s: string) => string };
function sheet(l: Locale, ch: SheetChange = {}) {
  const rows = FACES[l].flatMap(([family, weight]) => SAMPLES[l].map((s) => `<p style='font-family:"${family}";font-weight:${weight}'>${(ch.text ?? ((x) => x))(s).replace(/&/g, "&amp;")}</p>`)).join("");
  return `<!DOCTYPE html><html lang="${ch.lang ?? l}"><head><meta charset="utf-8"><style>${fontFaceCss(facesFor([l, "en"]), fontDataUri)}\nbody{margin:0;padding:16px;background:#fff;color:#000}p{margin:0;font-size:30px;line-height:1.7;white-space:nowrap}${ch.css ?? ""}</style></head><body>${rows}</body></html>`;
}

// ---- Design surfaces ------------------------------------------------------------------------------
export const SURFACES = ["web", "a5", "a4", "story", "portrait", "og"] as const;
const idocFor = (designKey: string) => assembleIdoc({ ...F1, designKey }, { shareUrl: SHARE });
const surface = (design: string, s: (typeof SURFACES)[number]) => s === "web"
  ? webShell({ idoc: idocFor(design), active: "mr", mode: "preview", cssHref: guestAssets().cssHref, asset: (id, w) => `/media/${id}/${w}`, langHref: (l) => `?lang=${l}` })
  : printShell({ idoc: idocFor(design), locale: "mr", surface: s, fontSrc: fontDataUri });

export type Shot = { name: string; html: () => string; width: number; height: number; print: boolean };
const print = (s: string) => s === "a5" || s === "a4";
export const SHOTS: Shot[] = [
  ...(Object.keys(SAMPLES) as Locale[]).map((l) => ({ name: `type-${l}`, html: () => sheet(l), width: 760, height: 600, print: false })),
  ...DESIGN_KEYS.flatMap((d) => SURFACES.map((s) => ({ name: `${d}-${s}`, html: () => surface(d, s), width: s === "web" ? 390 : PRESETS[s as Preset].width, height: s === "web" ? 844 : PRESETS[s as Preset].height, print: print(s) }))),
];
export const sheetShot = (l: Locale, change: SheetChange): Shot => ({ name: `type-${l} (changed)`, html: () => sheet(l, change), width: 760, height: 600, print: false });

let browser: Browser | undefined;
export async function openBrowser() {
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: RENDER_ARGS, protocolTimeout: 45_000 });
  return { version: (await browser.version()).replace(/^.*\//, ""), platform: process.platform as string };
}
export const closeBrowser = async () => { await browser?.close(); };

/** One full page as PNG. A4 and A5 use the print styles, but this is a picture of the page's layout: the PDF
 *  file itself, its fonts and its page size (P3) are the business of test/render/pdf.test.ts. */
export async function take(s: Shot): Promise<Buffer> {
  const page = await browser!.newPage(), wrong: string[] = [];
  try {
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: s.width, height: s.height, deviceScaleFactor: 1 });
    await page.emulateMediaType(s.print ? "print" : "screen");
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol === "data:") return void r.continue();
      if (u.origin === ORIGIN && u.pathname === "/") return void r.respond({ status: 200, contentType: "text/html; charset=utf-8", body: s.html() });
      if (u.origin === ORIGIN && u.pathname === "/favicon.ico") return void r.respond({ status: 204, body: "" }); // the browser asks by itself, now and then
      if (u.origin === ORIGIN && u.pathname === guestAssets().cssHref) return void r.respond({ status: 200, contentType: "text/css; charset=utf-8", body: guestAssets().css });
      if (u.origin === ORIGIN && /^\/fonts\/web\/[A-Za-z0-9.-]+\.woff2$/.test(u.pathname)) return void r.respond({ status: 200, contentType: "font/woff2", body: fs.readFileSync(path.join("public", u.pathname)) });
      wrong.push(u.origin === ORIGIN ? u.pathname : u.origin); void r.abort();
    });
    await page.goto(`${ORIGIN}/`, { waitUntil: "load" });
    await page.evaluate(async () => { await document.fonts.ready; });
    if (wrong.length) throw new Error(`${s.name} asked for ${wrong.join(", ")}`);
    return Buffer.from(await page.screenshot({ type: "png", fullPage: true }));
  } finally { await page.close(); }
}

// ---- Comparison -----------------------------------------------------------------------------------
const STEP = 64; // of 255: how far a channel may be off before a pixel counts as different
export type Diff = { size: string | null; pixels: number; image: Buffer | null };
const raw = async (png: Buffer) => { const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };

/** Pixels of either image with no counterpart in the other one, or right beside it. Smoothing differences
 *  at a glyph's edge have one; a changed, missing, moved or wrongly joined letter does not. */
export async function compare(golden: Buffer, actual: Buffer): Promise<Diff> {
  const a = await raw(golden), b = await raw(actual);
  if (a.w !== b.w || a.h !== b.h) return { size: `${a.w}×${a.h} became ${b.w}×${b.h}`, pixels: Infinity, image: null };
  const near = (p: Buffer, q: Buffer, x: number, y: number) => {
    const i = (y * a.w + x) * 3;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
      const j = (ny * a.w + nx) * 3;
      if (Math.abs(p[i] - q[j]) <= STEP && Math.abs(p[i + 1] - q[j + 1]) <= STEP && Math.abs(p[i + 2] - q[j + 2]) <= STEP) return true;
    }
    return false;
  };
  const out = Buffer.alloc(a.w * a.h * 3, 255);
  let pixels = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = (y * a.w + x) * 3, bad = !near(a.data, b.data, x, y) || !near(b.data, a.data, x, y);
    if (bad) { pixels++; out[i] = 220; out[i + 1] = 0; out[i + 2] = 0; } else for (let k = 0; k < 3; k++) out[i + k] = 255 - ((255 - b.data[i + k]) >> 2);
  }
  return { size: null, pixels, image: pixels ? await sharp(out, { raw: { width: a.w, height: a.h, channels: 3 } }).png().toBuffer() : null };
}

export const sha256 = (b: Buffer | string) => crypto.createHash("sha256").update(b).digest("hex");
export type Manifest = { chrome: string; platform: string; review: string; images: Record<string, string> };
export const readManifest = () => JSON.parse(fs.readFileSync(MANIFEST, "utf8")) as Manifest;
