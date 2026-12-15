// Records the pinned local environment for the report (M4 part 1 / reproducibility).
import fs from 'node:fs'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { HB_SHAPE } from '../src/tools.mjs';
const pkg = (p) => JSON.parse(fs.readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), 'utf8')).version;
const b = await chromium.launch(); const chrome = b.version(); await b.close();
const m = { recorded: new Date().toISOString(), os: `${os.type()} ${os.release()} ${os.arch()}`, node: process.version, chromiumLocal: chrome,
  chromiumHostA: `@sparticuz/chromium ${pkg('@sparticuz/chromium')} (not yet run)`, harfbuzzCli: execFileSync(HB_SHAPE, ['--version']).toString().split('\n')[0],
  poppler: 'pdftoppm 26.09.0 (oschwartz10612/poppler-windows v26.09.0-0)',
  packages: Object.fromEntries(['puppeteer-core', '@sparticuz/chromium', 'harfbuzzjs', 'pdfjs-dist', 'pixelmatch', 'pngjs', 'satori', '@react-pdf/renderer', 'playwright', 'react', 'react-dom', 'lean-qr', 'zxing-wasm'].map((p) => [p, pkg(p)])),
  next: JSON.parse(fs.readFileSync(new URL('../guest-app/node_modules/next/package.json', import.meta.url), 'utf8')).version,
  fonts: JSON.parse(fs.readFileSync(new URL('../assets/fonts/fonts.lock.json', import.meta.url), 'utf8')) };
fs.writeFileSync(new URL('../report/data/env.json', import.meta.url), JSON.stringify(m, null, 1));
console.log(JSON.stringify({ ...m, fonts: m.fonts.commit }, null, 1));
