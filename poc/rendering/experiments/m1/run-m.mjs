// M1–M3 for one experiment app, same rules as scripts/m-tests.mjs (SYSTEM-ARCHITECTURE §6.3), plus
// diagnostics: HTML bytes, external scripts, and CSP violations actually reported by Chromium.
// Usage (from poc/rendering, after `next build` in the app): node experiments/m1/run-m.mjs <app-dir> <label>
// Servers are started as child processes of this script and stopped by their own handle (exact PID).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { csp } from '../../src/web-shell.mjs';
const G = path.resolve(process.argv[2]); const LABEL = process.argv[3] ?? path.basename(G);
const NEXT = path.resolve(import.meta.dirname, 'node_modules/next/dist/bin/next');
const TOKEN = crypto.randomBytes(24).toString('hex');
const BASE = 'http://localhost:3100';
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', POC_INTERNAL_TOKEN: TOKEN, POC_PUBLIC_BASE: BASE, POC_MEDIA_ORIGIN: BASE };
const SLUGS = ['f1', 'f2', 'f3'].flatMap((f) => ['mr', 'en', 'hi', 'gu'].map((l) => `${f}-${l}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pids = [];
function start(cmd, port) {
  const p = spawn(process.execPath, [NEXT, cmd, '-p', String(port)], { cwd: G, env, stdio: ['ignore', 'pipe', 'pipe'] });
  pids.push(p.pid); let log = ''; p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d)); p.log = () => log; return p;
}
async function waitUp(url) { for (let i = 0; i < 240; i++) { try { const r = await fetch(url); if (r.status) return; } catch {} await sleep(500); } throw new Error('server did not start ' + url); }
const stop = async (p) => { p.kill(); await sleep(1500); };
const counters = async (port) => (await fetch(`http://localhost:${port}/internal/counters`, { headers: { authorization: `Bearer ${TOKEN}` } })).json();
const normalise = (html) => html.replace(/\/assets\/(inv|islands)\.[0-9a-f]{10}\./g, '/assets/$1.HASH.');

const R = { label: LABEL, app: path.relative(path.resolve(import.meta.dirname, '../..'), G), M1: {}, M2: [], M3: [], security: {}, diag: {} };
let srv = start('start', 3100); await waitUp(`${BASE}/i/f1-mr`);
const prod = {}; const headers = {}; const firstReq = {};
for (const s of SLUGS) { const a = await counters(3100); const r = await fetch(`${BASE}/i/${s}`); prod[s] = await r.text(); headers[s] = Object.fromEntries(r.headers); headers[s].status = r.status; const b = await counters(3100); firstReq[s] = { db: b.dbQueries - a.dbQueries, renders: b.renders - a.renders }; }
for (const s of SLUGS) {
  const c1 = await counters(3100); const t = [];
  for (let i = 0; i < 49; i++) { const t0 = performance.now(); const r = await fetch(`${BASE}/i/${s}`); await r.arrayBuffer(); t.push(performance.now() - t0); }
  const c2 = await counters(3100); t.sort((a, b) => a - b);
  R.M3.push({ slug: s, prerendered: !s.startsWith('f3'), first: firstReq[s], req2to50: { db: c2.dbQueries - c1.dbQueries, renders: c2.renders - c1.renders }, p50ms: +t[24].toFixed(1), p95ms: +t[46].toFixed(1) });
}
R.security.countersWithoutToken = (await fetch(`${BASE}/internal/counters`)).status;
R.security.countersWrongToken = (await fetch(`${BASE}/internal/counters`, { headers: { authorization: 'Bearer nope' } })).status;
R.security.unknownSlug = (await fetch(`${BASE}/i/does-not-exist`)).status;
R.security.robotsHeader = headers['f1-mr']['x-robots-tag'];
R.security.statuses = [...new Set(SLUGS.map((s) => headers[s].status))];

// Diagnostics in a real browser with the served CSP: violations, external scripts, visible content.
const browser = await chromium.launch();
R.diag.pages = [];
for (const s of ['f1-mr', 'f3-mr', 'f2-en']) {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); const violations = []; const scripts = [];
  page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text().slice(0, 160)); });
  page.on('request', (rq) => { if (rq.resourceType() === 'script') scripts.push(new URL(rq.url()).pathname); });
  await page.goto(`${BASE}/i/${s}`, { waitUntil: 'networkidle' });
  const info = await page.evaluate(() => ({ articles: document.querySelectorAll('article.inv').length, visibleLocale: [...document.querySelectorAll('article.inv')].find((a) => !a.hidden)?.dataset.locale, title: document.title }));
  // Island check: click the EN toggle; with a working island the EN article becomes visible without navigation.
  const before = page.url(); await page.click('nav.langs a[data-lang="en"]').catch(() => {}); await sleep(300);
  const after = await page.evaluate(() => [...document.querySelectorAll('article.inv')].find((a) => !a.hidden)?.dataset.locale);
  R.diag.pages.push({ slug: s, htmlBytes: Buffer.byteLength(prod[s]), cspViolations: violations.length, violationSamples: [...new Set(violations)].slice(0, 3), scriptRequests: scripts.length, scriptPaths: [...new Set(scripts)].slice(0, 8), ...info, islandToggleWorked: after === 'en' && page.url() !== before });
  await ctx.close();
}
await stop(srv);
// Restart ("new instance"): in-memory cache gone.
srv = start('start', 3100); await waitUp(`${BASE}/i/f1-mr`);
{ const c0 = await counters(3100); for (const s of SLUGS) await (await fetch(`${BASE}/i/${s}`)).text(); const c1 = await counters(3100); R.M3restart = { db: c1.dbQueries - c0.dbQueries, renders: c1.renders - c0.renders }; }
await stop(srv);

// M1: dev vs prod identical after normalising hashed asset URLs (as written).
srv = start('dev', 3101); await waitUp('http://localhost:3101/i/f1-mr');
const devDiff = []; let sample;
for (const s of SLUGS) { const d = await (await fetch(`http://localhost:3101/i/${s}`)).text(); if (normalise(d) !== normalise(prod[s])) { devDiff.push(s); sample ??= { slug: s, devBytes: d.length, prodBytes: prod[s].length, devInlineScripts: (d.match(/<script(?![^>]*\bsrc=)[^>]*>/g) ?? []).length }; } }
await stop(srv);
R.M1 = { slugs: SLUGS.length, devProdDifferent: devDiff, firstDifference: sample, ok: devDiff.length === 0 };

// M2: parse every page; inline code counts; CSP exact match.
const page = await browser.newPage();
for (const s of SLUGS) {
  const counts = await page.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); const all = [...d.querySelectorAll('*')];
    return { inlineScripts: d.querySelectorAll('script:not([src])').length, onAttrs: all.reduce((n, e) => n + [...e.attributes].filter((a) => /^on/i.test(a.name)).length, 0), styleEls: d.querySelectorAll('style').length, styleAttrs: d.querySelectorAll('[style]').length, scripts: d.querySelectorAll('script[src]').length }; }, prod[s]);
  const cspOk = headers[s]['content-security-policy'] === csp(BASE);
  R.M2.push({ slug: s, ...counts, cspOk, ok: !counts.inlineScripts && !counts.onAttrs && !counts.styleEls && !counts.styleAttrs && cspOk });
}
await browser.close();
R.pidsStarted = pids;
const OUT = path.resolve(import.meta.dirname, `logs/m-${LABEL}.json`);
fs.writeFileSync(OUT, JSON.stringify(R, null, 1));
const m3bad = R.M3.filter((r) => r.req2to50.db || r.req2to50.renders).map((r) => r.slug);
console.log(JSON.stringify({ label: LABEL, M1: { ok: R.M1.ok, devProdDifferent: devDiff.length, firstDifference: sample },
  M2: { ok: `${R.M2.filter((r) => r.ok).length}/${R.M2.length}`, firstFail: R.M2.find((r) => !r.ok) ?? null },
  M3: { req2to50Nonzero: m3bad, first: R.M3.map((r) => `${r.slug}:${r.first.db}/${r.first.renders}`).join(' '), p50: R.M3.map((r) => r.p50ms).join(' '), restart: R.M3restart },
  security: R.security, diag: R.diag.pages }, null, 1));
