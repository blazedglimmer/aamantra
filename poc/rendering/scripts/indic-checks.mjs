// Indic typography regression checks (PO decisions 14 Dec 2026). Run from poc/rendering: node scripts/indic-checks.mjs
// 1. Language rule: on every surface, every element that holds text (and every image alt) declares lang
//    itself, equal to its invitation's locale; Marathi therefore always resolves to lang="mr".
// 2. No operating-system font fallback: Chromium's platform fonts for every text-bearing element are our web
//    fonts (CDP CSS.getPlatformFontsForNode, isCustomFont), for every fixture, locale and surface.
// 3. Coverage: every corpus string and fixture string is covered by its locale's production font stack
//    (cmap), so no character can fall through to a system font. Hind Vadodara is no longer a candidate.
// Beta languages remain English and Marathi; Hindi and Gujarati are engine-level validation only.
import fs from 'node:fs'; import path from 'node:path';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell, INTERNAL_ASSET_ORIGIN } from '../src/shells.mjs';
import { webShell } from '../src/web-shell.mjs';
import { launchLocal, PRESETS } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
import { FACES, faceFile } from '../src/styles.mjs';
import { FONTS, coverage } from '../src/fonts.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
ensureAssets();
const SURFACES = ['web', 'a5', 'a4', 'story', 'portrait', 'og'];
const R = { candidates: FONTS.map((f) => f.id), hindVadodaraCandidate: FONTS.some((f) => /vadodara/i.test(f.file)), lang: [], fonts: [], coverage: [] };

// ---- 1 + 2: rendered DOM in Chromium (print shell for every surface, plus the web shell's own markup)
const browser = await launchLocal();
const OUR = new Set(['Tiro Devanagari Marathi', 'Tiro Devanagari Hindi', 'Mukta', 'Mukta Bold', 'Noto Serif Gujarati', 'Noto Sans Gujarati', 'Noto Sans Gujarati Bold', 'Noto Serif', 'Noto Sans', 'Noto Sans Bold']);
async function inspect(html, presetName, locale) {
  const preset = PRESETS[presetName] ?? PRESETS.story;
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  try {
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: preset.width ?? 540, height: preset.height ?? 960 });
    await page.setRequestInterception(true);
    page.on('request', async (q) => { const u = q.url(); if (u.startsWith('data:')) return q.continue(); if (u.startsWith(INTERNAL_ASSET_ORIGIN + '/')) { const a = await getAsset(u.split('/').pop()); return q.respond({ status: 200, contentType: a.contentType, body: a.body }); } return q.abort(); });
    if (presetName === 'a5' || presetName === 'a4') await page.emulateMediaType('print');
    await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(async () => { await document.fonts.ready; });
    const lang = await page.evaluate((loc) => {
      const bad = []; let textEls = 0;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = /** @type {Text} */ (w.currentNode); if (!n.data.trim()) continue; const el = n.parentElement; if (el.closest('[hidden]')) continue; textEls++;
        const own = el.getAttribute('lang'); const inArticle = el.closest('article.inv');
        const expect = inArticle ? inArticle.getAttribute('lang') : null;
        if (!own) bad.push({ el: el.tagName, cls: el.className, text: n.data.slice(0, 20), why: 'no lang on text container' });
        else if (inArticle && own !== expect) bad.push({ el: el.tagName, text: n.data.slice(0, 20), why: `lang ${own} != article ${expect}` });
        else if (inArticle && own !== loc) bad.push({ el: el.tagName, text: n.data.slice(0, 20), why: `lang ${own} != locale ${loc}` }); }
      for (const img of document.querySelectorAll('article.inv:not([hidden]) img[alt]')) if (img.getAttribute('lang') !== loc) bad.push({ el: 'IMG', why: 'alt without lang' });
      return { textNodes: textEls, htmlLang: document.documentElement.lang, bad };
    }, locale);
    // Platform fonts per text-bearing element.
    const s = await page.createCDPSession(); await s.send('DOM.enable'); await s.send('CSS.enable');
    const { root } = await s.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await s.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'article.inv:not([hidden]) [lang]' });
    const used = new Map(); const queryErrors = [];
    for (const id of nodeIds) { try { const { fonts } = await s.send('CSS.getPlatformFontsForNode', { nodeId: id }); for (const f of fonts) { const k = `${f.familyName}|${f.isCustomFont}`; used.set(k, (used.get(k) ?? 0) + f.glyphCount); } } catch (e) { queryErrors.push(String(e.message ?? e)); } }
    await s.detach();
    const fonts = [...used].map(([k, glyphs]) => { const [family, custom] = k.split('|'); return { family, custom: custom === 'true', glyphs }; });
    return { lang, fonts, queried: nodeIds.length, queryErrors };
  } finally { await ctx.close(); }
}
for (const fx of Object.values(FIXTURES)) for (const l of fx.locales) {
  for (const s of SURFACES) {
    const { lang, fonts, queried, queryErrors } = await inspect(printShell({ idoc: fx, locale: l, surface: s }), s, l);
    const foreign = fonts.filter((f) => !f.custom || !OUR.has(f.family));
    R.lang.push({ fx: fx.id, l, s, shell: 'print', textNodes: lang.textNodes, htmlLang: lang.htmlLang, violations: lang.bad.slice(0, 5), ok: !lang.bad.length && lang.htmlLang === l && lang.textNodes > 0 });
    R.fonts.push({ fx: fx.id, l, s, fonts, foreign, queried, queryErrors: queryErrors.slice(0, 3), ok: fonts.length > 0 && !foreign.length && queried > 0 && !queryErrors.length });
  }
  // Web shell markup (the guest page): language rule only; fonts are covered by M4's environment check.
  const idoc = { ...fx, locales: [l, ...fx.locales.filter((x) => x !== l)] };
  const web = webShell({ idoc, active: l, cssHref: '/assets/inv.css', jsHref: '/assets/islands.js', mediaBase: '/media', canonical: 'https://share.example/i/x', ogImage: 'https://share.example/og.jpg' });
  const { lang } = await inspect(web, 'story', l);
  R.lang.push({ fx: fx.id, l, s: 'web', shell: 'web', textNodes: lang.textNodes, htmlLang: lang.htmlLang, violations: lang.bad.slice(0, 5), ok: !lang.bad.length && lang.htmlLang === l });
}
// ---- Negative controls: the checks above must detect the two failure modes they guard against.
{
  const fx = FIXTURES.F1; const html = printShell({ idoc: fx, locale: 'mr', surface: 'a5' });
  // (a) the revision-1 markup style: lang only on the article, not on each text container.
  const stripped = html.replace(/(<(?:p|h1|h2|li|img)\b[^>]*?) lang="mr"/g, '$1');
  const a = await inspect(stripped, 'a5', 'mr');
  // (b) a character no font in the Marathi stack covers (U+0978, absent from Mukta and Tiro) must show up as a system font.
  if (!html.includes('गणेशाय')) throw new Error('negative control (b) found no insertion point');
  const b = await inspect(html.replace('गणेशाय', 'गणेशाय ॸ'), 'a5', 'mr');
  R.negativeControls = { langStrippedDetected: a.lang.bad.length > 0, langViolations: a.lang.bad.length,
    systemFallbackDetected: b.fonts.some((f) => !f.custom), fallbackFonts: b.fonts.filter((f) => !f.custom) };
}
await browser.close();

// ---- 3: cmap coverage of corpus + fixtures by each production stack (Disp-l, Body-l, then Disp-en/Body-en)
const stack = (l) => [...new Set(FACES.filter(([fam]) => fam.endsWith('-' + l) || fam.endsWith('-en')).map(([, id]) => id))];
const covered = (l, u) => stack(l).some((id) => coverage({ id: 'f-' + id, file: faceFile(id) }).has(u));
const IGN = new Set([0x20, 0x200c, 0x200d, 0x0a]);
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'corpus/corpus.json'), 'utf8')).strings;
const fixtureStrings = Object.values(FIXTURES).flatMap((fx) => fx.locales.map((l) => ({ lang: l, text: JSON.stringify(fx, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && l in v && typeof v[l] === 'string' ? v[l] : v)) })));
for (const l of ['en', 'mr', 'hi', 'gu']) {
  const texts = [...corpus.filter((c) => c.lang === l).map((c) => c.text), ...fixtureStrings.filter((f) => f.lang === l).map((f) => f.text)];
  const cps = new Set(texts.flatMap((t) => [...t.normalize('NFC')].map((c) => c.codePointAt(0))));
  const missing = [...cps].filter((u) => !IGN.has(u) && !covered(l, u));
  R.coverage.push({ l, stack: stack(l), strings: texts.length, codePoints: cps.size, uncovered: missing.map((u) => `U+${u.toString(16).toUpperCase().padStart(4, '0')} ${String.fromCodePoint(u)}`), ok: !missing.length });
}

R.ok = R.negativeControls.langStrippedDetected && R.negativeControls.systemFallbackDetected && !R.hindVadodaraCandidate && R.lang.every((r) => r.ok) && R.fonts.every((r) => r.ok) && R.coverage.every((r) => r.ok);
fs.writeFileSync(path.join(ROOT, 'report/data/indic-checks.json'), JSON.stringify(R, null, 1));
const okc = (a) => `${a.filter((r) => r.ok).length}/${a.length}`;
console.log('Hind Vadodara still a candidate:', R.hindVadodaraCandidate);
console.log('lang rule:', okc(R.lang), JSON.stringify(R.lang.filter((r) => !r.ok).slice(0, 4)));
console.log('no OS fallback:', okc(R.fonts), 'fonts seen:', JSON.stringify([...new Set(R.fonts.flatMap((r) => r.fonts.map((f) => f.family + (f.custom ? '' : ' (SYSTEM)'))))]), JSON.stringify(R.fonts.filter((r) => !r.ok).slice(0, 3).map((r) => [r.fx, r.l, r.s, r.foreign])));
console.log('coverage:', R.coverage.map((c) => `${c.l}: ${c.codePoints} code points, uncovered ${c.uncovered.length ? c.uncovered.join(' ') : 'none'}`).join(' | '));
console.log('negative controls:', JSON.stringify(R.negativeControls));
console.log('ok', R.ok);
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
process.exitCode = R.ok ? 0 : 1;
