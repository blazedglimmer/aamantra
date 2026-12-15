// Group V1/V2 (local, preliminary): every corpus string × every candidate font of its script.
// Chromium text vs the HarfBuzz reference (hb-vector SVG outlines), both rasterised by the same Chromium.
// Usage: node scripts/v1-shaping.mjs [fontId ...]
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import { PNG } from 'pngjs';
import { FONTS, fontPath, fontDataUri, missing } from '../src/fonts.mjs';
import { launch } from '../src/browser.mjs';
import { crop, compareWords, sideBySide } from '../src/compare.mjs';
import { HB_VECTOR, HB_SHAPE } from '../src/tools.mjs';
import { refSvg } from '../src/hbref.mjs';
import { fontBytes } from '../src/fonts.mjs';

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'corpus/corpus.json'), 'utf8')).strings;
const OUT = path.join(ROOT, 'out/v1'); fs.mkdirSync(OUT, { recursive: true });
const SIZE = 64;
const only = process.argv.slice(2);

async function pool(items, n, fn) { const res = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k], k); } })); return res; }
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 4200, height: 1000 }, deviceScaleFactor: 1 });
/** @type {any[]} */ // rows are either compared (with ok) or not-covered (reported separately, as in V1)
const results = [];
for (const font of FONTS.filter((f) => !only.length || only.includes(f.id))) {
  const items = [];
  for (const s of corpus.filter((c) => font.langs.includes(c.lang))) {
    const miss = missing(font, s.text);
    if (miss.length) { results.push({ font: font.id, id: s.id, lang: s.lang, cat: s.cat, status: 'not-covered', missing: miss.map((u) => 'U+' + u.toString(16).toUpperCase().padStart(4, '0')) }); continue; }
    items.push(s);
  }
  // Reference SVGs + glyph sequences (hb-shape) for V2 triage.
  const refs = await pool(items, 8, async (s) => {
    const script = { mr: 'deva', hi: 'deva', gu: 'gujr', en: 'latn' }[s.lang];
    const args = [fontPath(font), s.text, `--font-size=${SIZE}`, `--language=${s.lang}`, `--script=${script}`, '--margin=8'];
    const svg = s.cat === 'mixed' ? refSvg(fontBytes(font), s.text, s.lang, script, SIZE) : (await run(HB_VECTOR, [...args, '-O', 'svg'], { maxBuffer: 1 << 26 })).stdout;
    const shape = (await run(HB_SHAPE, [fontPath(font), s.text, `--language=${s.lang}`, `--script=${script}`, '--no-glyph-names', '--no-positions', '--no-clusters'])).stdout.trim();
    return { svg, gids: shape.replace(/[[\]]/g, '').split('|').map(Number) };
  });
  for (let b = 0; b < items.length; b += 20) {
    const batch = items.slice(b, b + 20);
    const rows = batch.map((s, k) => `<div class="row"><div class="cell"><span id="c${k}" class="t" lang="${s.lang}">${esc(s.text)}</span></div><div class="cell"><img id="r${k}" src="data:image/svg+xml;base64,${Buffer.from(refs[b + k].svg).toString('base64')}"></div></div>`).join('');
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face{font-family:T;src:url(${fontDataUri(font)})}
      body{margin:0;background:#fff;color:#000}
      .row{display:flex;flex-direction:column;padding:10px}
      .cell{padding:40px;min-width:200px}
      .t{font-family:T;font-size:${SIZE}px;line-height:2;white-space:pre;font-kerning:normal;text-rendering:optimizeLegibility}
      img{display:block}
    </style></head><body>${rows}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
    const boxes = await page.evaluate((n) => Array.from({ length: n }, (_, k) => { const c = document.getElementById('c' + k).parentElement.getBoundingClientRect(); const r = document.getElementById('r' + k).getBoundingClientRect(); return { c: [c.x, c.y, c.width, c.height], r: [r.x, r.y, r.width, r.height] }; }), batch.length);
    const shot = PNG.sync.read(await page.screenshot({ fullPage: true }));
    batch.forEach((s, k) => {
      const a = crop(shot, ...boxes[k].c), r = crop(shot, ...boxes[k].r);
      const cmp = compareWords(a, r);
      const rec = { font: font.id, id: s.id, lang: s.lang, cat: s.cat, status: cmp.ok ? 'match' : 'flagged', ...cmp, refGlyphs: refs[b + k].gids.length };
      if (!cmp.ok) { const p = path.join(OUT, font.id); fs.mkdirSync(p, { recursive: true }); fs.writeFileSync(path.join(p, `${s.id}.png`), PNG.sync.write(sideBySide(a, r))); }
      results.push(rec);
    });
  }
  const mine = results.filter((r) => r.font === font.id);
  console.log(font.id.padEnd(26), 'match', mine.filter((r) => r.status === 'match').length, 'flagged', mine.filter((r) => r.status === 'flagged').length, 'not-covered', mine.filter((r) => r.status === 'not-covered').length);
}
await browser.close();
const file = path.join(ROOT, 'report/data', only.length ? `v1-${only.join('_')}.json` : 'v1-results.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify({ chromium: 'local', size: SIZE, results }, null, 1));
console.log('wrote', path.relative(ROOT, file));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
const failed = results.filter((r) => r.status !== 'not-covered' && !r.ok);
console.log('ok', !failed.length, failed.length ? JSON.stringify(failed.slice(0, 5).map((r) => [r.font, r.id, r.status])) : '');
process.exitCode = failed.length ? 1 : 0;
