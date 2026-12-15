// Group V3: negative controls N1 (Satori, the engine behind next/og ImageResponse) and
// N2 (@react-pdf/renderer) must be DETECTED by the V1 method on Indic strings.
// Latin strings are included as a sanity baseline (they are expected to match).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import { PNG } from 'pngjs';
import satori from 'satori';
import React from 'react';
import { Document, Page, Text, Font, renderToBuffer } from '@react-pdf/renderer';
import { FONTS, fontPath, fontBytes, missing } from '../src/fonts.mjs';
import { launch } from '../src/browser.mjs';
import { compareWords, sideBySide } from '../src/compare.mjs';
import { refSvg } from '../src/hbref.mjs';
import { PDFTOPPM } from '../src/tools.mjs';
const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'corpus/corpus.json'), 'utf8')).strings;
const OUT = path.join(ROOT, 'out/v3'); fs.mkdirSync(OUT, { recursive: true });
const SIZE = 64;
const SCRIPT = { mr: 'deva', hi: 'deva', gu: 'gujr', en: 'latn' };
const pick = [['mukta', ['mr', 'hi']], ['noto-sans-gu-static', ['gu']], ['noto-sans-latin-static', ['en']]];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v3-'));
async function reactPdfPng(font, text) {
  Font.register({ family: 'T' + font.id, src: fontPath(font) });
  const doc = React.createElement(Document, null, React.createElement(Page, { size: [Math.max(400, text.length * 70), 200], style: { padding: 40, backgroundColor: '#fff' } },
    React.createElement(Text, { style: { fontFamily: 'T' + font.id, fontSize: SIZE } }, text)));
  const pdf = path.join(tmp, 'n2.pdf'); fs.writeFileSync(pdf, await renderToBuffer(doc));
  await run(PDFTOPPM, ['-r', '72', '-png', '-singlefile', pdf, path.join(tmp, 'n2')]);
  return PNG.sync.read(fs.readFileSync(path.join(tmp, 'n2.png')));
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 4200, height: 600 } });
async function rasterSvg(svg) {
  await page.setContent(`<body style="margin:0;background:#fff"><img id=i src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
  await page.waitForFunction(() => /** @type {HTMLImageElement} */ (document.getElementById('i')).complete);
  return PNG.sync.read(await page.locator('#i').screenshot());
}
const results = [];
for (const [fid, langs] of pick) {
  const font = FONTS.find((f) => f.id === fid);
  for (const s of corpus.filter((c) => langs.includes(c.lang) && c.cat !== 'mixed' && !missing(font, c.text).length)) {
    const ref = await rasterSvg(refSvg(fontBytes(font), s.text, s.lang, SCRIPT[s.lang], SIZE));
    const rec = { font: fid, id: s.id, lang: s.lang, cat: s.cat };
    try {
      const svg = await satori(/** @type {any} plain element object; satori is typed for React elements */ ({ type: 'div', props: { style: { display: 'flex', fontFamily: 'T', fontSize: SIZE, color: '#000', background: '#fff', padding: 8, whiteSpace: 'pre' }, children: s.text } }),
        { width: Math.max(400, s.text.length * 80), height: 160, fonts: [{ name: 'T', data: fontBytes(font), weight: 400, style: 'normal' }] });
      const img = await rasterSvg(svg); const c = compareWords(img, ref);
      rec.n1 = c.ok ? 'match' : 'flagged'; rec.n1detail = c.reason;
      if (!c.ok) fs.writeFileSync(path.join(OUT, `n1-${fid}-${s.id}.png`), PNG.sync.write(sideBySide(img, ref)));
    } catch (e) { rec.n1 = 'error'; rec.n1detail = String(e.message).slice(0, 120); }
    try {
      const img = await reactPdfPng(font, s.text); const c = compareWords(img, ref);
      rec.n2 = c.ok ? 'match' : 'flagged'; rec.n2detail = c.reason;
      if (!c.ok) fs.writeFileSync(path.join(OUT, `n2-${fid}-${s.id}.png`), PNG.sync.write(sideBySide(img, ref)));
    } catch (e) { rec.n2 = 'error'; rec.n2detail = String(e.message).slice(0, 120); }
    results.push(rec);
  }
}
await browser.close();
const sum = {};
for (const r of results) for (const k of ['n1', 'n2']) { const key = `${k}:${r.lang}`; sum[key] ??= { match: 0, flagged: 0, error: 0 }; sum[key][r[k]]++; }
console.table(sum);
fs.writeFileSync(path.join(ROOT, 'report/data/v3-results.json'), JSON.stringify({ summary: sum, results }, null, 1));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
// The negative controls must be DETECTED on Marathi (both engines flagged), with no errors anywhere.
const ok = sum['n1:mr'].flagged > 0 && sum['n2:mr'].flagged > 0 && Object.values(sum).every((v) => v.error === 0);
console.log('ok', ok);
process.exitCode = ok ? 0 : 1;
