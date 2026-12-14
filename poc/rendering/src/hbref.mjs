// Run-segmented HarfBuzz reference for mixed-script strings (browsers itemise text into
// script runs, UAX #24; common characters join the preceding run). Same HarfBuzz shaping,
// drawn as SVG outlines; rasterised in the same Chromium as the text under test.
import * as hb from 'harfbuzzjs';
const scriptOf = (cp) => (cp >= 0x900 && cp <= 0x97f ? 'deva' : cp >= 0xa80 && cp <= 0xaff ? 'gujr' : /\p{L}|\p{N}/u.test(String.fromCodePoint(cp)) && cp < 0x250 ? 'latn' : null);
export function runs(text, fallback) {
  const out = []; let cur = null;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    // Danda/double danda (U+0964/5) and joiners are shared by Indic scripts: keep with the current run.
    const s = scriptOf(cp) ?? cur?.script ?? null;
    if (!cur || (s && s !== cur.script && scriptOf(cp))) { cur = { script: s ?? fallback, text: '' }; out.push(cur); }
    cur.text += ch;
  }
  for (const r of out) if (!r.script) r.script = fallback;
  return out;
}
export function refSvg(fontBytes, text, lang, fallbackScript, size, margin = 8) {
  const face = new hb.Face(new hb.Blob(fontBytes)); const font = new hb.Font(face); const k = size / face.upem;
  let x = 0; const paths = [];
  for (const r of runs(text, fallbackScript)) {
    const buf = new hb.Buffer(); buf.addText(r.text); buf.guessSegmentProperties(); buf.setScript(r.script); buf.setLanguage(lang);
    hb.shape(font, buf);
    const infos = buf.getGlyphInfos(), pos = buf.getGlyphPositions();
    infos.forEach((g, i) => { const p = pos[i]; const d = font.glyphToPath(g.codepoint); if (d) paths.push(`<path transform="translate(${(x + p.xOffset) * k},${-p.yOffset * k}) scale(${k},${-k})" d="${d}"/>`); x += p.xAdvance; });
  }
  const asc = size * 1.2, desc = size * 0.8, w = x * k + 2 * margin, h = asc + desc + 2 * margin;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${-margin} ${-asc - margin} ${w} ${h}"><rect x="${-margin}" y="${-asc - margin}" width="${w}" height="${h}" fill="#fff"/><g fill="#000">${paths.join('')}</g></svg>`;
}
