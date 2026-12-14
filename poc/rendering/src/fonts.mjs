// Font registry for the PoC (INVITATION-RENDERING-ENGINE §3). All OFL; see assets/fonts/licences.
import fs from 'node:fs'; import path from 'node:path';
import * as hb from 'harfbuzzjs'; // used by coverage() only
export const FONT_DIR = path.resolve(import.meta.dirname, '../assets/fonts');
const f = (id, file, langs, opts = {}) => ({ id, file, langs, variable: /\[/.test(file), ...opts });
export const FONTS = [
  f('tiro-mr', 'TiroDevanagariMarathi-Regular.ttf', ['mr']),
  f('tiro-hi', 'TiroDevanagariHindi-Regular.ttf', ['hi']),
  f('noto-serif-deva-var', 'NotoSerifDevanagari[wdth,wght].ttf', ['mr', 'hi']),
  f('noto-serif-deva-static', 'static/NotoSerifDevanagari-Regular.ttf', ['mr', 'hi']),
  f('noto-sans-deva-var', 'NotoSansDevanagari[wdth,wght].ttf', ['mr', 'hi']),
  f('noto-sans-deva-static', 'static/NotoSansDevanagari-Regular.ttf', ['mr', 'hi']),
  f('mukta', 'Mukta-Regular.ttf', ['mr', 'hi']),
  f('hind', 'Hind-Regular.ttf', ['mr', 'hi']),
  f('noto-serif-gu-var', 'NotoSerifGujarati[wght].ttf', ['gu']),
  f('noto-serif-gu-static', 'static/NotoSerifGujarati-Regular.ttf', ['gu']),
  f('noto-sans-gu-var', 'NotoSansGujarati[wdth,wght].ttf', ['gu']),
  f('noto-sans-gu-static', 'static/NotoSansGujarati-Regular.ttf', ['gu']),
  // Hind Vadodara removed (PO decision 14 Dec 2026): it has no Gujarati digits (U+0AE6–0AEF), so
  // Chromium filled them from an operating-system font. Gujarati uses the Noto faces.
  f('rasa-var', 'Rasa[wght].ttf', ['gu']),
  f('rasa-static', 'static/Rasa-Regular.ttf', ['gu']),
  f('noto-serif-latin-var', 'NotoSerif[wdth,wght].ttf', ['en']),
  f('noto-serif-latin-static', 'static/NotoSerif-Regular.ttf', ['en']),
  f('noto-sans-latin-var', 'NotoSans[wdth,wght].ttf', ['en']),
  f('noto-sans-latin-static', 'static/NotoSans-Regular.ttf', ['en']),
];
export const fontPath = (font) => path.join(FONT_DIR, font.file);
export const fontBytes = (font) => fs.readFileSync(fontPath(font));
export const fontDataUri = (font) => `data:font/ttf;base64,${fontBytes(font).toString('base64')}`;
const cov = new Map();
export function coverage(font) {
  if (!cov.has(font.id)) { const face = new hb.Face(new hb.Blob(fontBytes(font))); cov.set(font.id, new Set(face.collectUnicodes())); }
  return cov.get(font.id);
}
// Characters a renderer handles without glyphs (joiners, spaces) are not required in cmap.
const IGNORABLE = new Set([0x200c, 0x200d, 0x20]);
export function missing(font, text) { const c = coverage(font); return [...new Set([...text].map((ch) => ch.codePointAt(0)))].filter((u) => !IGNORABLE.has(u) && !c.has(u)); }
