// Rendering suite (H, I, J, F) through the production Chromium path (src/modules/rendering/renderer.ts).
// Needs a local Chromium (Playwright's Chrome for Testing cache or CHROMIUM_PATH). Run: npm run test:pdf
//
// P3 (PO, 14 Dec 2026): A4/A5 PDF page boxes must be within ±0.1 pt of ISO 216. This currently FAILS
// on the Chromium print path and is reported as a failure here. The tolerance is not relaxed and no
// PDF post-processing is applied (brief §H).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import "../../scripts/load-env.ts";
import { F1, F2 } from "../../src/fixtures/celebrations.ts";
import { assembleIdoc, type Source } from "../../src/modules/rendering/idoc.ts";
import { printShell } from "../../src/modules/rendering/shells.ts";
import { render, closeRenderer, fontDataUri, PRESETS } from "../../src/modules/rendering/renderer.ts";
import { qrModel } from "../../src/modules/rendering/qr.ts";
import sharp from "sharp";

after(closeRenderer);

const ISO = { a5: [419.528, 595.276], a4: [595.276, 841.89] } as const;
const SHARE = "https://share.example/i/anushree-siddharth-k7m2pq";
const mediaBox = (pdf: Buffer) => [...pdf.toString("latin1").matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => [Number(m[3]) - Number(m[1]), Number(m[4]) - Number(m[2])]);
const baseFonts = (pdf: Buffer) => [...new Set([...pdf.toString("latin1").matchAll(/\/BaseFont\s*\/([A-Z]{6}\+)?([A-Za-z0-9-]+)/g)].map((m) => m[2]))];

// Engine-level Hindi and Gujarati fixture (NOT customer-facing languages; D45, brief §F).
const HG: Source = {
  ...F2, contentLocales: ["hi", "gu"], primaryLocale: "hi", traditionPack: "custom@1", type: "CUSTOM", typeLabel: { hi: "गृहप्रवेश", gu: "ગૃહપ્રવેશ" },
  content: { intro: { hi: "आप सपरिवार सादर आमंत्रित हैं।", gu: "આપ સહપરિવાર સાદર આમંત્રિત છો." } },
  principals: [{ id: F2.principals[0].id, name: { hi: "श्रीमती क्षमा त्रिवेदी", gu: "શ્રીમતી ક્ષમા ત્રિવેદી" }, honorific: null, roleLabel: null, parentName: null, parentKin: null, photoId: null }],
  families: [], venues: [{ ...F2.venues[0], name: { hi: "त्रिवेदी निवास", gu: "ત્રિવેદી નિવાસ" }, address: null, city: { hi: "अहमदाबाद", gu: "અમદાવાદ" }, precision: "CITY" }],
  events: [{ ...F2.events[0], name: { hi: "गृहप्रवेश पूजा", gu: "ગૃહપ્રવેશ પૂજા" } }],
};

for (const [label, src, locale] of [["F1 Marathi", F1, "mr"], ["F2 English", F2, "en"], ["Hindi (engine-level)", HG, "hi"], ["Gujarati (engine-level)", HG, "gu"]] as const) {
  test(`${label}: A5 PDF renders with embedded fonts for the script`, async () => {
    const idoc = assembleIdoc(src, { shareUrl: SHARE });
    const pdf = await render(printShell({ idoc, locale, surface: "a5", fontSrc: fontDataUri }), "a5");
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    const fonts = baseFonts(pdf);
    const expect = { mr: /TiroDevaMarathi|Mukta/, hi: /TiroDevaHindi|Mukta/, gu: /NotoS(ans|erif)Gujarati/, en: /NotoS(erif|ans)/ }[locale];
    assert.ok(fonts.some((f) => expect.test(f)), `fonts ${fonts.join(", ")}`);
    assert.ok(!fonts.some((f) => /Arial|Times|Helvetica|Nirmala|Mangal|Shruti|Segoe/i.test(f)), `no system fallback fonts: ${fonts.join(", ")}`);
  });
}

for (const size of ["a5", "a4"] as const) {
  test(`P3: ${size.toUpperCase()} page box within ±0.1 pt of ISO 216 (KNOWN FAILURE until P3 is resolved)`, async () => {
    const idoc = assembleIdoc(F1, { shareUrl: SHARE });
    const pdf = await render(printShell({ idoc, locale: "mr", surface: size, fontSrc: fontDataUri }), size);
    const boxes = mediaBox(pdf);
    assert.ok(boxes.length > 0, "MediaBox present");
    for (const [w, h] of boxes) {
      assert.ok(Math.abs(w - ISO[size][0]) <= 0.1 && Math.abs(h - ISO[size][1]) <= 0.1, `page ${w} × ${h} pt; ISO ${size.toUpperCase()} is ${ISO[size][0]} × ${ISO[size][1]} pt (±0.1)`);
    }
  });
}

test("the print composition's QR decodes to the share URL at ECC Q, at no less than 20 mm", async () => {
  const zx = await import("zxing-wasm/reader");
  const wasm = fs.readFileSync(path.join(process.cwd(), "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"));
  zx.prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer }, fireImmediately: true });
  const idoc = assembleIdoc(F1, { shareUrl: SHARE });
  const html = printShell({ idoc, locale: "mr", surface: "a5", fontSrc: fontDataUri });
  assert.match(html, /class="qr/);
  const m = qrModel(SHARE);
  assert.ok((m.totalMm * m.size) / m.totalModules >= 20);
  // Screenshot the same print HTML at 3× (about 288 dpi) and decode the whole page.
  const puppeteer = (await import("puppeteer-core")).default;
  const exe = process.env.CHROMIUM_PATH || (() => { const root = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright"); const d = fs.readdirSync(root).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()[0]; return path.join(root, d, "chrome-win64", "chrome.exe"); })();
  const b = await puppeteer.launch({ executablePath: exe, headless: true, args: ["--force-color-profile=srgb", "--font-render-hinting=none"] });
  try {
    const page = await b.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: PRESETS.a5.width, height: PRESETS.a5.height, deviceScaleFactor: 3 });
    await page.emulateMediaType("print");
    await page.setContent(html, { waitUntil: "load" });
    const shot = Buffer.from(await page.screenshot({ fullPage: true, type: "png" }));
    const flat = await sharp(shot).flatten({ background: "#ffffff" }).png().toBuffer();
    const r = await zx.readBarcodes(new Uint8Array(flat), { formats: ["QRCode"], tryHarder: true });
    assert.deepEqual(r.map((x) => ({ text: x.text, ecLevel: x.ecLevel })), [{ text: SHARE, ecLevel: "Q" }]);
  } finally { await b.close(); }
});

test("draft exports carry no QR (D39)", async () => {
  const html = printShell({ idoc: assembleIdoc(F1, { shareUrl: null }), locale: "mr", surface: "a5", fontSrc: fontDataUri });
  assert.doesNotMatch(html, /class="qr/);
});

test("image exports are deterministic: the same input renders byte-identical PNGs", async () => {
  const html = printShell({ idoc: assembleIdoc(F1, { shareUrl: SHARE }), locale: "mr", surface: "story", fontSrc: fontDataUri });
  const a = await render(html, "story");
  const b = await render(html, "story");
  const meta = await sharp(a).metadata();
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1920);
  assert.ok(a.equals(b), "two renders differ");
});

test("OG cards: 1200 × 630 JPEG within the 250 KB share-preview limit, for every design and both languages", async (t) => {
  for (const designKey of ["akshar", "utsav", "mudra", "patrika"]) for (const locale of ["mr", "en"] as const) {
    const idoc = assembleIdoc({ ...F1, designKey }, { shareUrl: SHARE });
    const og = await render(printShell({ idoc, locale, surface: "og", fontSrc: fontDataUri }), "og");
    const meta = await sharp(og).metadata();
    t.diagnostic(`og ${designKey} ${locale}: ${og.length} B`);
    assert.equal(meta.format, "jpeg");
    assert.deepEqual([meta.width, meta.height], [1200, 630]);
    assert.ok(og.length <= 250 * 1024, `${designKey}/${locale}: ${og.length} B > 250 KB`);
  }
});

test("the renderer blocks every network request except internal assets and data: URIs (D47)", async () => {
  const idoc = assembleIdoc(F2, { shareUrl: null });
  const html = printShell({ idoc, locale: "en", surface: "a5", fontSrc: fontDataUri })
    .replace("</body>", '<img src="https://example.com/tracker.png" alt=""><img src="https://assets.invalid/00000000-0000-0000-0000-000000000000/1600" alt=""></body>');
  const log: { url: string; action: "fulfilled" | "missing" | "blocked" }[] = [];
  await render(html, "a5", { log, getAsset: async () => null });
  assert.ok(log.some((l) => l.url === "https://example.com" && l.action === "blocked"));
  assert.ok(log.some((l) => l.action === "missing"));
  assert.ok(!log.some((l) => l.action === "fulfilled" && l.url.includes("example.com")));
});

// Every candidate design (Gate 2 study) prints in Marathi and English with embedded fonts, and its text
// extracts (X1 as defined at Gate 1: pdftotext, NFC, whitespace-insensitive; Latin compared without case
// because the English type label is uppercased by CSS). Known and reported, not hidden: pdftotext also
// inserts word spaces after some Devanagari vowel signs (for example "कु लकर्णी"), so copy/paste may show
// extra spaces; X2 (copy/paste in the four viewers) still needs a person.
const PDFTOTEXT = process.env.PDFTOTEXT || [path.join(process.env.USERPROFILE ?? process.env.HOME ?? "", ".aamantra-poc-tools/dl-poppler/x/poppler-26.09.0/Library/bin/pdftotext.exe")].find((p) => fs.existsSync(p)) || "pdftotext";
const squash = (s: string) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();
for (const key of ["akshar", "utsav", "mudra", "patrika"]) for (const [src, locale] of [[F1, "mr"], [F2, "en"]] as const) {
  test(`design ${key} (${locale}): A5 prints with embedded fonts and every name, event, date and venue extracts`, async (t) => {
    const { execFileSync } = await import("node:child_process");
    const idoc = assembleIdoc({ ...src, designKey: key }, { shareUrl: SHARE });
    const pdf = await render(printShell({ idoc, locale, surface: "a5", fontSrc: fontDataUri }), "a5");
    assert.ok(!baseFonts(pdf).some((f) => /Arial|Times|Helvetica|Nirmala|Mangal|Shruti|Segoe/i.test(f)), "no system fallback fonts");
    const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    assert.ok(pages >= 1 && pages <= 3, `A5 pages ${pages}`);
    const file = path.join(process.env.TEMP ?? process.env.TMPDIR ?? ".", `x1-${key}-${locale}.pdf`);
    fs.writeFileSync(file, pdf);
    let text: string;
    try { text = execFileSync(PDFTOTEXT, ["-enc", "UTF-8", file, "-"]).toString("utf8"); } catch { t.skip("pdftotext not available (set PDFTOTEXT)"); return; } finally { fs.rmSync(file, { force: true }); }
    const sq = squash(text);
    const want = [idoc.intro, ...idoc.principals.map((p) => p.name), ...idoc.events.flatMap((e) => [e.name, e.dateText, e.timeText, e.venue?.name ?? {}]), ...idoc.families.flatMap((g) => g.members.map((m) => m.text))]
      .map((v) => (v as Record<string, string>)[locale]).filter(Boolean);
    const missing = want.filter((w) => !sq.includes(squash(w)));
    assert.deepEqual(missing, [], `extracted ${want.length - missing.length}/${want.length}`);
  });
}
