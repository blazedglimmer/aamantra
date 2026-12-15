// Print-shop TEST files (group R / P3 physical validation). Run from poc/rendering: node scripts/print-shop-files.mjs
// Raw Chromium PDFs: no post-processing, no PDF library, page boxes exactly as Chromium writes them (P3 stays FAIL).
// Each file = the product print output, unchanged, plus ONE appended calibration page (100 mm scale bars and
// corner marks at the 6 mm safe-zone line). PO rule (14 Dec 2026): calibration marks exist ONLY in these test
// files. They are defined here, in this script, and nowhere in src/: no product or export path can include them.
// The script proves it: the content pages are pixel-identical to the product render, and the product print
// shell contains no calibration markup.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs'; import pixelmatch from 'pixelmatch';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { launchLocal, render } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
import { PDFTOPPM, PDFINFO } from '../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const OUT = path.join(ROOT, 'out/print-shop'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sh = (cmd, args) => execFileSync(cmd, args, { maxBuffer: 1 << 28 }).toString();
ensureAssets();
const NOMINAL = { a5: [148, 210], a4: [210, 297] };

// Calibration page (test files only). Marks are black boxes positioned in mm from the page's top-left corner,
// which is where Chromium anchors the content. Chromium snaps box edges to whole CSS px (0.26 mm), so the
// positions actually drawn are MEASURED from the PDF below and written to the manifest for the print shop.
function calibrationPage(surface) {
  const [W, H] = NOMINAL[surface]; const S = 6, L = 10, T = 0.25; // safe zone, arm length, line width (mm)
  // Corner ticks: two separate lines per corner (1 mm gap at the corner so each can be measured alone).
  // The edge of each line that faces the page edge lies on the 6 mm safe-zone line.
  // [id, x, y, w, h, safe-line edge: which edge of the line is the safe-zone line, expected position in mm]
  /** @type {Array<[id: string, x: number, y: number, w: number, h: number, edge?: string, expect?: number]>} */
  const marks = [
    ['tl-h', S + 1, S, L, T, 'top', S], ['tl-v', S, S + 1, T, L, 'left', S],
    ['tr-h', W - S - 1 - L, S, L, T, 'top', S], ['tr-v', W - S - T, S + 1, T, L, 'right', W - S],
    ['bl-h', S + 1, H - S - T, L, T, 'bottom', H - S], ['bl-v', S, H - S - 1 - L, T, L, 'left', S],
    ['br-h', W - S - 1 - L, H - S - T, L, T, 'bottom', H - S], ['br-v', W - S - T, H - S - 1 - L, T, L, 'right', W - S],
    ['bar-h', (W - 100) / 2, 60, 100, 0.4], ['bar-v', 30, H / 2 - 50, 0.4, 100],
    ...Array.from({ length: 11 }, (_, i) => /** @type {[string, number, number, number, number]} */ ([`tick-h-${i * 10}`, (W - 100) / 2 + i * 10 - T / 2, 56.5, T, 3])),
  ];
  const css = `@page calib{margin:0}.calib{page:calib;break-before:page;position:relative;width:${W}mm;height:${H - 20}mm;font-family:"Body-en";color:#000}`
    + `.calib .m{position:absolute;background:#000}.calib p{position:absolute;left:40mm;font-size:9pt;line-height:1.3;width:${W - 60}mm}`
    + marks.map(([id, x, y, w, h]) => `.calib .m-${id}{left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm}`).join('');
  const html = `<section class="calib" lang="en" data-calibration="print-shop-test-only">`
    + marks.map(([id]) => `<div class="m m-${id}"></div>`).join('')
    + `<p lang="en" style="top:66mm">Horizontal bar: 100 mm (ticks every 10 mm). Vertical bar (left): 100 mm.</p>`
    + `<p lang="en" style="top:80mm">Corner ticks: the edge of each line facing the page edge is the 6 mm safe-zone line (positions measured from the top-left corner).</p>`
    + `<p lang="en" style="top:94mm">CALIBRATION PAGE: print-shop test file only. Not part of the invitation design.</p></section>`;
  return { css, html, marks };
}
const withCalibration = (shellHtml, surface) => { const c = calibrationPage(surface); return { html: shellHtml.replace('</style>', `\n${c.css}</style>`).replace('</body>', `${c.html}</body>`), marks: c.marks }; };

const raster = (file, dpi, tag, first, last) => { const base = path.join(OUT, tag); sh(PDFTOPPM, ['-r', String(dpi), '-png', '-f', String(first), '-l', String(last), file, base]); return fs.readdirSync(OUT).filter((f) => f.startsWith(tag + '-') && f.endsWith('.png')).sort().map((f) => { const p = PNG.sync.read(fs.readFileSync(path.join(OUT, f))); fs.unlinkSync(path.join(OUT, f)); return p; }); };
const browser = await launchLocal();
const R = { note: 'Raw Chromium output; page boxes not corrected (P3 FAIL stands). Mark positions measured at 600 dpi from the top-left corner.', files: [] };
for (const fx of Object.values(FIXTURES)) for (const l of ['mr', 'en']) for (const s of ['a5', 'a4']) {
  const product = printShell({ idoc: fx, locale: l, surface: s });
  if (/data-calibration|@page calib|class="calib"/.test(product)) throw new Error('calibration markup found in the PRODUCT print shell');
  const { html, marks } = withCalibration(product, s);
  const name = `aamantra-poc-${fx.id}-${l}-${s}-print-shop-test.pdf`; const file = path.join(OUT, name);
  const pdf = await render(browser, html, s, { getAsset }); fs.writeFileSync(file, pdf);
  const productFile = path.join(OUT, `product-${fx.id}-${l}-${s}.pdf`); fs.writeFileSync(productFile, await render(browser, product, s, { getAsset }));
  const info = sh(PDFINFO, ['-box', '-f', '1', '-l', '99', file]);
  const pages = +info.match(/Pages:\s+(\d+)/)[1]; const productPages = +sh(PDFINFO, [productFile]).match(/Pages:\s+(\d+)/)[1];
  const boxes = [...info.matchAll(/Page\s+\d+ MediaBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/g)].map((m) => [+m[3], +m[4]]);
  const otherBoxes = /CropBox|BleedBox|TrimBox|ArtBox/.test(fs.readFileSync(file, 'latin1').match(/\/(CropBox|BleedBox|TrimBox|ArtBox)\b/)?.[0] ?? '');
  // Content pages identical to the product render (100 dpi raster, every page).
  const a = raster(file, 100, 'cmp-a', 1, productPages), b = raster(productFile, 100, 'cmp-b', 1, productPages);
  const contentDiff = a.map((p, i) => (b[i] && p.width === b[i].width && p.height === b[i].height ? pixelmatch(p.data, b[i].data, null, p.width, p.height, { threshold: 0 }) : -1));
  // Measure every mark on the calibration page at 600 dpi.
  const [cal] = raster(file, 600, 'cal', pages, pages); const mm = (v) => +(v / 600 * 25.4).toFixed(2);
  const measured = marks.map(([id, x, y, w, h, edge, expect]) => {
    const px = (v) => Math.round(v / 25.4 * 600); const pad = 4; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let Y = Math.max(0, px(y) - pad); Y < Math.min(cal.height, px(y + h) + pad); Y++) for (let X = Math.max(0, px(x) - pad); X < Math.min(cal.width, px(x + w) + pad); X++) { const i = (Y * cal.width + X) * 4; if (cal.data[i] < 128) { x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); } }
    const m = x1 < 0 ? null : { x: mm(x0), y: mm(y0), w: mm(x1 + 1 - x0), h: mm(y1 + 1 - y0) };
    const safe = m && edge ? { edge, expectedMm: expect, measuredMm: +({ top: m.y, bottom: m.y + m.h, left: m.x, right: m.x + m.w }[edge]).toFixed(2) } : undefined;
    if (safe) safe.deviationMm = +(safe.measuredMm - expect).toFixed(2);
    return { id, nominal: { x, y, w, h }, measured: m, ...(safe ? { safeLine: safe } : {}) };
  });
  const bar = measured.find((m) => m.id === 'bar-h').measured, vbar = measured.find((m) => m.id === 'bar-v').measured;
  R.files.push({ file: name, fx: fx.id, l, s, pages, productPages, calibrationPage: pages, mediaBoxPt: boxes[0], allPagesSameBox: boxes.every((x) => x[0] === boxes[0][0] && x[1] === boxes[0][1]),
    mediaBoxMm: boxes[0].map((v) => +(v / 72 * 25.4).toFixed(2)), otherBoxesPresent: otherBoxes, contentPagesIdenticalToProduct: contentDiff.every((d) => d === 0), contentDiffPixels: contentDiff,
    barHorizontalMm: bar?.w, barVerticalMm: vbar?.h, safeLineWorstDeviationMm: Math.max(...measured.filter((m) => m.safeLine).map((m) => Math.abs(m.safeLine.deviationMm))), marks: measured, sha256: crypto.createHash('sha256').update(pdf).digest('hex') });
  fs.unlinkSync(productFile);
}
await browser.close();
R.ok = R.files.every((f) => f.pages === f.productPages + 1 && f.contentPagesIdenticalToProduct && f.allPagesSameBox && f.marks.every((m) => m.measured) && Math.abs(f.barHorizontalMm - 100) <= 0.1 && Math.abs(f.barVerticalMm - 100) <= 0.1);
fs.writeFileSync(path.join(ROOT, 'report/data/print-shop-files.json'), JSON.stringify(R, null, 1));
console.log(R.files.map((f) => `${f.file}: ${f.pages}p (${f.productPages}+1) box ${f.mediaBoxPt.join('×')}pt=${f.mediaBoxMm.join('×')}mm identical=${f.contentPagesIdenticalToProduct} bars ${f.barHorizontalMm}/${f.barVerticalMm}mm safe-line worst dev ${f.safeLineWorstDeviationMm}mm`).join('\n'));
console.log('ok', R.ok, '→', OUT);
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
process.exitCode = R.ok ? 0 : 1;
