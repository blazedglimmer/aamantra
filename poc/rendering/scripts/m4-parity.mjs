// M4 print parity (SYSTEM-ARCHITECTURE §6.3), local Chromium. Three parts, all must pass;
// the signed human review (designer + Marathi reviewer) is separate and mandatory.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
import { PNG } from 'pngjs'; import pixelmatch from 'pixelmatch';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { launchLocal, render } from '../src/renderer.mjs';
import { getAsset, ensureAssets } from '../src/assets.mjs';
import { crop, inkMask, bbox } from '../src/compare.mjs';
import { PDFTOPPM } from '../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const G = path.join(ROOT, 'guest-app'); const OUT = path.join(ROOT, 'out/m4'); fs.mkdirSync(OUT, { recursive: true });
ensureAssets();
const BASE = 'http://localhost:3100';
const srv = spawn(process.execPath, [path.join(G, 'node_modules/next/dist/bin/next'), 'start', '-p', '3100'], { cwd: G, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', POC_PUBLIC_BASE: BASE }, stdio: 'ignore' });
for (let i = 0; i < 120; i++) { try { await fetch(`${BASE}/i/f1-mr`); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
const browser = await launchLocal();
const OUR_FONTS = new Set(['Tiro Devanagari Marathi', 'Tiro Devanagari Hindi', 'Mukta', 'Mukta Bold', 'Noto Serif Gujarati', 'Noto Sans Gujarati', 'Noto Serif', 'Noto Sans']);

async function pagePrep(page) {
  await page.setJavaScriptEnabled(false);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
}
// Platform fonts actually used, per text-bearing element (CDP) — proves no system fallback.
async function platformFonts(page) {
  const s = await page.createCDPSession(); await s.send('DOM.enable'); await s.send('CSS.enable');
  const { root } = await s.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await s.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'article.inv:not([hidden]) p, article.inv:not([hidden]) h1, article.inv:not([hidden]) h2, article.inv:not([hidden]) li' });
  const used = new Set(); for (const id of nodeIds) { const { fonts } = await s.send('CSS.getPlatformFontsForNode', { nodeId: id }); fonts.forEach((f) => used.add(f.familyName)); }
  await s.detach(); return [...used];
}
async function articleShot(page) {
  const el = await page.$('article.inv:not([hidden])'); return PNG.sync.read(Buffer.from(await el.screenshot({ type: 'png' })));
}
async function webSide(slug) {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await pagePrep(page);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(`${BASE}/i/${slug}`, { waitUntil: 'networkidle0' });
  await page.evaluate(async () => { await document.fonts.ready; });
  const shot = await articleShot(page); const fonts = await platformFonts(page); await ctx.close(); return { shot, fonts };
}
async function printSide(fx, locale) {
  // Same composition, print shell, surface "web", via setContent with interception; JS off.
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await pagePrep(page);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.setRequestInterception(true);
  page.on('request', async (q) => { const u = q.url(); if (u.startsWith('data:')) return q.continue(); if (u.startsWith('https://assets.invalid/')) { const a = await getAsset(u.split('/').pop()); return q.respond({ status: 200, contentType: a.contentType, body: a.body }); } return q.abort(); });
  await page.setContent(printShell({ idoc: fx, locale, surface: 'web' }), { waitUntil: 'load' });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  const shot = await articleShot(page); const fonts = await platformFonts(page); await ctx.close(); return { shot, fonts };
}
function clusters(diff, w, h) {
  // diff: RGBA output of pixelmatch; differing pixels are red. Largest 8-connected component area.
  const on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = diff[i * 4] === 255 && diff[i * 4 + 1] === 0 ? 1 : 0;
  let max = 0; const seen = new Uint8Array(w * h); const st = [];
  for (let i = 0; i < w * h; i++) if (on[i] && !seen[i]) { let n = 0; st.push(i); seen[i] = 1; while (st.length) { const k = st.pop(); n++; const x = k % w, y = (k / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (on[j] && !seen[j]) { seen[j] = 1; st.push(j); } } } if (n > max) max = n; }
  return max;
}
function compare(a, b, tag) {
  if (a.width !== b.width || a.height !== b.height) return { sizeMismatch: [a.width, a.height, b.width, b.height] };
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1, includeAA: false, diffColor: [255, 0, 0], aaColor: [255, 255, 0] });
  if (n) fs.writeFileSync(path.join(OUT, `diff-${tag}.png`), PNG.sync.write(diff));
  // Screenshots are at DPR 2: a 64 CSS-px² cluster is 256 device px. We apply 64 device px (stricter).
  return { pct: +(100 * n / (a.width * a.height)).toFixed(4), maxCluster: clusters(diff.data, a.width, a.height) };
}

const R = { calibration: [], level2: [], level3: [], env: [] };
// Day-1 calibration: 10 identical runs of the same side must be pixel-identical.
{ const ref = await webSide('f1-mr'); for (let i = 0; i < 9; i++) { const r = await webSide('f1-mr'); R.calibration.push(compare(ref.shot, r.shot, 'cal-web-' + i)); }
  const p0 = await printSide(FIXTURES.F1, 'mr'); for (let i = 0; i < 9; i++) { const r = await printSide(FIXTURES.F1, 'mr'); R.calibration.push(compare(p0.shot, r.shot, 'cal-print-' + i)); } }

for (const fx of Object.values(FIXTURES)) for (const l of fx.locales) {
  const slug = `${fx.id.toLowerCase()}-${l}`;
  const w = await webSide(slug), p = await printSide(fx, l);
  const c = compare(w.shot, p.shot, slug);
  const foreign = [...new Set([...w.fonts, ...p.fonts])].filter((f) => !OUR_FONTS.has(f));
  R.env.push({ slug, webFonts: w.fonts, printFonts: p.fonts, foreign, ok: !foreign.length });
  R.level2.push({ slug, mandatory: ['mr', 'en'].includes(l), ...c, ok: !c.sizeMismatch && c.pct <= 0.1 && c.maxCluster <= 64 });
}

// Level 3: A5 PDF at 300 dpi; per named section, ink bbox in the PDF vs ink bbox in the print-shell
// layout (print media, content-box width), compared in pt (±1 pt). Page-1 sections.
const MM = 72 / 25.4, PT_PER_PX = 0.75, DPI = 300;
for (const fx of Object.values(FIXTURES)) for (const l of fx.locales) {
  const html = printShell({ idoc: fx, locale: l, surface: 'a5' });
  const pdf = path.join(OUT, `a5-${fx.id}-${l}.pdf`); fs.writeFileSync(pdf, await render(browser, html, 'a5', { getAsset }));
  execFileSync(PDFTOPPM, ['-r', String(DPI), '-png', '-f', '1', '-l', '1', '-singlefile', pdf, pdf.replace('.pdf', '')]);
  const raster = PNG.sync.read(fs.readFileSync(pdf.replace('.pdf', '.png')));
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await pagePrep(page);
  const contentPx = Math.round((148 - 28) * MM / PT_PER_PX);
  await page.setViewport({ width: contentPx, height: 2000, deviceScaleFactor: DPI / 96 });
  await page.emulateMediaType('print');
  await page.setRequestInterception(true);
  page.on('request', async (q) => { const u = q.url(); if (u.startsWith('data:')) return q.continue(); if (u.startsWith('https://assets.invalid/')) { const a = await getAsset(u.split('/').pop()); return q.respond({ status: 200, contentType: a.contentType, body: a.body }); } return q.abort(); });
  await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(async () => { await document.fonts.ready; });
  const pageH = (210 - 32) * MM / PT_PER_PX;
  const rects = await page.evaluate((maxY) => [...document.querySelectorAll('[data-section]')].map((e) => { const r = e.getBoundingClientRect(); return { name: e.getAttribute('data-section'), x: r.x, y: r.y, w: r.width, h: r.height }; }).filter((r) => r.y + r.h <= maxY), pageH);
  const shot = PNG.sync.read(Buffer.from(await page.screenshot({ fullPage: true, type: 'png' })));
  await ctx.close();
  const s = DPI / 96; const offX = 14 * MM, offY = 16 * MM; // page margins in pt
  const rows = [];
  // Ink bbox in absolute image coordinates (crop() clamps at the image edge, so add the real origin).
  const absInk = (img, x, y, w, h) => { const X = Math.max(0, Math.round(x)), Y = Math.max(0, Math.round(y)); const b = bbox(inkMask(crop(img, x, y, w - (X - x), h - (Y - y)))); return b && { x0: b.x0 + X, y0: b.y0 + Y, x1: b.x1 + X, y1: b.y1 + Y }; };
  for (const r of rects) {
    const pad = 4; // px of slack around the element box when searching for ink
    const layoutInk = absInk(shot, (r.x - pad) * s, (r.y - pad) * s, (r.w + 2 * pad) * s, (r.h + 2 * pad) * s);
    const toPdfPx = (v) => (v * PT_PER_PX) * DPI / 72;
    const pdfInk = absInk(raster, toPdfPx(r.x - pad) + offX * DPI / 72, toPdfPx(r.y - pad) + offY * DPI / 72, toPdfPx(r.w + 2 * pad), toPdfPx(r.h + 2 * pad));
    if (!layoutInk || !pdfInk) { rows.push({ name: r.name, skipped: 'no ink' }); continue; }
    const lpt = (v) => (v / s) * PT_PER_PX, ppt = (v) => v * 72 / DPI;
    // layout coordinates are content-box relative; PDF coordinates include the page margins
    const lx = (v) => lpt(v) + offX, ly = (v) => lpt(v) + offY;
    const d = ['x0', 'y0', 'x1', 'y1'].map((k) => +(ppt(pdfInk[k]) - (k[0] === 'x' ? lx : ly)(layoutInk[k])).toFixed(2));
    rows.push({ name: r.name, deltaPt: d, ok: d.every((v) => Math.abs(v) <= 1) });
  }
  const checked = rows.filter((r) => !r.skipped);
  R.level3.push({ rows, fx: fx.id, l, mandatory: ['mr', 'en'].includes(l), sections: checked.length, worstPt: Math.max(...checked.flatMap((r) => r.deltaPt.map(Math.abs))), failing: checked.filter((r) => !r.ok).map((r) => r.name), ok: checked.length > 0 && checked.every((r) => r.ok) });
}
await browser.close(); srv.kill();
fs.writeFileSync(path.join(ROOT, 'report/data/m4-parity.json'), JSON.stringify(R, null, 1));
console.log('calibration (identical runs):', JSON.stringify(R.calibration.map((c) => c.pct ?? c)));
console.log('env: foreign fonts', JSON.stringify(R.env.filter((e) => !e.ok).map((e) => e.slug + ':' + e.foreign)), 'fonts seen', JSON.stringify([...new Set(R.env.flatMap((e) => [...e.webFonts, ...e.printFonts]))]));
console.log('level2:', R.level2.map((r) => `${r.slug}${r.mandatory ? '*' : ''} ${r.ok ? 'PASS' : 'FAIL'} ${r.pct ?? JSON.stringify(r.sizeMismatch)}% c${r.maxCluster ?? ''}`).join(' | '));
console.log('level3:', R.level3.map((r) => `${r.fx}-${r.l}${r.mandatory ? '*' : ''} ${r.ok ? 'PASS' : 'FAIL'} worst ${r.worstPt}pt n=${r.sections} ${r.failing.join(',')}`).join(' | '));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
// Mandatory locales (mr, en) must pass levels 2 and 3; hi/gu are informational, as in the criterion.
R.ok = R.calibration.every((c) => c.pct === 0) && R.env.every((r) => r.ok)
  && R.level2.filter((r) => r.mandatory).every((r) => r.ok) && R.level3.filter((r) => r.mandatory).every((r) => r.ok);
console.log('ok', R.ok);
process.exitCode = R.ok ? 0 : 1;
