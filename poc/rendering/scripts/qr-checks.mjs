// QR generation and decoding checks (PoC; lean-qr 2.7.4, PO decision 14 Dec 2026). Run from poc/rendering:
//   node scripts/qr-checks.mjs
// The decoder is zxing-wasm 3.1.9 (MIT), an exact-pinned devDependency of the PoC only (PO decision 14 Dec 2026).
// Its WebAssembly binary is read from node_modules: nothing is fetched from the network. It is a test tool:
// nothing under src/ or guest-app/ imports it. If it is missing (npm ci not run), the script fails.
// Checks: policy (ECC Q, 4-module quiet zone, symbol >= 20 mm), determinism, vector output in the PDF,
// decoding from the real A5/A4 print PDFs at 600-72 dpi, printed symbol size, and quiet zone emptiness.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { qrModel, QR_POLICY } from '../src/qr.mjs';
import { launchLocal, render } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
import { PDFTOPPM, PDFIMAGES } from '../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const OUT = path.join(ROOT, 'out/qr'); fs.mkdirSync(OUT, { recursive: true });
const sh = (cmd, args) => execFileSync(cmd, args, { maxBuffer: 1 << 28 }).toString();
ensureAssets();
const leanVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/lean-qr/package.json'), 'utf8')).version;

const ZX = path.join(ROOT, 'node_modules/zxing-wasm');
const zx = await import('zxing-wasm/reader');
const wasm = fs.readFileSync(path.join(ZX, 'dist/reader/zxing_reader.wasm'));
zx.prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) }, fireImmediately: true });
const decoderVersion = JSON.parse(fs.readFileSync(path.join(ZX, 'package.json'), 'utf8')).version;
const decode = async (buf) => (await zx.readBarcodes(new Uint8Array(buf), { formats: ['QRCode'], tryHarder: true })).map((r) => ({ text: r.text, ecLevel: r.ecLevel, version: r.version, position: r.position }));

const R = { leanQr: leanVersion, decoder: `zxing-wasm ${decoderVersion} (pinned devDependency)`, policy: QR_POLICY, models: [], print: [] };
// 1. Models: policy and determinism (fixtures plus a long synthetic URL).
const urls = [...Object.values(FIXTURES).map((f) => f.shareUrl), 'https://share.example/i/f3-sample?utm_source=print&utm_medium=card&v=2027-02-14'];
for (const u of urls) {
  const a = qrModel(u), b = qrModel(u);
  R.models.push({ url: u, version: a.version, size: a.size, totalMm: a.totalMm, symbolMm: +(a.totalMm * a.size / a.totalModules).toFixed(3), deterministic: JSON.stringify(a) === JSON.stringify(b), ok: JSON.stringify(a) === JSON.stringify(b) && a.quietZone === 4 && a.totalMm * a.size / a.totalModules >= 20 - 1e-9 });
}
// 2. Print path: the real print shell, A5 and A4, Marathi and English.
const browser = await launchLocal();
const MM = 25.4;
for (const fx of Object.values(FIXTURES)) for (const l of ['mr', 'en']) for (const s of ['a5', 'a4']) {
  const file = path.join(OUT, `${fx.id}-${l}-${s}.pdf`);
  fs.writeFileSync(file, await render(browser, printShell({ idoc: fx, locale: l, surface: s }), s, { getAsset }));
  // Raster images in the PDF: only the photo; the QR must be vector.
  const images = sh(PDFIMAGES, ['-list', file]).split('\n').slice(2).filter(Boolean).length;
  const row = { fx: fx.id, l, s, url: fx.shareUrl, rasterImagesInPdf: images, expectedRaster: fx.photo ? 1 : 0, decodes: {} };
  for (const dpi of [600, 300, 150, 100, 72]) {
    const base = path.join(OUT, `p-${fx.id}-${l}-${s}-${dpi}`);
    sh(PDFTOPPM, ['-r', String(dpi), '-png', file, base]);
    const pages = fs.readdirSync(OUT).filter((f) => f.startsWith(path.basename(base) + '-')).sort();
    let found = null;
    for (const pg of pages) {
      const buf = fs.readFileSync(path.join(OUT, pg));
      if (decode && !found) { const r = await decode(buf); if (r.length) found = { page: pg.match(/-(\d+)\.png$/)[1], ...r[0], png: buf }; }
    }
    if (decode) {
      row.decodes[dpi] = found ? { ok: found.text === fx.shareUrl, page: +found.page, ecLevel: found.ecLevel, version: found.version } : { ok: false };
      // At 600 dpi: printed symbol size from the decoder's corner positions, and quiet-zone emptiness.
      if (dpi === 600 && found) {
        const p = found.position; const wpx = Math.hypot(p.topRight.x - p.topLeft.x, p.topRight.y - p.topLeft.y); const hpx = Math.hypot(p.bottomLeft.x - p.topLeft.x, p.bottomLeft.y - p.topLeft.y);
        row.symbolMm = [+(wpx / dpi * MM).toFixed(2), +(hpx / dpi * MM).toFixed(2)];
        const img = PNG.sync.read(found.png); const mod = wpx / qrModel(fx.shareUrl).size; const q = 4 * mod;
        const x0 = Math.min(p.topLeft.x, p.bottomLeft.x), y0 = Math.min(p.topLeft.y, p.topRight.y), x1 = Math.max(p.topRight.x, p.bottomRight.x), y1 = Math.max(p.bottomLeft.y, p.bottomRight.y);
        let dark = 0; const m = 2; // ignore 2 px next to the symbol edge (antialiasing)
        for (let y = Math.floor(y0 - q); y < Math.ceil(y1 + q); y++) for (let x = Math.floor(x0 - q); x < Math.ceil(x1 + q); x++) {
          if (x >= x0 - m && x <= x1 + m && y >= y0 - m && y <= y1 + m) continue;
          const i = (y * img.width + x) * 4; if (img.data[i] + img.data[i + 1] + img.data[i + 2] < 3 * 128) dark++;
        }
        row.quietZoneDarkPixels = dark;
      }
    }
    for (const pg of pages) fs.unlinkSync(path.join(OUT, pg));
  }
  row.ok = row.rasterImagesInPdf === row.expectedRaster && (!decode || (Object.values(row.decodes).every((d) => d.ok) && row.symbolMm.every((v) => v >= 19.8) && row.quietZoneDarkPixels === 0));
  R.print.push(row);
}
await browser.close();
R.ok = R.models.every((m) => m.ok) && R.print.every((r) => r.ok);
fs.writeFileSync(path.join(ROOT, 'report/data/qr-checks.json'), JSON.stringify(R, null, 1));
console.log('lean-qr', leanVersion, '| decoder', R.decoder);
console.log('models:', R.models.map((m) => `v${m.version} ${m.symbolMm}mm(+qz ${m.totalMm}) det=${m.deterministic}`).join(' | '));
console.log('print:', R.print.map((r) => `${r.fx}-${r.l}-${r.s} raster=${r.rasterImagesInPdf} ${decode ? Object.entries(r.decodes).map(([d, v]) => `${d}:${v.ok ? 'ok' : 'FAIL'}`).join(',') + ` size=${r.symbolMm} qz=${r.quietZoneDarkPixels}` : ''} ${r.ok ? 'PASS' : 'FAIL'}`).join('\n  '));
console.log('ok', R.ok);
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
process.exitCode = R.ok ? 0 : 1;
