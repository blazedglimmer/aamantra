// Host A render endpoint (token-gated; 404 otherwise). puppeteer-core + @sparticuz/chromium on
// Vercel; a local Chromium path elsewhere. Contract: HTML via setContent, JS off, interception.
import { connection } from 'next/server';
import puppeteer from 'puppeteer-core';
import { FIXTURES } from '../../../../lib/fixtures.mjs';
import { printShell, INTERNAL_ASSET_ORIGIN } from '../../../../lib/print-shell.mjs';
import { TEST_ASSET_PNG_B64 } from '../../../../lib/test-asset.mjs';

const PRESETS = {
  a5: { kind: 'pdf', width: 559, height: 794 }, a4: { kind: 'pdf', width: 794, height: 1123 },
  story: { kind: 'png', width: 540, height: 960, dpr: 2 }, portrait: { kind: 'png', width: 540, height: 675, dpr: 2 },
  og: { kind: 'jpeg', width: 1200, height: 630, dpr: 1, quality: 82 },
};
let browserPromise; let instanceStarted = Date.now(); let renders = 0;
async function getBrowser() {
  if (!browserPromise) browserPromise = (async () => {
    if (process.env.VERCEL) {
      const chromium = (await import('@sparticuz/chromium')).default;
      return puppeteer.launch({ args: [...chromium.args, '--font-render-hinting=none', '--force-color-profile=srgb'], executablePath: await chromium.executablePath(), headless: true });
    }
    return puppeteer.launch({ executablePath: process.env.POC_CHROME_PATH, headless: true, args: ['--font-render-hinting=none', '--force-color-profile=srgb'] });
  })();
  return browserPromise;
}
// Private store stand-in: server-side asset lookup by ID (replace with the private Blob read when the PoC store exists).
async function getAsset(id) { return id === 'asset-couple-01' ? { body: Buffer.from(TEST_ASSET_PNG_B64, 'base64'), contentType: 'image/png' } : null; }

export async function GET(req, { params }) {
  await connection();
  const token = process.env.POC_INTERNAL_TOKEN;
  if (!token || token.length < 32 || req.headers.get('authorization') !== `Bearer ${token}`) return new Response('Not found', { status: 404 });
  const { preset: name } = await params; const preset = PRESETS[name];
  const u = new URL(req.url); const fx = FIXTURES[u.searchParams.get('fx') ?? 'F1']; const locale = u.searchParams.get('locale') ?? 'mr';
  if (!preset || !fx || !fx.locales.includes(locale)) return new Response('Not found', { status: 404 });
  const t0 = Date.now(); const cold = renders === 0;
  const browser = await getBrowser(); const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  const blocked = [];
  try {
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: preset.width, height: preset.height, deviceScaleFactor: preset.dpr ?? 1 });
    await page.setRequestInterception(true);
    page.on('request', async (q) => { const url = q.url(); if (url.startsWith('data:')) return q.continue(); if (url.startsWith(INTERNAL_ASSET_ORIGIN + '/')) { const a = await getAsset(url.slice(INTERNAL_ASSET_ORIGIN.length + 1)); return a ? q.respond({ status: 200, contentType: a.contentType, body: a.body }) : q.respond({ status: 404, body: '' }); } blocked.push(url); return q.abort('blockedbyclient'); });
    await page.setContent(await printShell({ idoc: fx, locale, surface: name }), { waitUntil: 'load', timeout: 15000 });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
    const body = preset.kind === 'pdf' ? await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }) : await page.screenshot({ type: preset.kind, quality: preset.quality });
    renders++;
    return new Response(Buffer.from(body), { headers: { 'content-type': preset.kind === 'pdf' ? 'application/pdf' : `image/${preset.kind}`, 'cache-control': 'no-store',
      'x-poc-render-ms': String(Date.now() - t0), 'x-poc-cold': String(cold), 'x-poc-instance-age-s': String(Math.round((Date.now() - instanceStarted) / 1000)),
      'x-poc-rss-mb': String(Math.round(process.memoryUsage().rss / 1048576)), 'x-poc-blocked': String(blocked.length) } });
  } finally { await ctx.close(); }
}
