// Font coverage for invitation-critical code points, and what Chromium falls back to when a font lacks one
// (the Hind Vadodara Gujarati-digit gap). Run from poc/rendering: node experiments/indic/coverage.mjs
import fs from 'node:fs'; import path from 'node:path';
import * as fontkit from 'fontkit';
import { FONTS, fontBytes, fontDataUri } from '../../src/fonts.mjs';
import { launch } from '../../src/browser.mjs';
const OUT = path.resolve(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SETS = {
  'Gujarati digits ૦–૯': range(0xae6, 0xaef), 'Devanagari digits ०–९': range(0x966, 0x96f), 'ASCII digits': range(0x30, 0x39),
  'Gujarati letters+signs (U+0A81–0AF1)': range(0xa81, 0xaf1), 'Devanagari (U+0900–097F)': range(0x900, 0x97f),
  'danda । ॥': [0x964, 0x965], 'rupee ₹': [0x20b9], 'ZWJ/ZWNJ': [0x200d, 0x200c], 'dotted circle ◌': [0x25cc], 'Gujarati abbreviation ૰': [0xaf0], 'Devanagari abbreviation ॰': [0x970],
  'Latin basic': range(0x20, 0x7e), 'en dash, quotes, ellipsis': [0x2013, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026],
};
// Assigned code points only (so "full coverage" means every assigned character in the range).
const assigned = (cp) => /\p{Assigned}/u.test(String.fromCodePoint(cp)) && !/\p{Cn}/u.test(String.fromCodePoint(cp));
const table = [];
for (const f of FONTS.filter((x) => !/-var$/.test(x.id))) {
  const fk = fontkit.create(fontBytes(f)); const has = new Set(fk.characterSet);
  const row = { font: f.id, langs: f.langs.join('+') };
  for (const [name, cps] of Object.entries(SETS)) { const a = cps.filter(assigned); const miss = a.filter((c) => !has.has(c)); row[name] = miss.length ? `missing ${miss.length}/${a.length}${miss.length <= 10 ? ': ' + miss.map((c) => String.fromCodePoint(c)).join(' ') : ''}` : 'all'; }
  table.push(row);
}
fs.writeFileSync(path.join(OUT, 'coverage.json'), JSON.stringify(table, null, 1));
for (const r of table) console.log(r.font.padEnd(24), Object.entries(r).slice(2).filter(([, v]) => v !== 'all').map(([k, v]) => `${k}: ${v}`).join(' | ') || 'all sets covered');

// What Chromium does with Gujarati digits in Hind Vadodara, with and without a fallback face in the stack.
const browser = await launch(); const page = await browser.newPage(); const cdp = await page.context().newCDPSession(page);
await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
const hv = FONTS.find((x) => x.id === 'hind-vadodara'), ns = FONTS.find((x) => x.id === 'noto-sans-gu-static');
const probe = async (stack) => {
  await page.setContent(`<!doctype html><meta charset=utf-8><style>@font-face{font-family:HV;src:url(${fontDataUri(hv)})}@font-face{font-family:NSG;src:url(${fontDataUri(ns)})}p{font:32px ${stack}}</style><p id=p lang=gu>તારીખ ૧૨/૦૫/૨૦૨૭</p>`);
  await page.evaluate(() => document.fonts.ready);
  const { root } = await cdp.send('DOM.getDocument'); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#p' });
  return (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.map((x) => `${x.familyName}${x.isCustomFont ? ' (web font)' : ' (SYSTEM)'} ×${x.glyphCount}`);
};
const fallback = { 'HV only': await probe('HV'), 'HV, NSG (Noto Sans Gujarati as fallback)': await probe('HV, NSG') };
await browser.close();
fs.writeFileSync(path.join(OUT, 'gujarati-digit-fallback.json'), JSON.stringify(fallback, null, 1));
console.log('\nChromium platform fonts for "તારીખ ૧૨/૦૫/૨૦૨૭":', JSON.stringify(fallback, null, 1));
