// Copies the shared composition into the guest app and writes hashed static assets.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { webCss } from '../src/shells.mjs';
import { DESIGN_CSS, PAGE_CSS, fontCss } from '../src/styles.mjs';
import { FACES, faceFile } from '../src/styles.mjs';
import { FONT_DIR } from '../src/fonts.mjs';
import { ensureAssets, STORE } from '../src/assets.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const G = path.join(ROOT, 'guest-app');
const LIB = path.join(G, 'lib'); const PUB = path.join(G, 'public');
for (const f of ['src/composition-core.mjs', 'src/web-shell.mjs', 'fixtures/fixtures.mjs']) fs.copyFileSync(path.join(ROOT, f), path.join(LIB, path.basename(f)));
fs.rmSync(path.join(PUB, 'assets'), { recursive: true, force: true }); fs.mkdirSync(path.join(PUB, 'assets/fonts'), { recursive: true }); fs.mkdirSync(path.join(PUB, 'media'), { recursive: true });
for (const [, id] of FACES) fs.copyFileSync(path.join(FONT_DIR, faceFile(id)), path.join(PUB, 'assets/fonts', path.basename(faceFile(id))));
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const css = webCss('/assets/fonts/');
const js = `// Islands: language toggle (progressive enhancement; the page is complete without JS).
const arts = [...document.querySelectorAll('article.inv')];
const show = (l) => { arts.forEach((a) => { a.hidden = a.dataset.locale !== l; }); document.documentElement.lang = l; };
document.querySelectorAll('nav.langs a[data-lang]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); show(a.dataset.lang); history.replaceState(null, '', '?lang=' + a.dataset.lang); }));
const q = new URLSearchParams(location.search).get('lang'); if (q && arts.some((a) => a.dataset.locale === q)) show(q);
`;
const cssName = `inv.${hash(css)}.css`, jsName = `islands.${hash(js)}.js`;
fs.writeFileSync(path.join(PUB, 'assets', cssName), css); fs.writeFileSync(path.join(PUB, 'assets', jsName), js);
ensureAssets(); for (const f of fs.readdirSync(STORE)) fs.copyFileSync(path.join(STORE, f), path.join(PUB, 'media', f));
fs.writeFileSync(path.join(LIB, 'manifest.mjs'), `export const ASSETS = ${JSON.stringify({ css: '/assets/' + cssName, js: '/assets/' + jsName })};\n`);
// M1 variants. "direct" = as specified (static import in the route-handler graph);
// "ignored" = alternative (a): runtime import hidden from the bundler. NOT adopted; for evidence only.
const variant = process.env.M1_VARIANT ?? 'direct';
const RENDER = {
  direct: "import { renderToStaticMarkup } from 'react-dom/server';\nexport const getRenderer = async () => renderToStaticMarkup;\n",
  ignored: "export const getRenderer = async () => (await import(/* turbopackIgnore: true */ 'react-dom/server')).renderToStaticMarkup;\n",
};
fs.writeFileSync(path.join(LIB, 'render.mjs'), `// generated: M1 variant ${variant}\n${RENDER[variant]}`);
console.log('M1 variant', variant);
// Host A render route support: print CSS with embedded fonts, and the synthetic test image
// (stand-in for the private Blob store until the PoC store exists — see report).
fs.writeFileSync(path.join(LIB, 'print-css.mjs'), `export const PRINT_CSS = ${JSON.stringify(fontCss('data') + '\n' + DESIGN_CSS)};\nexport const PAGE_CSS = ${JSON.stringify(PAGE_CSS)};\n`);
fs.writeFileSync(path.join(LIB, 'test-asset.mjs'), `export const TEST_ASSET_PNG_B64 = ${JSON.stringify(fs.readFileSync(path.join(STORE, 'asset-couple-01-960.png')).toString('base64'))};\n`);
console.log('prepared', cssName, jsName);
