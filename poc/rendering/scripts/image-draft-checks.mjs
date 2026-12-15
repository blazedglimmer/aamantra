// I1 (PNG), I2 file checks (OG), and D1–D4 (draft path & isolation), local Chromium.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs'; import pixelmatch from 'pixelmatch';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { launchLocal, render, PRESETS } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
import { PDFTOPPM } from '../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const OUT = path.join(ROOT, 'out/id-checks'); fs.mkdirSync(OUT, { recursive: true });
ensureAssets();
const browser = await launchLocal();
const R = { I1: [], I2: [], D1: [], D2: [], D3: [], D4: [] };

// ---- I1 / I2 file properties
const jpegSize = (b) => { for (let i = 2; i < b.length;) { if (b[i] !== 0xff) return null; const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; } return null; };
for (const fx of Object.values(FIXTURES)) for (const l of fx.locales) {
  for (const s of ['story', 'portrait']) {
    const b = await render(browser, printShell({ idoc: fx, locale: l, surface: s }), s, { getAsset });
    const p = PNG.sync.read(b); const want = [PRESETS[s].width * 2, PRESETS[s].height * 2];
    // Chromium screenshots carry no embedded ICC profile; pixels are sRGB because of --force-color-profile=srgb.
    const chunks = []; for (let i = 8; i < b.length;) { const len = b.readUInt32BE(i); chunks.push(b.toString('latin1', i + 4, i + 8)); i += 12 + len; }
    R.I1.push({ fx: fx.id, l, s, dims: [p.width, p.height], dimsOk: p.width === want[0] && p.height === want[1], bytes: b.length, sizeOk: s !== 'story' || b.length <= 1.5 * 1024 * 1024, colourChunks: chunks.filter((c) => ['sRGB', 'iCCP', 'gAMA', 'cHRM'].includes(c)) });
    if (fx.id === 'F1') fs.writeFileSync(path.join(OUT, `${fx.id}-${l}-${s}.png`), b);
  }
  if (fx.id === 'F1') {
    const b = await render(browser, printShell({ idoc: fx, locale: l, surface: 'og' }), 'og', { getAsset });
    const d = jpegSize(b); fs.writeFileSync(path.join(OUT, `F1-${l}-og.jpg`), b);
    R.I2.push({ l, dims: d, dimsOk: d?.[0] === 1200 && d?.[1] === 630, bytes: b.length, sizeOk: b.length <= 250 * 1024 });
  }
}

// ---- D1: setContent path vs URL path (same print shell served over local HTTP), compared after rasterising.
let served = '';
const srv = http.createServer((req, res) => { if (req.url === '/doc') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(served); } else { res.statusCode = 404; res.end(); } });
await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(undefined))); const port = /** @type {import('node:net').AddressInfo} */ (srv.address()).port;
async function renderUrl(html, presetName) {
  served = html; const preset = PRESETS[presetName]; const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  await page.setJavaScriptEnabled(false); await page.setViewport({ width: preset.width, height: preset.height, deviceScaleFactor: preset.dpr ?? 1 });
  await page.setRequestInterception(true);
  page.on('request', async (q) => { const u = q.url(); if (u.startsWith('data:') || u.startsWith(`http://127.0.0.1:${port}/`)) return q.continue(); if (u.startsWith('https://assets.invalid/')) { const a = await getAsset(u.split('/').pop()); return q.respond({ status: 200, contentType: a.contentType, body: a.body }); } return q.abort(); });
  await page.goto(`http://127.0.0.1:${port}/doc`, { waitUntil: 'load' }); await page.evaluate(async () => { await document.fonts.ready; });
  const out = Buffer.from(preset.kind === 'pdf' ? await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }) : await page.screenshot({ type: 'png' }));
  await ctx.close(); return out;
}
const rasterPdf = (buf, tag) => { const f = path.join(OUT, `${tag}.pdf`); fs.writeFileSync(f, buf); execFileSync(PDFTOPPM, ['-r', '100', '-png', f, path.join(OUT, tag)]); return fs.readdirSync(OUT).filter((x) => x.startsWith(tag + '-') && x.endsWith('.png')).sort().map((x) => PNG.sync.read(fs.readFileSync(path.join(OUT, x)))); };
const diffPx = (a, b) => (a.width !== b.width || a.height !== b.height ? Infinity : pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 }));
for (const fx of Object.values(FIXTURES)) for (const l of ['mr', 'en']) {
  for (const s of ['a5', 'story']) {
    const html = printShell({ idoc: fx, locale: l, surface: s });
    const A = await render(browser, html, s, { getAsset }); const B = await renderUrl(html, s);
    let pagesA, pagesB;
    if (s === 'a5') { pagesA = rasterPdf(A, `d1a-${fx.id}-${l}`); pagesB = rasterPdf(B, `d1b-${fx.id}-${l}`); } else { pagesA = [PNG.sync.read(A)]; pagesB = [PNG.sync.read(B)]; }
    const diffs = pagesA.map((p, i) => (pagesB[i] ? diffPx(p, pagesB[i]) : Infinity));
    R.D1.push({ fx: fx.id, l, s, pages: [pagesA.length, pagesB.length], differingPixels: diffs, ok: pagesA.length === pagesB.length && diffs.every((d) => d === 0) });
  }
}
srv.close();

// ---- D2: interception — private image fulfilled; external fetch attempts produce no network request.
const hits = []; const trap = http.createServer((req, res) => { hits.push(req.url); res.end('x'); }); await new Promise((r) => trap.listen(0, '127.0.0.1', () => r(undefined)));
const ext = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (trap.address()).port}`;
const hostile = printShell({ idoc: FIXTURES.F1, locale: 'mr', surface: 'a5' }).replace('</body>',
  `<img src="${ext}/img.png"><link rel="stylesheet" href="${ext}/x.css"><iframe src="${ext}/frame"></iframe><img src="https://example.com/a.png"><video poster="${ext}/p.png"></video><style>.x{background:url(${ext}/bg.png)}</style><div class="x">x</div><script>fetch("${ext}/js")</script></body>`);
const log = []; await render(browser, hostile, 'a5', { getAsset, log });
await new Promise((r) => setTimeout(r, 500)); trap.close();
R.D2.push({ fulfilledPrivate: log.filter((l) => l.action === 'fulfilled').length, blocked: log.filter((l) => l.action === 'blocked').map((l) => l.url), externalRequestsReceived: hits, ok: hits.length === 0 && log.some((l) => l.action === 'fulfilled') });

// ---- D3: compositions render correctly with JS disabled (they contain no scripts); compare JS on vs off.
for (const fx of Object.values(FIXTURES)) {
  const html = printShell({ idoc: fx, locale: 'mr', surface: 'story' });
  const off = PNG.sync.read(await render(browser, html, 'story', { getAsset, js: false })); const on = PNG.sync.read(await render(browser, html, 'story', { getAsset, js: true }));
  R.D3.push({ fx: fx.id, differingPixels: diffPx(off, on), ok: diffPx(off, on) === 0 });
}

// ---- D4: no cookie/credential reaches the page: fresh context, then inspect from inside the page.
{
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  await page.setContent(printShell({ idoc: FIXTURES.F1, locale: 'en', surface: 'a5' }));
  const seen = await page.evaluate(() => { const probe = (f) => { try { return f(); } catch (e) { return 'denied: ' + e.name; } }; return { cookie: probe(() => document.cookie), localStorage: probe(() => localStorage.length), sessionStorage: probe(() => sessionStorage.length), origin: location.origin, href: location.href }; });
  const cookies = await browser.cookies?.().catch?.(() => null) ?? null;
  const html = printShell({ idoc: FIXTURES.F1, locale: 'en', surface: 'a5' });
  const secretsInHtml = /(token|secret|authorization|bearer|BLOB_READ_WRITE|DATABASE_URL)/i.test(html);
  R.D4.push({ ...seen, browserCookies: cookies?.length ?? 'n/a', secretsInHtml, ok: [seen.cookie, seen.localStorage, seen.sessionStorage].every((v) => v === '' || v === 0 || String(v).startsWith('denied')) && !secretsInHtml });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'report/data/image-draft-checks.json'), JSON.stringify(R, null, 1));
const okc = (a, k = 'ok') => `${a.filter((r) => r[k]).length}/${a.length}`;
console.log('I1 dims', okc(R.I1, 'dimsOk'), 'story<=1.5MB', okc(R.I1, 'sizeOk'), 'max bytes', Math.max(...R.I1.map((r) => r.bytes)), 'colour chunks', JSON.stringify([...new Set(R.I1.map((r) => r.colourChunks.join('+')))]));
console.log('I2 OG dims', okc(R.I2, 'dimsOk'), '<=250KB', okc(R.I2, 'sizeOk'), 'bytes', R.I2.map((r) => r.bytes).join(','));
console.log('D1', okc(R.D1), JSON.stringify(R.D1.filter((r) => !r.ok)));
console.log('D2', JSON.stringify(R.D2[0]));
console.log('D3', okc(R.D3)); console.log('D4', JSON.stringify(R.D4[0]));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
R.ok = R.I1.every((r) => r.dimsOk && r.sizeOk) && R.I2.every((r) => r.dimsOk && r.sizeOk)
  && ['D1', 'D2', 'D3', 'D4'].every((k) => R[k].length > 0 && R[k].every((r) => r.ok));
console.log('ok', R.ok);
process.exitCode = R.ok ? 0 : 1;
