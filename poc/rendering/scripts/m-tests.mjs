// M1–M3 against the guest app (local; SYSTEM-ARCHITECTURE §6.3). M3 latency is local, not bom1.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
import { launch } from '../src/browser.mjs';
import { csp } from '../src/web-shell.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); const G = path.join(ROOT, 'guest-app');
const TOKEN = crypto.randomBytes(24).toString('hex');
const BASE = 'http://localhost:3100';
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', POC_INTERNAL_TOKEN: TOKEN, POC_PUBLIC_BASE: BASE, POC_MEDIA_ORIGIN: BASE };
const SLUGS = ['f1', 'f2', 'f3'].flatMap((f) => ['mr', 'en', 'hi', 'gu'].map((l) => `${f}-${l}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(cmd, port) {
  const p = spawn(process.execPath, [path.join(G, 'node_modules/next/dist/bin/next'), cmd, '-p', String(port)], { cwd: G, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
  return Object.assign(p, { log: () => log });
}
async function waitUp(url) { for (let i = 0; i < 120; i++) { try { const r = await fetch(url); if (r.status) return; } catch { /* server not listening yet: retry */ } await sleep(500); } throw new Error('server did not start ' + url); }
const stop = async (p) => { p.kill(); await sleep(1500); };
const counters = async (port) => (await fetch(`http://localhost:${port}/internal/counters`, { headers: { authorization: `Bearer ${TOKEN}` } })).json();
const normalise = (html) => html.replace(/\/assets\/(inv|islands)\.[0-9a-f]{10}\./g, '/assets/$1.HASH.');

const R = { M1: {}, M2: [], M3: [], security: {} };
// ---------- production server
let srv = start('start', 3100); await waitUp(`${BASE}/i/f1-mr`);
const prod = {}; const headers = {};
const firstReq = {};
for (const s of SLUGS) { const a = await counters(3100); const r = await fetch(`${BASE}/i/${s}`); prod[s] = await r.text(); headers[s] = Object.fromEntries(r.headers); const b = await counters(3100); firstReq[s] = { db: b.dbQueries - a.dbQueries, renders: b.renders - a.renders }; }
// M3: requests 1..50 per slug; counters after request 1 vs after request 50.
for (const s of SLUGS) {
  const c0 = await counters(3100); const t = [];
  const c1 = c0; // request 1 happened in the collection loop above
  for (let i = 0; i < 49; i++) { const t0 = performance.now(); const r = await fetch(`${BASE}/i/${s}`); await r.arrayBuffer(); t.push(performance.now() - t0); }
  const c2 = await counters(3100); t.sort((a, b) => a - b);
  R.M3.push({ slug: s, prerendered: !s.startsWith('f3'), first: firstReq[s], req2to50: { db: c2.dbQueries - c1.dbQueries, renders: c2.renders - c1.renders }, p50ms: +t[24].toFixed(1), p95ms: +t[46].toFixed(1) });
}
R.security.countersWithoutToken = (await fetch(`${BASE}/internal/counters`)).status;
R.security.countersWrongToken = (await fetch(`${BASE}/internal/counters`, { headers: { authorization: 'Bearer nope' } })).status;
R.security.unknownSlug = (await fetch(`${BASE}/i/does-not-exist`)).status;
R.security.robotsHeader = headers['f1-mr']['x-robots-tag'];
R.security.assetRobots = (await fetch(`${BASE}/assets/fonts/Mukta-Regular.ttf`, { method: 'HEAD' })).headers.get('x-robots-tag');
// M2 in a real browser (added for Option B): the served CSP must produce zero violations, and the
// language-toggle island (the only script) must work. Every slug.
{
  const b = await launch(); R.M2browser = [];
  for (const s of SLUGS) {
    const ctx = await b.newContext(); const page = await ctx.newPage(); const violations = []; const scripts = [];
    page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text().slice(0, 160)); });
    page.on('request', (rq) => { if (rq.resourceType() === 'script') scripts.push(new URL(rq.url()).pathname); });
    await page.goto(`${BASE}/i/${s}`, { waitUntil: 'networkidle' });
    const other = s.endsWith('-en') ? 'mr' : 'en';
    const before = page.url(); await page.click(`nav.langs a[data-lang="${other}"]`); await sleep(300);
    const shown = await page.evaluate(() => [...document.querySelectorAll('article.inv')].find((a) => !a.hasAttribute('hidden'))?.getAttribute('data-locale'));
    const htmlLang = await page.evaluate(() => document.documentElement.lang);
    R.M2browser.push({ slug: s, cspViolations: violations.length, violationSamples: [...new Set(violations)].slice(0, 3), scriptRequests: scripts.length, island: shown === other && htmlLang === other && page.url() !== before, ok: violations.length === 0 && shown === other });
    await ctx.close();
  }
  await b.close();
}
await stop(srv);
// New "instance": restart the server and request once more (in-memory cache gone).
srv = start('start', 3100); await waitUp(`${BASE}/i/f1-mr`);
{ const c0 = await counters(3100); const changed = []; for (const s of SLUGS) { const t = await (await fetch(`${BASE}/i/${s}`)).text(); if (t !== prod[s]) changed.push(s); } R.M1determinism = { afterRestartIdentical: SLUGS.length - changed.length, of: SLUGS.length, changed }; const c1 = await counters(3100); R.M3restart = { db: c1.dbQueries - c0.dbQueries, renders: c1.renders - c0.renders, note: 'after restart: prerendered slugs served from build output; runtime slugs re-rendered once' }; }
await stop(srv);

// ---------- M1: dev vs prod identical after normalising hashed asset URLs
srv = start('dev', 3101); await waitUp('http://localhost:3101/i/f1-mr');
const devDiff = [];
for (const s of SLUGS) { const d = await (await fetch(`http://localhost:3101/i/${s}`)).text(); if (normalise(d) !== normalise(prod[s])) devDiff.push(s); }
await stop(srv);
R.M1 = { build: 'ok (Option B: Aamantra HTML builder; no react-dom/server in the route graph)', slugs: SLUGS.length, devProdDifferent: devDiff, ok: devDiff.length === 0 };

// ---------- M2: parse every page; inline code counts; CSP exact match
const browser = await launch(); const page = await browser.newPage();
for (const s of SLUGS) {
  const counts = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); const all = [...d.querySelectorAll('*')];
    return { inlineScripts: d.querySelectorAll('script:not([src])').length, onAttrs: all.reduce((n, e) => n + [...e.attributes].filter((a) => /^on/i.test(a.name)).length, 0), styleEls: d.querySelectorAll('style').length, styleAttrs: d.querySelectorAll('[style]').length, scripts: d.querySelectorAll('script[src]').length }; }, prod[s]);
  const cspOk = headers[s]['content-security-policy'] === csp(BASE);
  R.M2.push({ slug: s, ...counts, cspOk, ok: !counts.inlineScripts && !counts.onAttrs && !counts.styleEls && !counts.styleAttrs && cspOk });
}
await browser.close();
fs.writeFileSync(path.join(ROOT, 'report/data/m-tests.json'), JSON.stringify(R, null, 1));
console.log('M1', JSON.stringify(R.M1), 'determinism', JSON.stringify(R.M1determinism));
console.log('M2 ok', R.M2.filter((r) => r.ok).length + '/' + R.M2.length, JSON.stringify(R.M2.find((r) => !r.ok) ?? ''));
console.log('M3 requests 2-50 with db/render > 0:', R.M3.filter((r) => r.req2to50.db || r.req2to50.renders).map((r) => r.slug).join(',') || 'none');
console.log('M3 first request (prerendered f1/f2 vs runtime f3):', JSON.stringify(R.M3.map((r) => `${r.slug}:${r.first.db}/${r.first.renders}`)));
console.log('M3 local latency p50/p95 ms:', JSON.stringify(R.M3.map((r) => `${r.p50ms}/${r.p95ms}`)));
console.log('M2 browser: CSP violations', R.M2browser.reduce((n, r) => n + r.cspViolations, 0), 'island ok', R.M2browser.filter((r) => r.island).length + '/' + R.M2browser.length);
console.log('M3 restart', JSON.stringify(R.M3restart)); console.log('security', JSON.stringify(R.security));
// Exit code reflects the overall result (non-zero if any check fails), so the script can gate a run.
const zero = (c) => c.db === 0 && c.renders === 0;
R.ok = R.M1.ok && R.M1determinism.changed.length === 0 && R.M1determinism.afterRestartIdentical === R.M1determinism.of
  && R.M2.every((r) => r.ok) && R.M2browser.every((r) => r.ok)
  && R.M3.every((r) => zero(r.req2to50) && (!r.prerendered || zero(r.first))) && zero(R.M3restart)
  && R.security.countersWithoutToken === 404 && R.security.countersWrongToken === 404 && R.security.unknownSlug === 404
  && /noindex/.test(R.security.robotsHeader) && /noindex/.test(R.security.assetRobots);
console.log('ok', R.ok);
process.exitCode = R.ok ? 0 : 1;
