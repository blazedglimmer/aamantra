// Renders every fixture × locale × surface through the print shell (local Chromium).
import fs from 'node:fs'; import path from 'node:path';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell } from '../src/shells.mjs';
import { launchLocal, render } from '../src/renderer.mjs';
import { ensureAssets, getAsset } from '../src/assets.mjs';
const OUT = path.resolve(import.meta.dirname, '../out/renders'); fs.mkdirSync(OUT, { recursive: true });
ensureAssets();
const surfaces = (process.env.SURFACES ?? 'a5,a4,story,portrait,og').split(',');
const browser = await launchLocal(); const log = []; const timings = [];
for (const fx of Object.values(FIXTURES)) for (const locale of fx.locales) for (const s of surfaces) {
  if (s === 'og' && fx.id !== 'F1') continue;
  const t0 = performance.now();
  const buf = await render(browser, printShell({ idoc: fx, locale, surface: s }), s, { getAsset, log });
  timings.push(performance.now() - t0);
  fs.writeFileSync(path.join(OUT, `${fx.id}-${locale}-${s}.${s === 'og' ? 'jpg' : s.startsWith('a') ? 'pdf' : 'png'}`), buf);
}
await browser.close();
timings.sort((a, b) => a - b);
console.log('renders', timings.length, 'p50 ms', timings[timings.length >> 1].toFixed(0), 'p95 ms', timings[Math.floor(timings.length * 0.95)].toFixed(0));
console.log('requests', JSON.stringify(log.reduce((a, l) => ((a[l.action] = (a[l.action] || 0) + 1), a), {})));
