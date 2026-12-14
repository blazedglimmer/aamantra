// Indic diagnosis: WHY do Satori (N1) and react-pdf (N2) fail Marathi, and does Chromium handle the same strings?
// Run from poc/rendering: node experiments/indic/shaping-diagnosis.mjs
// A. Glyph level (exact): react-pdf shapes with fontkit, called as @react-pdf/textkit does —
//    font.layout(text, features, undefined, undefined, 'ltr') (no script, no language). We compare its glyph IDs
//    and positions with HarfBuzz shaped as Marathi (mr), Hindi (hi) and with no language (default), and also run
//    fontkit WITH the Marathi language tag, to separate "engine cannot" from "language never passed".
// B. Raster level: Satori's output and Chromium's output (lang="mr", lang="hi", no lang) are each compared with the
//    three HarfBuzz references using the V1 word-level method (same Chromium rasterises everything).
import fs from 'node:fs'; import path from 'node:path';
import { PNG } from 'pngjs';
import * as hb from 'harfbuzzjs';
import * as fontkit from 'fontkit';
import satori from 'satori';
import { FONTS, fontBytes, fontDataUri, missing } from '../../src/fonts.mjs';
import { launch } from '../../src/browser.mjs';
import { compareWords } from '../../src/compare.mjs';
import { refSvg } from '../../src/hbref.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.resolve(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'corpus/corpus.json'), 'utf8')).strings;
const v3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'report/data/v3-results.json'), 'utf8')).results;
const SIZE = 64;
const SCRIPT = { mr: 'deva', hi: 'deva', gu: 'gujr' };
const PICK = [['mukta', ['mr', 'hi']], ['noto-sans-gu-static', ['gu']], ['tiro-mr', ['mr']]];

// HarfBuzz glyphs for a single-script string (the corpus strings tested in V3 exclude mixed-script ones).
function hbShape(bytes, text, script, lang) {
  const face = new hb.Face(new hb.Blob(bytes)); const font = new hb.Font(face); const buf = new hb.Buffer();
  buf.addText(text); buf.guessSegmentProperties(); buf.setScript(script); if (lang) buf.setLanguage(lang);
  hb.shape(font, buf); const info = buf.getGlyphInfos(), pos = buf.getGlyphPositions();
  return { ids: info.map((g) => g.codepoint), clusters: info.map((g) => g.cluster), pos: pos.map((p) => [p.xAdvance, p.xOffset, p.yOffset]) };
}
const fkCache = new Map();
function fkShape(bytes, id, text, script, language) {
  if (!fkCache.has(id)) fkCache.set(id, fontkit.create(bytes));
  const run = fkCache.get(id).layout(text, undefined, script, language, 'ltr');
  return { ids: run.glyphs.map((g) => g.id), pos: run.positions.map((p) => [p.xAdvance, p.xOffset, p.yOffset]) };
}
const same = (a, b) => a.length === b.length && a.every((v, i) => (Array.isArray(v) ? v.every((x, j) => Math.abs(x - b[i][j]) <= 1) : v === b[i]));
const cls = (r, refs) => { const ids = Object.entries(refs).filter(([, x]) => same(r.ids, x.ids)).map(([k]) => k); if (!ids.length) return 'glyphs match none'; const pos = ids.filter((k) => same(r.pos, refs[k].pos)); return pos.length ? `= ${pos.join('/')}` : `glyphs = ${ids.join('/')}, positions differ`; };
// Which source characters are rendered differently in mr vs hi (the Marathi locl/forms).
function diffChars(text, mr, hi) {
  const cps = [...text]; const set = new Set(); const byCluster = (s) => { const m = new Map(); s.ids.forEach((g, i) => { const c = s.clusters[i]; m.set(c, [...(m.get(c) ?? []), g]); }); return m; };
  const a = byCluster(mr), b = byCluster(hi); const starts = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y);
  const u16 = (i) => [...text.slice(0, i)].length; // cluster values are UTF-16 offsets
  for (let k = 0; k < starts.length; k++) { const c = starts[k]; if (JSON.stringify(a.get(c)) !== JSON.stringify(b.get(c))) { const end = starts[k + 1] ?? text.length; set.add(cps.slice(u16(c), u16(end)).join('')); } }
  return [...set];
}

const browser = await launch(); const page = await browser.newPage({ viewport: { width: 4200, height: 600 } });
const rasterSvg = async (svg) => { await page.setContent(`<body style="margin:0;background:#fff"><img id=i src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`); await page.waitForFunction(() => document.getElementById('i').complete); return PNG.sync.read(await page.locator('#i').screenshot()); };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fontCss = new Map();
const rasterChromium = async (font, text, lang) => {
  if (!fontCss.has(font.id)) fontCss.set(font.id, `@font-face{font-family:T;src:url(${fontDataUri(font)})}`);
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${fontCss.get(font.id)} body{margin:0;background:#fff} span{display:inline-block;padding:8px;font:${SIZE}px/1.6 T;color:#000;white-space:pre}</style></head><body><span id=t${lang ? ` lang="${lang}"` : ''}>${esc(text)}</span></body></html>`);
  await page.evaluate(() => document.fonts.ready); return PNG.sync.read(await page.locator('#t').screenshot());
};

const rows = [];
for (const [fid, langs] of PICK) {
  const font = FONTS.find((f) => f.id === fid); const bytes = fontBytes(font);
  for (const s of corpus.filter((c) => langs.includes(c.lang) && c.cat !== 'mixed' && !missing(font, c.text).length)) {
    const sc = SCRIPT[s.lang];
    const refs = { mr: hbShape(bytes, s.text, sc, 'mr'), hi: hbShape(bytes, s.text, sc, 'hi'), dflt: hbShape(bytes, s.text, sc, null) };
    const target = s.lang === 'gu' ? 'dflt' : s.lang; // Gujarati: no language-specific forms expected
    const fkPlain = fkShape(bytes, fid, s.text, undefined, undefined); // exactly as @react-pdf/textkit calls it
    const fkMar = s.lang === 'mr' ? fkShape(bytes, fid, s.text, undefined, 'MAR ') : null; // script auto-detected, as fontkit does by default
    const row = { font: fid, id: s.id, lang: s.lang, cat: s.cat, text: s.text, mrDiffersFromHi: !same(refs.mr.ids, refs.hi.ids), marathiForms: s.lang === 'mr' ? diffChars(s.text, refs.mr, refs.hi) : [],
      v3: v3.find((r) => r.font === fid && r.id === s.id) ?? null,
      reactPdfFontkit: cls(fkPlain, refs), fontkitWithMAR: fkMar ? cls(fkMar, refs) : null };
    // Raster comparisons (Mukta and Noto Gujarati only: those are the V3 fonts; Tiro is the glyph-level cross-check)
    if (fid !== 'tiro-mr') {
      const R = {}; for (const k of ['mr', 'hi', 'dflt']) R[k] = await rasterSvg(refSvg(bytes, s.text, k === 'dflt' ? '' : k, sc, SIZE));
      const match = (img) => { const ok = Object.keys(R).filter((k) => compareWords(img, R[k]).ok); return ok.length ? ok.join('/') : 'none'; };
      try { const svg = await satori({ type: 'div', props: { style: { display: 'flex', fontFamily: 'T', fontSize: SIZE, color: '#000', background: '#fff', padding: 8, whiteSpace: 'pre' }, children: s.text } }, { width: Math.max(400, s.text.length * 80), height: 160, fonts: [{ name: 'T', data: bytes, weight: 400, style: 'normal' }] });
        row.satoriMatches = match(await rasterSvg(svg)); } catch (e) { row.satoriMatches = 'error: ' + e.message.slice(0, 60); }
      row.chromiumLangMr = s.lang === 'gu' ? null : match(await rasterChromium(font, s.text, 'mr'));
      row.chromiumLangHi = s.lang === 'gu' ? null : match(await rasterChromium(font, s.text, 'hi'));
      row.chromiumNoLang = match(await rasterChromium(font, s.text, null));
      row.chromiumLangGu = s.lang === 'gu' ? match(await rasterChromium(font, s.text, 'gu')) : null;
      row.expected = target;
    }
    rows.push(row);
  }
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'shaping-diagnosis.json'), JSON.stringify(rows, null, 1));
// ---- summaries
const tally = (list, key) => list.reduce((m, r) => ((m[r[key]] = (m[r[key]] ?? 0) + 1), m), {});
for (const [fid, lang] of [['mukta', 'mr'], ['tiro-mr', 'mr'], ['mukta', 'hi'], ['noto-sans-gu-static', 'gu']]) {
  const L = rows.filter((r) => r.font === fid && r.lang === lang);
  console.log(`\n== ${fid} / ${lang}: ${L.length} strings; mr≠hi glyphs in ${L.filter((r) => r.mrDiffersFromHi).length}`);
  console.log(' react-pdf (fontkit, as called):', JSON.stringify(tally(L, 'reactPdfFontkit')));
  if (lang === 'mr') console.log(' fontkit with language MAR    :', JSON.stringify(tally(L, 'fontkitWithMAR')));
  if (fid !== 'tiro-mr') { console.log(' Satori raster matches        :', JSON.stringify(tally(L, 'satoriMatches')));
    for (const k of ['chromiumLangMr', 'chromiumLangHi', 'chromiumNoLang', 'chromiumLangGu']) if (L[0][k] !== null) console.log(` Chromium ${k.replace('chromium', '').padEnd(8)} matches   :`, JSON.stringify(tally(L, k))); }
}
const mr = rows.filter((r) => r.font === 'mukta' && r.lang === 'mr');
const forms = {}; for (const r of mr) for (const f of r.marathiForms) forms[f] = (forms[f] ?? 0) + 1;
console.log('\nMarathi-specific clusters (mr vs hi glyphs differ), Mukta:', JSON.stringify(forms));
console.log('V3-flagged Marathi strings NOT explained by "= hi" (Satori):', JSON.stringify(mr.filter((r) => r.v3?.n1 === 'flagged' && !/hi/.test(r.satoriMatches)).map((r) => ({ id: r.id, text: r.text, satori: r.satoriMatches }))));
console.log('V3-flagged Marathi strings NOT explained by "= hi" (react-pdf):', JSON.stringify(mr.filter((r) => r.v3?.n2 === 'flagged' && !/hi/.test(r.reactPdfFontkit)).map((r) => ({ id: r.id, text: r.text, fk: r.reactPdfFontkit }))));
const nonMr = rows.filter((r) => r.lang !== 'mr' && r.font !== 'tiro-mr' && ((r.v3?.n1 === 'flagged') || (r.v3?.n2 === 'flagged')));
console.log('Hindi/Gujarati V3 flags:', JSON.stringify(nonMr.map((r) => ({ id: r.id, lang: r.lang, cat: r.cat, text: r.text, n1: r.v3.n1, n2: r.v3.n2, satori: r.satoriMatches, fk: r.reactPdfFontkit }))));
