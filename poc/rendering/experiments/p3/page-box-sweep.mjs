// P3 investigation: how Chromium's PDF page box relates to the requested page size.
// Run from poc/rendering: node experiments/p3/page-box-sweep.mjs
// 1. Every way of specifying the size (CSS @page in mm/pt/px/in/named, page.pdf() width/height in mm/in/px, format).
// 2. A sweep of 160 sizes, to test the model "round to whole points, then floor to 1/300 inch".
// 3. All page boxes present in the file (MediaBox, CropBox, TrimBox, BleedBox, ArtBox), read from the raw PDF and via pdfinfo.
// 4. Where the content lands: a 100 mm black square at (10 mm, 10 mm) from the top-left, read from the content stream.
// 5. Repeatability: 10 renders each of A5 and A4, and the effect of other page.pdf() options.
// Local Chromium only (Chrome for Testing via Playwright); host A (Chromium 158) is pending.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
import { launchLocal } from '../../src/renderer.mjs';
import { PDFINFO } from '../../src/tools.mjs';
const OUT = path.resolve(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PT_PER_MM = 72 / 25.4;
const A5 = [148, 210], A4 = [210, 297];

// ---- raw PDF reading (Chromium/Skia writes page dictionaries as plain objects; content streams are Flate)
function boxes(buf) {
  const s = buf.toString('latin1'); const out = {};
  for (const name of ['MediaBox', 'CropBox', 'TrimBox', 'BleedBox', 'ArtBox']) {
    const m = new RegExp(`/${name}\\s*\\[\\s*([-\\d.\\s]+)\\]`).exec(s); out[name] = m ? m[1].trim().split(/\s+/).map(Number) : null;
  }
  out.UserUnit = /\/UserUnit\s+([\d.]+)/.exec(s)?.[1] ?? null;
  out.Rotate = /\/Rotate\s+(\d+)/.exec(s)?.[1] ?? null;
  return out;
}
function contentStreams(buf) {
  const s = buf.toString('latin1'); const res = []; const re = /(?<!end)stream\r?\n/g; let m;
  while ((m = re.exec(s))) { const start = m.index + m[0].length; const end = s.indexOf('endstream', start); if (end < 0) break; const dict = s.slice(Math.max(0, m.index - 300), m.index);
    if (/\/FlateDecode/.test(dict.slice(dict.lastIndexOf('<<')))) { try { res.push(zlib.inflateSync(buf.subarray(start, end)).toString('latin1')); } catch {} } re.lastIndex = end; }
  return res;
}
// Minimal content-stream evaluator: q/Q/cm and "re" (rectangles), returns filled rects in PDF user space.
function rects(buf) {
  const found = [];
  for (const cs of contentStreams(buf)) {
    if (!/\bre\b/.test(cs)) continue;
    let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; const nums = [];
    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
    const ap = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
    for (const tok of cs.split(/\s+/)) {
      if (/^-?[\d.]+$/.test(tok)) { nums.push(+tok); continue; }
      if (tok === 'q') stack.push(ctm); else if (tok === 'Q') ctm = stack.pop() ?? ctm;
      else if (tok === 'cm') ctm = mul(nums.slice(-6), ctm);
      else if (tok === 're') { const [x, y, w, h] = nums.slice(-4); const p1 = ap(x, y), p2 = ap(x + w, y + h); found.push([Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), Math.abs(p2[0] - p1[0]), Math.abs(p2[1] - p1[1])]); }
      nums.length = 0;
    }
  }
  return found;
}
const pdfinfoBoxes = (file) => execFileSync(PDFINFO, ['-box', file]).toString().split('\n').filter((l) => /Box:/.test(l)).map((l) => l.trim());
const mediaWH = (b) => [+(b.MediaBox[2] - b.MediaBox[0]).toFixed(4), +(b.MediaBox[3] - b.MediaBox[1]).toFixed(4)];
// Model under test: Chromium rounds the page size to whole points, then truncates to whole 1/300-inch device units.
const model = (pt) => Math.floor(Math.round(pt) * 300 / 72 + 1e-9) * 72 / 300;
// Revision 3: the single-precision model cited in revision 2 (round to pt; round(float32(pt × float32(300/72))) device units),
// evaluated here on every recorded dimension so the claim is reproducible.
const modelF32 = (pt) => Math.round(Math.fround(Math.round(pt) * Math.fround(300 / 72))) * 72 / 300;
const DIMS = []; // every [spec, media] pair from the CSS-size path

const browser = await launchLocal(); const version = await browser.version(); const page = await browser.newPage();
const square = '<div id="sq"></div>';
const css = (size) => `<style>@page{size:${size};margin:0}html,body{margin:0}#sq{position:absolute;left:10mm;top:10mm;width:100mm;height:100mm;background:#000}</style>`;
const pdf = async (html, opts) => { await page.setContent(html); return Buffer.from(await page.pdf({ printBackground: true, ...opts })); };
const R = { chromium: version, methods: [], sweep: { n: 0, modelExact: 0, misses: [] }, boxesSeen: null, content: [], repeat: {}, options: [], bestAchievable: {} };

// ---- 1. specification methods, A5 and A4
for (const [label, [w, h]] of [['A5', A5], ['A4', A4]]) {
  const spec = [w * PT_PER_MM, h * PT_PER_MM];
  const methods = [
    ['css mm', css(`${w}mm ${h}mm`), { preferCSSPageSize: true }],
    ['css pt (2 dp)', css(`${spec[0].toFixed(2)}pt ${spec[1].toFixed(2)}pt`), { preferCSSPageSize: true }],
    ['css px', css(`${(w / 25.4 * 96).toFixed(4)}px ${(h / 25.4 * 96).toFixed(4)}px`), { preferCSSPageSize: true }],
    ['css in', css(`${(w / 25.4).toFixed(6)}in ${(h / 25.4).toFixed(6)}in`), { preferCSSPageSize: true }],
    ['css named', css(label), { preferCSSPageSize: true }],
    ['pdf() mm', css('auto'), { width: `${w}mm`, height: `${h}mm` }],
    ['pdf() in', css('auto'), { width: `${(w / 25.4).toFixed(6)}in`, height: `${(h / 25.4).toFixed(6)}in` }],
    ['pdf() px', css('auto'), { width: `${(w / 25.4 * 96).toFixed(4)}px`, height: `${(h / 25.4 * 96).toFixed(4)}px` }],
    ['pdf() format', css('auto'), { format: label }],
  ];
  for (const [name, html, opts] of methods) {
    const buf = await pdf(html + square, opts); const b = boxes(buf); const [mw, mh] = mediaWH(b);
    R.methods.push({ size: label, method: name, spec: spec.map((v) => +v.toFixed(2)), media: [mw, mh], err: [+(mw - spec[0]).toFixed(3), +(mh - spec[1]).toFixed(3)], devUnits300: [+(mw * 300 / 72).toFixed(3), +(mh * 300 / 72).toFixed(3)], model: [+model(spec[0]).toFixed(4), +model(spec[1]).toFixed(4)] });
    if (name === 'css mm') {
      const file = path.join(OUT, `${label}-css-mm.pdf`); fs.writeFileSync(file, buf);
      R.boxesSeen ??= {}; R.boxesSeen[label] = { raw: b, pdfinfo: pdfinfoBoxes(file) };
      // ---- 4. content placement: the square should be at x = 10 mm from the left and 10 mm from the top, 100 mm wide.
      const sq = rects(buf).filter((r) => r[2] > 200 && r[2] < 400);
      const exp = { x: 10 * PT_PER_MM, w: 100 * PT_PER_MM };
      R.content.push({ size: label, mediaH: mh, squares: sq.map((r) => ({ x: +r[0].toFixed(3), yBottom: +r[1].toFixed(3), w: +r[2].toFixed(3), h: +r[3].toFixed(3), topGap: +(mh - (r[1] + r[3])).toFixed(3) })), expected: { x: +exp.x.toFixed(3), w: +exp.w.toFixed(3), topGap: +exp.x.toFixed(3) } });
    }
  }
}
// ---- 2. sweep: 160 page sizes from 100 mm to 307 mm wide (CSS mm, the production method)
for (let i = 0; i < 160; i++) {
  const w = 100 + i * 1.3, h = +(w * Math.SQRT2).toFixed(1);
  const buf = await pdf(css(`${w.toFixed(1)}mm ${h}mm`) + '<p>x</p>', { preferCSSPageSize: true });
  const [mw, mh] = mediaWH(boxes(buf)); const sw = +w.toFixed(1) * PT_PER_MM, sh = h * PT_PER_MM; R.sweep.n++;
  const ok = Math.abs(mw - model(sw)) < 0.005 && Math.abs(mh - model(sh)) < 0.005;
  if (ok) R.sweep.modelExact++; else R.sweep.misses.push({ mm: [+w.toFixed(1), h], spec: [+sw.toFixed(3), +sh.toFixed(3)], media: [mw, mh], model: [+model(sw).toFixed(3), +model(sh).toFixed(3)] });
  R.sweep.maxAbsErr = Math.max(R.sweep.maxAbsErr ?? 0, Math.abs(mw - sw), Math.abs(mh - sh));
  DIMS.push({ src: 'sweep', spec: sw, media: mw }, { src: 'sweep', spec: sh, media: mh });
}
// Model comparison on every dimension recorded via the CSS @page path (sweep + CSS methods for A5/A4).
for (const m of R.methods.filter((x) => x.method.startsWith('css'))) DIMS.push({ src: m.method, spec: m.spec[0], media: m.media[0] }, { src: m.method, spec: m.spec[1], media: m.media[1] });
const fit = (f) => DIMS.filter((d) => Math.abs(d.media - f(d.spec)) < 0.005).length;
R.modelComparison = { dims: DIMS.length, floorModel: fit(model), float32Model: fit(modelF32), float32Misses: DIMS.filter((d) => Math.abs(d.media - modelF32(d.spec)) >= 0.005).slice(0, 10) };
console.log('model comparison:', JSON.stringify({ dims: R.modelComparison.dims, floorModel: R.modelComparison.floorModel, float32Model: R.modelComparison.float32Model, misses: R.modelComparison.float32Misses.slice(0, 3) }));
// ---- 5. repeatability and other options
for (const [label, [w, h]] of [['A5', A5], ['A4', A4]]) {
  const seen = new Set(); for (let i = 0; i < 10; i++) seen.add(JSON.stringify(mediaWH(boxes(await pdf(css(`${w}mm ${h}mm`) + square, { preferCSSPageSize: true })))));
  R.repeat[label] = [...seen];
}
for (const [name, opts] of [['tagged:false', { tagged: false }], ['tagged:true', { tagged: true }], ['printBackground:false', { printBackground: false }], ['scale:0.5', { scale: 0.5 }], ['landscape', { landscape: true }], ['outline:true', { outline: true, tagged: true }], ['margin opt 0', { margin: { top: 0, right: 0, bottom: 0, left: 0 } }]]) {
  const buf = await pdf(css('148mm 210mm') + square, { preferCSSPageSize: true, ...opts }); R.options.push({ option: name, media: mediaWH(boxes(buf)) });
}
await browser.close();
// ---- best achievable under the model, and the P3 tolerance (±0.1 pt as written; ±0.25 pt also shown)
for (const [label, [w, h]] of [['A5', A5], ['A4', A4]]) for (const [dim, mm] of [['width', w], ['height', h]]) {
  const spec = mm * PT_PER_MM; const cands = [];
  for (let p = Math.floor(spec) - 2; p <= Math.ceil(spec) + 2; p++) { const v = Math.floor(p * 300 / 72 + 1e-9) * 72 / 300; cands.push({ requestPt: p, media: +v.toFixed(2), err: +(v - spec).toFixed(3) }); }
  const best = cands.reduce((a, c) => (Math.abs(c.err) < Math.abs(a.err) ? c : a));
  R.bestAchievable[`${label} ${dim}`] = { spec: +spec.toFixed(3), best, within0_1: Math.abs(best.err) <= 0.1, within0_25: Math.abs(best.err) <= 0.25 };
}
fs.writeFileSync(path.join(OUT, 'p3-sweep.json'), JSON.stringify(R, null, 1));
console.log('Chromium', version);
console.table(R.methods.map((m) => ({ size: m.size, method: m.method, media: m.media.join(' × '), err: m.err.join(' / '), '1/300 in units': m.devUnits300.join(' × '), model: m.model.join(' × ') })));
console.log('sweep:', `${R.sweep.modelExact}/${R.sweep.n} sizes match the model exactly; max |error| ${R.sweep.maxAbsErr.toFixed(3)} pt`, R.sweep.misses.slice(0, 3));
console.log('boxes present:', JSON.stringify(R.boxesSeen, null, 1));
console.log('content:', JSON.stringify(R.content, null, 1));
console.log('repeat:', JSON.stringify(R.repeat), 'options:', JSON.stringify(R.options));
console.table(Object.entries(R.bestAchievable).map(([k, v]) => ({ dim: k, spec: v.spec, bestRequestPt: v.best.requestPt, bestMedia: v.best.media, err: v.best.err, '±0.1': v.within0_1, '±0.25': v.within0_25 })));
