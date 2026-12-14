// QR library evaluation (Gate 1 item; D23 QR on PDFs + QR downloads). Candidates are installed OUTSIDE the
// repo (test only); nothing here is a PoC dependency. Decoder: zxing-wasm (MIT, ZXing-C++), WASM loaded
// from the local package (no CDN). Synthetic URLs on the reserved .example domain only.
// Usage (from poc/rendering): QR_EVAL_DIR=<dir with node_modules> node experiments/qr/qr-eval.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';
import { launchLocal } from '../../src/renderer.mjs';
import { PDFTOPPM, PDFINFO } from '../../src/tools.mjs';
const PDFIMAGES = path.join(path.dirname(PDFINFO), path.basename(PDFINFO).replace('pdfinfo', 'pdfimages'));
const D = process.env.QR_EVAL_DIR; if (!D) throw new Error('QR_EVAL_DIR required');
const req = createRequire(path.join(D, 'package.json'));
const imp = async (s) => import(pathToFileURL(req.resolve(s)).href);
const OUT = path.resolve(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const ver = (p) => JSON.parse(fs.readFileSync(path.join(D, 'node_modules', p, 'package.json'))).version;

const QRCode = (await imp('qrcode')).default;
const qrgen = (await imp('qrcode-generator')).default;
const uqr = await imp('uqr');
const lean = await imp('lean-qr'); const leanSvg = await imp('lean-qr/extras/svg'); const leanPng = await imp('lean-qr/extras/node_export');
const zx = await imp('zxing-wasm/reader');
zx.prepareZXingModule({ overrides: { wasmBinary: fs.readFileSync(path.join(D, 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')) }, fireImmediately: true });
const decode = async (pngBuf) => (await zx.readBarcodes(new Uint8Array(pngBuf), { formats: ['QRCode'], tryHarder: true })).map((r) => r.text);

// A matrix accessor { size, dark(r,c) } plus the library's own SVG (quiet zone 4 modules) and PNG if it has one.
const LIBS = {
  qrcode: { version: ver('qrcode'), make: (t, ecc) => { const m = QRCode.create(t, { errorCorrectionLevel: ecc }).modules; return { size: m.size, dark: (r, c) => !!m.data[r * m.size + c] }; },
    svg: (t, ecc) => QRCode.toString(t, { type: 'svg', errorCorrectionLevel: ecc, margin: 4 }), png: (t, ecc) => QRCode.toBuffer(t, { errorCorrectionLevel: ecc, margin: 4, scale: 10 }) },
  'qrcode-generator': { version: ver('qrcode-generator'), make: (t, ecc) => { const q = qrgen(0, ecc); q.addData(t); q.make(); return { size: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) }; },
    svg: (t, ecc) => { const q = qrgen(0, ecc); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 1, margin: 4, scalable: true }); }, png: null },
  uqr: { version: ver('uqr'), make: (t, ecc) => { const e = uqr.encode(t, { ecc, border: 0 }); return { size: e.size, dark: (r, c) => e.data[r][c] }; },
    svg: (t, ecc) => uqr.renderSVG(t, { ecc, border: 4 }), png: null },
  'lean-qr': { version: ver('lean-qr'), make: (t, ecc) => { const c = lean.generate(t, { minCorrectionLevel: lean.correction[ecc], maxCorrectionLevel: lean.correction[ecc] }); return { size: c.size, dark: (r, col) => c.get(col, r) }; },
    svg: (t, ecc) => leanSvg.toSvgSource(lean.generate(t, { minCorrectionLevel: lean.correction[ecc], maxCorrectionLevel: lean.correction[ecc] }), { on: 'black', off: 'white', pad: 4, xmlDeclaration: false }),
    png: async (t, ecc) => Buffer.from(await leanPng.toPngBuffer(lean.generate(t, { minCorrectionLevel: lean.correction[ecc], maxCorrectionLevel: lean.correction[ecc] }), { on: [0, 0, 0], off: [255, 255, 255], pad: 4, scale: 10 })) },
};
const PAYLOADS = {
  'share URL (short domain)': 'https://aamantra.example/i/k7m2x9qa',
  'share URL (long, with query)': 'https://invitations.aamantra.example/i/anushka-advait-k7m2x9qa?src=print-a5',
  'share URL (upper case, alphanumeric mode)': 'HTTPS://AAMANTRA.EXAMPLE/I/K7M2X9QA',
};
const ECCS = ['M', 'Q', 'H'];
const matrixPng = (m, scale = 10, pad = 4) => { const n = (m.size + 2 * pad) * scale; const png = new PNG({ width: n, height: n });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.floor(y / scale) - pad, c = Math.floor(x / scale) - pad; const d = r >= 0 && c >= 0 && r < m.size && c < m.size && m.dark(r, c); const i = (y * n + x) * 4; png.data[i] = png.data[i + 1] = png.data[i + 2] = d ? 0 : 255; png.data[i + 3] = 255; }
  return PNG.sync.write(png); };
const key = (m) => { let s = ''; for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) s += m.dark(r, c) ? 1 : 0; return s; };
const R = { versions: Object.fromEntries(Object.entries(LIBS).map(([k, v]) => [k, v.version])), matrix: [], svg: {}, png: [], print: [], uniformity: [], leanDefault: {} };

// ---- 1. matrices: version, identical across libraries?, decodes
for (const [pname, text] of Object.entries(PAYLOADS)) for (const ecc of ECCS) {
  const row = { payload: pname, chars: text.length, ecc, libs: {} }; const keys = {};
  for (const [lib, L] of Object.entries(LIBS)) { const m = L.make(text, ecc); keys[lib] = key(m); row.libs[lib] = { version: (m.size - 17) / 4, modules: m.size, decodes: (await decode(matrixPng(m))).includes(text) }; }
  const distinct = [...new Set(Object.values(keys))]; row.distinctMatrices = distinct.length;
  row.groups = distinct.map((k) => Object.keys(keys).filter((l) => keys[l] === k).join('='));
  R.matrix.push(row);
}
// lean-qr's default raises error correction to the highest level that fits the same version.
for (const [pname, text] of Object.entries(PAYLOADS)) { const c = lean.generate(text); R.leanDefault[pname] = { version: (c.size - 17) / 4 }; }

// ---- 2. SVG hygiene (for the print shell and downloads)
const SHARE = PAYLOADS['share URL (short domain)'];
for (const [lib, L] of Object.entries(LIBS)) { const s = await L.svg(SHARE, 'Q'); fs.writeFileSync(path.join(OUT, `${lib}-Q.svg`), s);
  R.svg[lib] = { bytes: s.length, viewBox: /viewBox="([^"]+)"/.exec(s)?.[1], fixedSize: /<svg[^>]*\swidth="/.test(s), styleAttr: /\sstyle="/.test(s), styleEl: /<style/.test(s), script: /<script|\son\w+=/i.test(s), crispEdges: /crispEdges/.test(s), elements: (s.match(/<(path|rect)\b/g) ?? []).length }; }
// ---- 3. native PNG output
for (const [lib, L] of Object.entries(LIBS)) { if (!L.png) { R.png.push({ lib, native: false }); continue; } const b = await L.png(SHARE, 'Q'); const p = PNG.sync.read(b); R.png.push({ lib, native: true, px: `${p.width}×${p.height}`, bytes: b.length, decodes: (await decode(b)).includes(SHARE) }); }

// ---- 4. print path: SVG inline in an A5 page (print-shell style) -> Chromium PDF -> poppler raster -> decode
const browser = await launchLocal();
const page = await browser.newPage();
for (const [lib, L] of Object.entries(LIBS)) for (const mm of [20, 15]) {
  const svg = await L.svg(SHARE, 'Q');
  const html = `<!DOCTYPE html><html><head><style>@page{size:148mm 210mm;margin:0}html,body{margin:0}.qr{position:absolute;left:20mm;top:20mm;width:${mm}mm;height:${mm}mm}.qr svg{display:block;width:100%;height:100%}</style></head><body><div class="qr">${svg}</div></body></html>`;
  await page.setContent(html); const pdf = path.join(OUT, `${lib}-${mm}mm.pdf`); fs.writeFileSync(pdf, Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true })));
  const images = execFileSync(PDFIMAGES, ['-list', pdf]).toString().trim().split('\n').length - 2;
  const res = { lib, mm, rasterImagesInPdf: images, decodeAt: {} };
  for (const dpi of [600, 300, 150, 100, 72]) {
    const prefix = path.join(OUT, `r-${lib}-${mm}-${dpi}`); execFileSync(PDFTOPPM, ['-r', String(dpi), '-png', '-singlefile', pdf, prefix]); const buf = fs.readFileSync(prefix + '.png');
    res.decodeAt[dpi] = (await decode(buf)).includes(SHARE);
    if (dpi === 600 && mm === 20) { // module-width uniformity along the horizontal timing pattern (row 6)
      const p = PNG.sync.read(buf); const dark = (x, y) => p.data[(y * p.width + x) * 4] < 128;
      let x0 = p.width, x1 = 0, y0 = p.height, y1 = 0; for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (dark(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const n = L.make(SHARE, 'Q').size, m = (x1 - x0 + 1) / n, y = Math.round(y0 + 6.5 * m); const runs = []; let cur = dark(Math.round(x0 + 8 * m), y), len = 0;
      for (let x = Math.round(x0 + 8 * m); x <= Math.round(x1 - 8 * m); x++) { const d = dark(x, y); if (d === cur) len++; else { runs.push(len); cur = d; len = 1; } } runs.shift();
      R.uniformity.push({ lib, modulePx: +m.toFixed(2), runMin: Math.min(...runs), runMax: Math.max(...runs), runs: runs.length, symbolMm: +((x1 - x0 + 1) / 600 * 25.4).toFixed(3) });
    }
    fs.rmSync(prefix + '.png');
  }
  R.print.push(res);
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'qr-eval.json'), JSON.stringify(R, null, 1));
console.log('versions', JSON.stringify(R.versions));
console.table(R.matrix.map((r) => ({ payload: r.payload, chars: r.chars, ecc: r.ecc, ...Object.fromEntries(Object.entries(r.libs).map(([k, v]) => [k, `v${v.version}${v.decodes ? ' ✓' : ' ✗'}`])), distinct: r.distinctMatrices, groups: r.groups.join(' | ') })));
console.log('lean-qr default (auto-max ECC):', JSON.stringify(R.leanDefault));
console.table(R.svg); console.table(R.png);
console.table(R.print.map((r) => ({ lib: r.lib, mm: r.mm, rasterImages: r.rasterImagesInPdf, ...Object.fromEntries(Object.entries(r.decodeAt).map(([d, ok]) => [`${d}dpi`, ok ? '✓' : '✗'])) })));
console.table(R.uniformity);
