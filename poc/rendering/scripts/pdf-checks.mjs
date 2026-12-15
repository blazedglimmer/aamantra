// Groups P (P1, P3, P4) and X (X1) on the print-shell PDFs (local Chromium; preliminary).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { launchLocal, render } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
import { FACES, faceFile } from '../src/styles.mjs';
import { coverage } from '../src/fonts.mjs';
import { PDFFONTS, PDFTOPPM, PDFTOTEXT, PDFINFO } from '../src/tools.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const OUT = path.join(ROOT, 'out/pdf-checks'); fs.mkdirSync(OUT, { recursive: true });
const sh = (cmd, args) => execFileSync(cmd, args, { maxBuffer: 1 << 28 }).toString();
ensureAssets();
const BOX = { a5: [419.53, 595.28], a4: [595.28, 841.89] };
const SAFE_MM = 6, DPI = 150, px = (mm) => Math.round((mm / 25.4) * DPI);

// Visible source strings of a fixture/locale/surface, in order (for X1).
function sourceStrings(fx, l) {
  const t = (v) => v[l]; const s = [t(fx.invocation), t(fx.title), t(fx.bride), t(fx.brideParents), '&', t(fx.groom), t(fx.groomParents), t(fx.message)];
  for (const e of fx.events) s.push(t(e.name), `${t(e.date)} · ${t(e.time)}`, t(e.venue));
  if (fx.family.length) { s.push(t(fx.familyTitle)); fx.family.forEach((f) => s.push(t(f))); }
  s.push(t(fx.rsvp)); return s.map((x) => x.normalize('NFC'));
}
function lev(a, b) { a = [...a]; b = [...b]; let prev = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[b.length]; }
const squash = (s) => s.normalize('NFC').replace(/\s+/g, '');

const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
async function pdfjsText(file) {
  const task = pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: false, disableFontFace: true, verbosity: 0 }); const doc = await task.promise;
  let out = ''; for (let i = 1; i <= doc.numPages; i++) { const c = await (await doc.getPage(i)).getTextContent(); out += c.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join('') + '\n'; }
  await task.destroy(); return out;
}

const browser = await launchLocal();
const results = { P1: [], P1cmap: [], P3: [], P4: [], X1: [] };
for (const fx of Object.values(FIXTURES)) for (const l of fx.locales) for (const s of ['a5', 'a4']) {
  const html = printShell({ idoc: fx, locale: l, surface: s });
  const file = path.join(OUT, `${fx.id}-${l}-${s}.pdf`);
  fs.writeFileSync(file, await render(browser, html, s, { getAsset }));
  // P1: fonts embedded + subset, no Type 3.
  const fonts = sh(PDFFONTS, [file]).split('\n').slice(2).filter(Boolean).map((r) => { const c = r.trim().split(/\s+/); const n = c.length; return { name: c[0], type: c.slice(1, n - 5).join(' '), emb: c[n - 5], sub: c[n - 4] }; });
  const p1bad = fonts.filter((f) => f.emb !== 'yes' || f.sub !== 'yes' || /Type 3/.test(f.type));
  results.P1.push({ fx: fx.id, l, s, fonts: fonts.length, names: [...new Set(fonts.map((f) => f.name.replace(/^[A-Z]{6}\+/, '')))], bad: p1bad, ok: fonts.length > 0 && !p1bad.length });
  // P3: page box ±0.1 pt; empty 6 mm safe zone (raster check at 150 dpi).
  const info = sh(PDFINFO, ['-box', '-f', '1', '-l', '99', file]);
  const boxes = [...info.matchAll(/Page\s+\d+ MediaBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/g)].map((m) => [+m[3] - +m[1], +m[4] - +m[2]]);
  const pages = +info.match(/Pages:\s+(\d+)/)[1];
  const boxOk = boxes.every(([w, h]) => Math.abs(w - BOX[s][0]) <= 0.1 && Math.abs(h - BOX[s][1]) <= 0.1);
  sh(PDFTOPPM, ['-r', String(DPI), '-png', file, path.join(OUT, `r-${fx.id}-${l}-${s}`)]);
  let safeBad = 0;
  for (const f of fs.readdirSync(OUT).filter((f) => f.startsWith(`r-${fx.id}-${l}-${s}-`))) {
    const p = PNG.sync.read(fs.readFileSync(path.join(OUT, f))); const m = px(SAFE_MM);
    const bg = [p.data[0], p.data[1], p.data[2]];
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (x < m || y < m || x >= p.width - m || y >= p.height - m) { const i = (y * p.width + x) * 4; if (Math.abs(p.data[i] - bg[0]) + Math.abs(p.data[i + 1] - bg[1]) + Math.abs(p.data[i + 2] - bg[2]) > 24) safeBad++; }
    fs.unlinkSync(path.join(OUT, f));
  }
  results.P3.push({ fx: fx.id, l, s, pages, box: boxes[0]?.map((v) => +v.toFixed(2)), boxOk, safeZoneInkPixels: safeBad, ok: boxOk && safeBad === 0 });
  // P1 (cmap): every code point of the source covered by the intended font for that locale.
  const want = [...new Set(FACES.filter(([fam]) => fam.endsWith('-' + l)).map(([, id]) => id))];
  const text = sourceStrings(fx, l).join('');
  const uncovered = [...new Set([...text].map((c) => c.codePointAt(0)))].filter((u) => u > 0x20 && ![0x200c, 0x200d].includes(u) && !want.some((id) => coverage({ id: 'f-' + id, file: faceFile(id) }).has(u)));
  results.P1cmap.push({ fx: fx.id, l, s, uncovered: uncovered.map((u) => 'U+' + u.toString(16).toUpperCase()), note: uncovered.length ? 'falls back to Body-en/Disp-en (our font) — check' : '' });
  // X1: extraction vs NFC source.
  const src = sourceStrings(fx, l);
  for (const [tool, txt] of [['pdftotext', sh(PDFTOTEXT, ['-enc', 'UTF-8', file, '-'])], ['pdf.js', await pdfjsText(file)]]) {
    const sq = squash(txt); const exact = src.filter((x) => sq.includes(squash(x))).length;
    const all = squash(src.join('')); const cer = lev(all, sq.slice(0, all.length * 1.3)) / all.length;
    // X1 (PO decision 14 Dec 2026): pdftotext is the primary, ActualText-aware tool, with a PoC fixture target of
    // exact-match rate 1.000 and CER 0. pdf.js is recorded separately as viewer compatibility: it ignores
    // /ActualText, which is not a defect in the generated PDF.
    const role = tool === 'pdftotext' ? 'primary' : 'viewer-compatibility';
    const er = +(exact / src.length).toFixed(3), c = +cer.toFixed(4);
    results.X1.push({ fx: fx.id, l, s, tool, role, exactRate: er, cer: c, ...(role === 'primary' ? { targetMet: er === 1 && c === 0 } : {}) });
  }
}
// P4: deterministic page breaks — 10 runs per fixture (Marathi A5 and A4): same page count and per-page text.
for (const fx of Object.values(FIXTURES)) for (const s of ['a5', 'a4']) {
  const sigs = new Set();
  for (let i = 0; i < 10; i++) {
    const f = path.join(OUT, `det.pdf`); fs.writeFileSync(f, await render(browser, printShell({ idoc: fx, locale: 'mr', surface: s }), s, { getAsset }));
    sigs.add(sh(PDFTOTEXT, ['-enc', 'UTF-8', f, '-']).split('\f').map(squash).join('|'));
  }
  results.P4.push({ fx: fx.id, s, runs: 10, distinctLayouts: sigs.size, ok: sigs.size === 1 });
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'report/data/pdf-checks.json'), JSON.stringify(results, null, 1));
const okc = (a) => `${a.filter((r) => r.ok).length}/${a.length}`;
console.log('P1 fonts embedded+subset, no Type3:', okc(results.P1), 'fonts seen:', [...new Set(results.P1.flatMap((r) => r.names))].join(', '));
console.log('P1 cmap uncovered:', results.P1cmap.filter((r) => r.uncovered.length).map((r) => `${r.fx}/${r.l}:${r.uncovered.join(' ')}`).filter((v, i, a) => a.indexOf(v) === i).join(' ; ') || 'none');
console.log('P3 box ok:', results.P3.filter((r) => r.boxOk).length + '/' + results.P3.length, 'safe-zone clean:', results.P3.filter((r) => !r.safeZoneInkPixels).length + '/' + results.P3.length, 'boxes:', [...new Set(results.P3.map((r) => r.s + '=' + r.box.join('x')))].join(' '));
console.log('P4 deterministic:', okc(results.P4));
const agg = {}; for (const r of results.X1) { const k = `${r.l} ${r.tool}`; (agg[k] ??= []).push(r); }
const prim = results.X1.filter((r) => r.role === 'primary');
console.log('X1 primary target (pdftotext: exact 1.000, CER 0):', `${prim.filter((r) => r.targetMet).length}/${prim.length}`, JSON.stringify(prim.filter((r) => !r.targetMet).map((r) => `${r.fx}-${r.l}-${r.s}:${r.exactRate}/${r.cer}`)));
for (const [k, v] of Object.entries(agg)) console.log('X1', k.padEnd(14), k.endsWith('pdf.js') ? '(viewer compatibility)' : '(primary)', 'exact', (v.reduce((a, r) => a + r.exactRate, 0) / v.length).toFixed(3), 'CER', (v.reduce((a, r) => a + r.cer, 0) / v.length).toFixed(4));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
// P3 (page box, ±0.1 pt) currently FAILS by PO decision, so this script exits 1 until P3 is resolved.
const ok = { P1: results.P1.every((r) => r.ok) && results.P1cmap.every((r) => !r.uncovered?.length), P3: results.P3.every((r) => r.ok), P4: results.P4.every((r) => r.ok), X1: results.X1.filter((r) => r.role === 'primary').every((r) => r.targetMet) };
console.log('ok', JSON.stringify(ok));
process.exitCode = Object.values(ok).every(Boolean) ? 0 : 1;
