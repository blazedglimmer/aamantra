// X1 diagnosis: why pdftotext recovers Marathi text exactly and pdf.js does not.
// Run from poc/rendering: node experiments/pdf-extraction/extraction-diagnosis.mjs
// For a controlled Chromium PDF (one Marathi cluster per line, two fonts) and the real F1-mr A5 fixture PDF:
//  - fonts: subtype, encoding, ToUnicode presence; ToUnicode entries that map one glyph to several code points;
//  - content stream walked in drawing order: glyph codes, /ActualText marked-content spans;
//  - extractions compared with the NFC source: pdftotext, pdftotext -raw, pdf.js getTextContent (default and
//    includeMarkedContent), and two reconstructions: "ToUnicode only" (glyphs in drawing order through the CMap)
//    and "ActualText-aware" (ActualText replaces the glyphs it spans).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
import { launchLocal } from '../../src/renderer.mjs';
import { FONTS, fontDataUri } from '../../src/fonts.mjs';
import { PDFTOTEXT, PDFFONTS } from '../../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.resolve(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const WORDS = ['श्री', 'कि', 'र्थ', 'क्ष', 'ज्ञ', 'शाळा', 'मुहूर्त', 'द्य', 'ट्र', 'कृपा', 'दुःख', 'श्री गणेशाय नमः', 'Wedding'];

// ---------- minimal PDF reader (Chromium/Skia output: plain object dictionaries, Flate streams)
function readPdf(buf) {
  const s = buf.toString('latin1'); const objs = new Map(); const re = /(\d+) 0 obj\s*/g; let m;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length; const end = s.indexOf('endobj', start); const body = s.slice(start, end);
    const si = body.indexOf('stream'); let dict = body, data = null;
    if (si >= 0 && /^stream\r?\n/.test(body.slice(si))) { dict = body.slice(0, si); const ds = start + si + body.slice(si).match(/^stream\r?\n/)[0].length; const de = s.indexOf('endstream', ds);
      const raw = buf.subarray(ds, de); data = /\/FlateDecode/.test(dict) ? (() => { try { return zlib.inflateSync(raw); } catch { return raw; } })() : raw; }
    objs.set(+m[1], { dict, data });
  }
  return objs;
}
const ref = (dict, key) => +(new RegExp(`/${key}\\s+(\\d+) 0 R`).exec(dict)?.[1] ?? NaN);
const hexToU16 = (h) => { let out = ''; for (let i = 0; i + 3 < h.length; i += 4) out += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return out; };
function parseCMap(txt) {
  const map = new Map();
  for (const blk of txt.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const e of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(parseInt(e[1], 16), hexToU16(e[2]));
  for (const blk of txt.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const e of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
    const a = parseInt(e[1], 16), b = parseInt(e[2], 16);
    if (e[4]) { const base = hexToU16(e[4]); for (let c = a; c <= b; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + (c - a))); }
    else { const arr = [...e[5].matchAll(/<([0-9A-Fa-f]+)>/g)].map((x) => hexToU16(x[1])); for (let c = a; c <= b; c++) map.set(c, arr[c - a]); }
  }
  return map;
}
function analyse(buf) {
  const objs = readPdf(buf); const fonts = {}; const pages = [...objs.values()].filter((o) => /\/Type\s*\/Page\b/.test(o.dict));
  const res = { fonts: [], oneToMany: 0, oneToManySamples: [], actualTextSpans: 0, glyphsInActualText: 0, glyphsTotal: 0, unmapped: 0, toUnicodeOnly: '', actualTextAware: '' };
  for (const pg of pages) {
    const resDict = (() => { const r = ref(pg.dict, 'Resources'); return Number.isNaN(r) ? pg.dict : objs.get(r).dict; })();
    const fontBlock = /\/Font\s*<<([^>]*)>>/.exec(resDict)?.[1] ?? '';
    for (const fm of fontBlock.matchAll(/\/(\w+)\s+(\d+) 0 R/g)) {
      const fd = objs.get(+fm[2]).dict; const tu = ref(fd, 'ToUnicode'); const cmap = Number.isNaN(tu) ? new Map() : parseCMap(objs.get(tu).data.toString('latin1'));
      const desc = ref(fd, 'DescendantFonts') || +(/\/DescendantFonts\s*\[\s*(\d+) 0 R/.exec(fd)?.[1]); const dd = objs.get(desc)?.dict ?? '';
      const base = /\/BaseFont\s*\/([^\s/]+)/.exec(fd)?.[1];
      fonts[fm[1]] = cmap;
      if (!res.fonts.find((f) => f.base === base)) {
        const multi = [...cmap.entries()].filter(([, v]) => [...v].length > 1);
        res.fonts.push({ name: fm[1], base, subtype: /\/Subtype\s*\/(\w+)/.exec(fd)?.[1], encoding: /\/Encoding\s*\/([\w-]+)/.exec(fd)?.[1], cidSubtype: /\/Subtype\s*\/(\w+)/.exec(dd)?.[1], toUnicode: !Number.isNaN(tu), cmapEntries: cmap.size, oneToMany: multi.length });
        res.oneToMany += multi.length; res.oneToManySamples.push(...multi.slice(0, 6).map(([g, v]) => `${g}→${v}`));
      }
    }
    const contents = (/\/Contents\s*\[([^\]]*)\]/.exec(pg.dict)?.[1] ?? /\/Contents\s+(\d+ 0 R)/.exec(pg.dict)?.[1] ?? '').match(/\d+(?= 0 R)/g) ?? [];
    for (const c of contents) {
      const cs = objs.get(+c).data.toString('latin1'); let font = null; const atStack = [];
      // tokens: names, hex strings, arrays, operators
      for (const t of cs.matchAll(/\/(\w+)\s+[\d.]+\s+Tf|<<\s*\/ActualText\s*(<[0-9A-Fa-f]*>|\((?:\\.|[^\\)])*\))\s*>>\s*BDC|\/\w+\s*(?:<<[^>]*>>|\/\w+)?\s*BDC|\bBMC\b|\bEMC\b|\[((?:[^\]])*)\]\s*TJ|<([0-9A-Fa-f]*)>\s*Tj/g)) {
        if (t[1]) { font = t[1]; continue; }
        if (t[0].includes('/ActualText')) { const v = t[2]; const txt = v.startsWith('<') ? hexToU16(v.slice(1, -1)).replace(/^﻿/, '') : v.slice(1, -1); atStack.push({ txt, glyphs: 0 }); res.actualTextSpans++; continue; }
        if (/BDC$|^BMC$/.test(t[0])) { atStack.push(null); continue; }
        if (t[0] === 'EMC') { const top = atStack.pop(); if (top) { res.actualTextAware += top.txt; res.glyphsInActualText += top.glyphs; } continue; }
        const hexes = t[3] !== undefined ? [...t[3].matchAll(/<([0-9A-Fa-f]*)>/g)].map((x) => x[1]) : [t[4]];
        const inAT = atStack.find((x) => x);
        for (const h of hexes) for (let i = 0; i + 3 < h.length; i += 4) { const g = parseInt(h.slice(i, i + 4), 16); const u = fonts[font]?.get(g); res.glyphsTotal++; if (u === undefined) res.unmapped++; res.toUnicodeOnly += u ?? '�'; if (inAT) inAT.glyphs++; else res.actualTextAware += u ?? '�'; }
      }
    }
  }
  return res;
}
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
async function pdfjsText(file, opts = {}) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: false, disableFontFace: true, verbosity: 0 }).promise; let out = '';
  for (let i = 1; i <= doc.numPages; i++) { const c = await (await doc.getPage(i)).getTextContent(opts); out += c.items.filter((it) => 'str' in it).map((it) => it.str + (it.hasEOL ? '\n' : '')).join('') + '\n'; }
  return out;
}
const squash = (s) => s.normalize('NFC').replace(/\s+/g, '').replace(/�/g, '?');
const verdict = (text, words) => { const t = squash(text); const found = words.filter((w) => t.includes(squash(w))); return { found: `${found.length}/${words.length}`, missing: words.filter((w) => !t.includes(squash(w))) }; };

// ---------- controlled PDF: one cluster per line, Mukta and Tiro Devanagari Marathi
const browser = await launchLocal(); const page = await browser.newPage(); const R = { pdfjsVersion: pdfjs.version, cases: {} };
for (const fid of ['mukta', 'tiro-mr']) {
  const f = FONTS.find((x) => x.id === fid);
  await page.setContent(`<!doctype html><html lang="mr"><meta charset="utf-8"><style>@font-face{font-family:T;src:url(${fontDataUri(f)})}@page{size:148mm 210mm;margin:12mm}body{font:18pt T}p{margin:0 0 6pt}</style>${WORDS.map((w) => `<p>${w}</p>`).join('')}`);
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(OUT, `controlled-${fid}.pdf`); fs.writeFileSync(file, Buffer.from(await page.pdf({ preferCSSPageSize: true, tagged: true })));
  R.cases[`controlled ${fid}`] = { file, words: WORDS };
}
await browser.close();
R.cases['fixture F1-mr A5'] = { file: path.join(ROOT, 'out/pdf-checks/F1-mr-a5.pdf'), words: null };

for (const [name, c] of Object.entries(R.cases)) {
  const a = analyse(fs.readFileSync(c.file));
  const ex = { pdftotext: execFileSync(PDFTOTEXT, ['-enc', 'UTF-8', c.file, '-']).toString(), 'pdftotext -raw': execFileSync(PDFTOTEXT, ['-raw', '-enc', 'UTF-8', c.file, '-']).toString(),
    'pdf.js': await pdfjsText(c.file), 'pdf.js includeMarkedContent': await pdfjsText(c.file, { includeMarkedContent: true }), 'ToUnicode only (drawing order)': a.toUnicodeOnly, 'ActualText-aware': a.actualTextAware };
  const words = c.words ?? ex.pdftotext.split(/\s+/).filter((w) => /[ऀ-ॿ]/.test(w)); // fixture: Devanagari words pdftotext found
  c.structure = { fonts: a.fonts, oneToManyEntries: a.oneToMany, oneToManySamples: a.oneToManySamples.slice(0, 8), actualTextSpans: a.actualTextSpans, glyphs: a.glyphsTotal, glyphsCoveredByActualText: a.glyphsInActualText, unmappedGlyphs: a.unmapped, pdffonts: execFileSync(PDFFONTS, [c.file]).toString().trim().split('\n').slice(2).map((l) => l.replace(/\s+/g, ' ')) };
  c.extraction = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, verdict(v, words)]));
  if (c.words) c.samples = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, v.replace(/\s+/g, ' ').trim().slice(0, 140)]));
}
fs.writeFileSync(path.join(OUT, 'extraction-diagnosis.json'), JSON.stringify(R, null, 1));
for (const [name, c] of Object.entries(R.cases)) {
  console.log(`\n== ${name}`); console.log(JSON.stringify(c.structure, null, 1));
  console.table(Object.fromEntries(Object.entries(c.extraction).map(([k, v]) => [k, { found: v.found, missing: v.missing.slice(0, 6).join(' ') }])));
  if (c.samples) for (const [k, v] of Object.entries(c.samples)) console.log(k.padEnd(32), v);
}
console.log('pdf.js', R.pdfjsVersion);
