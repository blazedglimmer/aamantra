// Aamantra HTML builder (M1 Option B): security and equivalence regression tests. Run from poc/rendering:
//   node scripts/b-security.mjs
// Promoted from experiments/m1/option-b/test-escaping.mjs; React is the test oracle (src/react-oracle.mjs).
// 1. Equivalence: every fixture × surface × locale (and the multi-locale web form) has a parsed DOM identical to
//    react-dom/server renderToStaticMarkup of the shared composition (React is the reference escaper).
// 2. Hostile text: every user-controlled string replaced by each payload. Parsed DOM must equal React's AND,
//    parsed by Chromium's HTML parser, have the benign element structure, no script/style/on*/style=,
//    and every text node must round-trip to the exact payload.
// 3. URL policy, tag/attribute policy and forgery attempts must be refused.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { renderCompositionReact as renderComposition } from '../src/react-oracle.mjs';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { compositionElement } from '../src/composition.mjs';
import { webShell } from '../src/web-shell.mjs';
import { h, Fragment, renderToStaticMarkup, setAllowedUrlOrigins, assertSafeUrl, isSafeHtml } from '../src/html.mjs';

const OUT = path.resolve(import.meta.dirname, '../report/data/b-security.json');
const SURFACES = ['web', 'a5', 'a4', 'story', 'portrait', 'og'];
const LOCALES = new Set(['en', 'mr', 'hi', 'gu']);
const asset = (id, w) => `/media/${id}-${w ?? 'x'}.png`;
const R = { equivalence: { cases: 0, mismatches: [] }, hostile: { payloads: 0, cases: 0, failures: [] }, urls: { refused: [], wronglyAccepted: [], accepted: [], wronglyRefused: [] }, policy: [], forgery: [] };
const b = (opts) => renderToStaticMarkup(compositionElement(opts));

const browser = await chromium.launch(); const page = await browser.newPage();
const browserForHead = async () => browser;
// DOM equivalence: both strings parsed by Chromium; React's auto-inserted <link rel=preload as=image>
// (React 19 Fizz image preloading) is removed from the React side and counted. Serialisation of the
// parsed DOM also normalises <img/> vs <img>.
const domEq = (ref, got) => page.evaluate(([r, g]) => {
  const p = (m) => new DOMParser().parseFromString(`<!DOCTYPE html><html><head></head><body>${m}</body></html>`, 'text/html').body;
  const rb = p(r), gb = p(g); const pre = [...rb.querySelectorAll('link[rel=preload][as=image]')]; pre.forEach((l) => l.remove());
  return { equal: rb.innerHTML === gb.innerHTML, reactPreloads: pre.length, gotLinks: gb.querySelectorAll('link').length };
}, [ref, got]);
R.equivalence.reactPreloadLinks = 0; R.equivalence.byteIdentical = 0;
// ---------- 1. equivalence on the real fixtures
for (const fx of Object.values(FIXTURES)) for (const surface of SURFACES) {
  const variants = [...fx.locales.map((l) => ({ locales: [l] })), ...fx.locales.map((a) => ({ locales: fx.locales, active: a }))];
  for (const v of variants) {
    const opts = { idoc: fx, surface, assetUrl: asset, ...v };
    const ref = renderComposition(opts), got = b(opts); R.equivalence.cases++; if (ref === got) R.equivalence.byteIdentical++;
    const eq = await domEq(ref, got); R.equivalence.reactPreloadLinks += eq.reactPreloads;
    if (!eq.equal || eq.gotLinks) R.equivalence.mismatches.push({ fx: fx.id, surface, ...v, refLen: ref.length, gotLen: got.length });
  }
}

// ---------- 2. hostile user text
const PAYLOADS = [
  '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', "' onmouseover='alert(1)' x='", '</p><style>*{display:none}</style><p>',
  '<!-- comment -->', '--><script>alert(1)</script>', '<![CDATA[x]]>', '&lt;script&gt;', '&amp;&#x27;&quot;', '<svg onload=alert(1)>',
  '<iframe src=javascript:alert(1)>', '<a href="javascript:alert(1)">x</a>', '</article></body></html><script>alert(1)</script>',
  '<math><mi xlink:href="data:x,<script>alert(1)</script>">', '<img src=x onerror=&#97;lert(1)>', '`${alert(1)}`', '{{constructor.constructor("alert(1)")()}}',
  'श्री <b>गणेशाय</b> नमः "&" \'', 'A\u0000B', '‮evil‬', 'zero​width‍', '\uD800 lone surrogate', 'line\nbreak\rcr\ttab',
  '<textarea></textarea><script>alert(1)</script>', '<title></title><script>alert(1)</script>', '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
];
const deepMap = (o, f, parentIsLocaleMap = false) => {
  if (Array.isArray(o)) return o.map((x) => deepMap(x, f, false));
  if (o && typeof o === 'object') { const isMap = Object.keys(o).length > 0 && Object.keys(o).every((k) => LOCALES.has(k)); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deepMap(v, f, isMap)])); }
  return typeof o === 'string' && parentIsLocaleMap ? f(o) : o;
};
// DOM summary: element tag/attribute-name sequence, dangerous constructs, and all text nodes.
const summarise = (markup) => page.evaluate((m) => {
  const d = new DOMParser().parseFromString(`<!DOCTYPE html><html><head></head><body>${m}</body></html>`, 'text/html');
  const els = [...d.body.querySelectorAll('*')];
  const texts = []; const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) texts.push(/** @type {Text} */ (w.currentNode).data);
  return { shape: els.map((e) => `${e.tagName}[${[...e.attributes].map((a) => a.name).join(',')}]`).join(' '), scripts: d.querySelectorAll('script,style,iframe,svg:not(.qr-code),math,noscript,textarea,title,a').length + d.querySelectorAll('svg.qr-code *:not(rect):not(path)').length,
    onAttrs: els.reduce((n, e) => n + [...e.attributes].filter((a) => /^on/i.test(a.name)).length, 0), styleAttrs: d.querySelectorAll('[style]').length,
    alts: [...d.querySelectorAll('img')].map((i) => i.getAttribute('alt')), texts };
}, markup);
const fx = FIXTURES.F3; // the largest fixture (8 events, long family list)
for (const surface of ['web', 'a5', 'og']) {
  const benign = await summarise(b({ idoc: deepMap(fx, () => 'X'), locales: fx.locales, active: 'mr', surface, assetUrl: asset }));
  for (const p of PAYLOADS) {
    const idoc = deepMap(fx, () => p); const opts = { idoc, locales: fx.locales, active: 'mr', surface, assetUrl: asset };
    const got = b(opts), ref = renderComposition(opts); R.hostile.cases++;
    const s = await summarise(got);
    // Composed strings (e.g. "date · time", "bride & groom") contain the payload; plain ones equal it.
    // The HTML parser normalises CR and CRLF to LF and NUL to U+FFFD or nothing (HTML spec); compare after that.
    // eslint-disable-next-line no-control-regex -- hostile payloads contain NUL; matching it is the point of the test
    const norm = (x) => x.replace(/\r\n?/g, '\n'); const exp = [norm(p).replace(/\u0000/g, '\uFFFD'), norm(p).replace(/\u0000/g, '')];
    const textsOk = s.texts.filter((t) => t !== '&' && t !== '·').every((t) => exp.some((e) => t.includes(e)));
    const fail = [];
    if (!(await domEq(ref, got)).equal) fail.push('parsed DOM differs from React output');
    if (s.shape !== benign.shape) fail.push('element structure changed');
    if (s.scripts || s.onAttrs || s.styleAttrs) fail.push(`dangerous constructs: ${JSON.stringify({ scripts: s.scripts, on: s.onAttrs, style: s.styleAttrs })}`);
    if (!textsOk) fail.push('text did not round-trip');
    if (s.alts.some((a) => !exp.some((e) => a.includes(e)))) fail.push('alt did not round-trip');
    if (fail.length) R.hostile.failures.push({ surface, payload: p, fail });
  }
}
R.hostile.payloads = PAYLOADS.length;

// ---------- 2b. hostile share URL (QR caption/label) on print surfaces: escaped, never markup
R.hostileQr = [];
for (const surface of ['a5', 'a4']) for (const p of PAYLOADS) {
  const idoc = { ...fx, shareUrl: p }; const got = b({ idoc, locales: ['mr'], surface, assetUrl: asset });
  const parsed = await (async () => { const pg = await (await browserForHead()).newPage(); const r = await pg.evaluate((m) => { const d = new DOMParser().parseFromString(`<!DOCTYPE html><body>${m}`, 'text/html'); const q = d.querySelector('svg.qr-code');
    return { bad: d.querySelectorAll('script,style,iframe,svg:not(.qr-code),math,noscript,textarea,a').length + d.querySelectorAll('[style]').length + [...d.querySelectorAll('*')].reduce((n, e) => n + [...e.attributes].filter((a) => /^on/i.test(a.name)).length, 0), label: q?.getAttribute('aria-label') }; }, got); await pg.close(); return r; })();
  // eslint-disable-next-line no-control-regex -- hostile payloads contain NUL; matching it is the point of the test
  const ok = parsed.bad === 0 && (parsed.label === p.replace(/\r\n?/g, '\n').replace(/\u0000/g, '\uFFFD') || parsed.label === p.replace(/\r\n?/g, '\n').replace(/\u0000/g, '') || parsed.label === p);
  R.hostileQr.push({ surface, payload: p, ...parsed, ok });
}
// ---------- 2c. hostile text in the web shell <head> (title, meta description/og, canonical)
R.hostileHead = [];
for (const p of PAYLOADS) {
  const idoc = deepMap(fx, () => p);
  const html = webShell({ idoc: { ...idoc, locales: fx.locales }, active: 'mr', cssHref: '/assets/inv.x.css', jsHref: '/assets/islands.x.js', mediaBase: '/media', canonical: 'https://share.example/i/f3-mr', ogImage: 'https://share.example/media/og.jpg' });
  const pg = await (await browserForHead()).newPage();
  const r = await pg.evaluate((m) => { const d = new DOMParser().parseFromString(m, 'text/html'); const all = [...d.querySelectorAll('*')];
    return { scripts: d.querySelectorAll('script').length, moduleScriptOk: d.querySelectorAll('script[type=module][src="/assets/islands.x.js"]').length === 1, inline: d.querySelectorAll('script:not([src])').length,
      styles: d.querySelectorAll('style,[style]').length, on: all.reduce((n, e) => n + [...e.attributes].filter((a) => /^on/i.test(a.name)).length, 0), headEls: d.head.children.length, title: d.title, desc: d.querySelector('meta[name=description]')?.getAttribute('content') }; }, html);
  await pg.close();
  const norm = (x) => x.replace(/\r\n?/g, '\n');
  // eslint-disable-next-line no-control-regex -- hostile payloads contain NUL; matching it is the point of the test
  const ok = r.scripts === 1 && r.moduleScriptOk && !r.inline && !r.styles && !r.on && r.headEls === 15 && (r.title.includes(norm(p).trim().replace(/\s+/g, ' ')) || /[\u0000\uD800]/.test(p)) && r.desc.includes(norm(p).replace(/\u0000/g, '\uFFFD').replace(/\n/g, '\n').slice(0, 3)) ;
  R.hostileHead.push({ payload: p, ...r, ok });
}
// ---------- 3a. URL policy (media origin allowlisted; everything else refused)
setAllowedUrlOrigins(['https://media.example.test']);
const BAD = ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', ' javascript:alert(1)', '\u0001javascript:alert(1)',
  'vbscript:msgbox(1)', 'data:text/html,<script>alert(1)</script>', 'data:image/svg+xml,<svg onload=alert(1)>', '//evil.example/x.png', '/\\evil.example/x.png',
  '\\\\evil.example\\x.png', 'https://evil.example/x.png', 'https://media.example.test.evil.example/x.png', 'https://media.example.test@evil.example/x.png',
  'http://media.example.test:8080/x.png', 'blob:https://media.example.test/uuid', 'file:///etc/passwd', 'x', '', '/\u0000/x', 'https:/\\/evil.example'];
const GOOD = ['/media/asset-couple-01-960.png', '/media/a%20b.png?v=1#x', 'https://media.example.test/asset-couple-01-960.png'];
for (const u of BAD) { try { assertSafeUrl(u); R.urls.wronglyAccepted.push(u); } catch (e) { R.urls.refused.push({ url: u, reason: e.message }); } }
for (const u of GOOD) { try { assertSafeUrl(u); R.urls.accepted.push(u); } catch (e) { R.urls.wronglyRefused.push({ url: u, reason: e.message }); } }
// Through the composition: a hostile asset URL builder must make the render fail closed (React would emit it).
for (const u of ['javascript:alert(1)', '//evil.example/x.png']) {
  let bOut; try { b({ idoc: fx, locales: ['en'], surface: 'web', assetUrl: () => u }); bOut = 'RENDERED (bad)'; } catch (e) { bOut = `refused: ${e.message}`; }
  const reactSrc = /<img[^>]* src="([^"]*)"/.exec(renderComposition({ idoc: fx, locales: ['en'], surface: 'web', assetUrl: () => u }))?.[1];
  R.urls.viaComposition = [...(R.urls.viaComposition ?? []), { url: u, optionB: bOut, reactEmits: reactSrc }];
}
await browser.close();
// ---------- 3b. tag / attribute policy
const expectThrow = (name, fn) => { try { fn(); R.policy.push({ name, ok: false, note: 'accepted' }); } catch (e) { R.policy.push({ name, ok: true, note: e.message }); } };
expectThrow('onclick attribute', () => h('p', { onclick: 'alert(1)' }));
expectThrow('onClick (camel) attribute', () => h('p', { onClick: 'alert(1)' }));
expectThrow('style attribute', () => h('p', { style: 'color:red' }));
expectThrow('<script> element', () => h('script', null, 'alert(1)'));
expectThrow('<style> element', () => h('style', null, '*{}'));
expectThrow('attribute-name injection', () => h('p', { 'a" onmouseover="x': 1 }));
expectThrow('tag-name injection', () => h('p onmouseover=x', null));
expectThrow('object child', () => h('p', null, { s: '<script>alert(1)</script>' }));
expectThrow('object attribute value', () => h('p', { title: { toString: () => '"><script>' } }));
expectThrow('void element with children', () => h('img', { src: '/media/x.png', alt: '' }, 'x'));
expectThrow('viewBox look-alike with injection', () => h('svg', { 'viewBox" onload="x': '0 0 1 1' }));
expectThrow('<script> inside svg', () => h('svg', { viewBox: '0 0 1 1' }, h('script', null, 'alert(1)')));
// ---------- 3c. forgery of trusted markup
const genuine = h('p', null, 'x');
const forged = [
  ['Object.create(prototype)', Object.create(Object.getPrototypeOf(genuine), { s: { value: '<script>alert(1)</script>' } })],
  ['JSON look-alike', JSON.parse('{"s":"<script>alert(1)</script>"}')],
  ['constructor call', (() => { try { return new genuine.constructor('<script>alert(1)</script>'); } catch (e) { return `throws: ${e.message}`; } })()],
];
for (const [name, v] of forged) {
  let out; try { out = renderToStaticMarkup(h('div', null, v)); } catch (e) { out = `refused: ${e.message}`; }
  R.forgery.push({ name, trusted: isSafeHtml(v), output: out, ok: !String(out).includes('<script>') });
}
R.forgery.push({ name: 'Fragment of genuine value', ok: renderToStaticMarkup(h(Fragment, null, genuine)) === '<p>x</p>' });

R.summary = {
  equivalence: `${R.equivalence.cases - R.equivalence.mismatches.length}/${R.equivalence.cases} parsed-DOM identical to React (${R.equivalence.byteIdentical} also byte-identical; React added ${R.equivalence.reactPreloadLinks} <link rel=preload as=image> elements, option B adds none)`,
  hostile: `${R.hostile.cases - R.hostile.failures.length}/${R.hostile.cases} hostile cases safe and identical to React (${PAYLOADS.length} payloads × 3 surfaces)`,
  urls: `${R.urls.refused.length}/${BAD.length} hostile URLs refused; ${R.urls.accepted.length}/${GOOD.length} valid URLs accepted`,
  policy: `${R.policy.filter((p) => p.ok).length}/${R.policy.length} policy violations refused`,
  forgery: `${R.forgery.filter((p) => p.ok).length}/${R.forgery.length} forgery attempts harmless`,
  hostileQr: `${R.hostileQr.filter((r) => r.ok).length}/${R.hostileQr.length} hostile share URLs escaped in the QR label (A5, A4)`,
  hostileHead: `${R.hostileHead.filter((r) => r.ok).length}/${R.hostileHead.length} hostile strings safe in the web-shell head`,
};
R.ok = !R.equivalence.mismatches.length && !R.hostile.failures.length && !R.urls.wronglyAccepted.length && !R.urls.wronglyRefused.length && R.policy.every((p) => p.ok) && R.forgery.every((p) => p.ok) && R.hostileQr.every((r) => r.ok) && R.hostileHead.every((r) => r.ok);
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
console.log(JSON.stringify({ ok: R.ok, ...R.summary, viaComposition: R.urls.viaComposition, hostileFailures: R.hostile.failures.slice(0, 5), mismatches: R.equivalence.mismatches.slice(0, 5), wronglyAccepted: R.urls.wronglyAccepted, policyFails: R.policy.filter((p) => !p.ok), forgery: R.forgery, qrFails: R.hostileQr.filter((r) => !r.ok).slice(0, 3), headFails: R.hostileHead.filter((r) => !r.ok).slice(0, 3) }, null, 1));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
process.exitCode = R.ok ? 0 : 1;
