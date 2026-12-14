// Host B: Cloudflare Browser Run Quick Actions (/pdf, /screenshot) with the print shell as
// the HTML body; the test image is inlined as a data URI (D47, option B). Free plan: hard
// limits of 10 browser-minutes/day and 1 request per 10 s — this harness waits 11 s between
// requests and stops after POC_B_MAX requests (default 20) per run.
// Usage: CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/host-b.mjs
import fs from 'node:fs'; import path from 'node:path';
import { FIXTURES } from '../fixtures/fixtures.mjs';
import { printShell, INTERNAL_ASSET_ORIGIN } from '../src/shells.mjs';
import { STORE, ensureAssets } from '../src/assets.mjs';
const { CF_ACCOUNT_ID: acct, CF_API_TOKEN: tok } = process.env; if (!acct || !tok) throw new Error('CF_ACCOUNT_ID and CF_API_TOKEN required');
const MAX = Number(process.env.POC_B_MAX ?? 20); ensureAssets();
const img = 'data:image/png;base64,' + fs.readFileSync(path.join(STORE, 'asset-couple-01-960.png')).toString('base64');
const OUT = path.resolve(import.meta.dirname, '../out/host-b'); fs.mkdirSync(OUT, { recursive: true });
const jobs = []; for (const fx of Object.values(FIXTURES)) for (const l of ['mr', 'en', 'hi', 'gu']) jobs.push({ fx, l, s: 'a5' }, { fx, l, s: 'story' });
let n = 0;
for (const j of jobs) {
  if (n++ >= MAX) { console.log(`stopped at POC_B_MAX=${MAX}`); break; }
  const html = printShell({ idoc: j.fx, locale: j.l, surface: j.s }).replaceAll(`${INTERNAL_ASSET_ORIGIN}/asset-couple-01`, img);
  const pdf = j.s === 'a5';
  const body = pdf ? { html, pdfOptions: { preferCSSPageSize: true, printBackground: true } } : { html, viewport: { width: 540, height: 960, deviceScaleFactor: 2 }, screenshotOptions: { type: 'png' } };
  const t0 = Date.now();
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/browser-rendering/${pdf ? 'pdf' : 'screenshot'}`, { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer());
  console.log(j.fx.id, j.l, j.s, r.status, `${Date.now() - t0}ms`, r.headers.get('x-browser-ms-used') ?? '');
  if (r.ok) fs.writeFileSync(path.join(OUT, `${j.fx.id}-${j.l}-${j.s}.${pdf ? 'pdf' : 'png'}`), buf); else console.log(buf.toString().slice(0, 300));
  await new Promise((res) => setTimeout(res, 11000));
}
