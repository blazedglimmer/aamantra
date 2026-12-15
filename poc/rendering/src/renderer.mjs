// Renderer contract (INVITATION-RENDERING-ENGINE §9; D47): HTML in via page.setContent(),
// JS disabled, request interception fulfils internal asset IDs from the private store and
// blocks every other request; no cookies/credentials. Same code runs locally (puppeteer-core
// driving the pinned Chrome for Testing) and on host A (@sparticuz/chromium on Vercel).
import puppeteer from 'puppeteer-core';
import zlib from 'node:zlib';

// Insert an sRGB chunk (rendering intent 0, perceptual) after IHDR. Pixels are already sRGB
// (--force-color-profile=srgb); this tags them so viewers do not guess.
export function tagSrgb(png) {
  const ihdrEnd = 8 + 4 + 4 + png.readUInt32BE(8) + 4;
  const data = Buffer.from([0]); const type = Buffer.from('sRGB', 'latin1');
  const len = Buffer.alloc(4); len.writeUInt32BE(1); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([type, data])) >>> 0);
  return Buffer.concat([png.subarray(0, ihdrEnd), len, type, data, crc, png.subarray(ihdrEnd)]);
}
import { INTERNAL_ASSET_ORIGIN } from './shells.mjs';

export const PRESETS = {
  a5: { kind: 'pdf', width: 559, height: 794 },
  a4: { kind: 'pdf', width: 794, height: 1123 },
  story: { kind: 'png', width: 540, height: 960, dpr: 2 },
  portrait: { kind: 'png', width: 540, height: 675, dpr: 2 },
  og: { kind: 'jpeg', width: 1200, height: 630, dpr: 1, quality: 82 },
  web390: { kind: 'png', width: 390, height: 844, dpr: 2, fullPage: true },
};

export async function launchLocal() {
  const { chromium } = await import('playwright');
  return puppeteer.launch({ executablePath: chromium.executablePath(), headless: true, args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'] });
}

// getAsset(id) -> { body: Buffer, contentType } | null  (server-side read of the private store)
/**
 * @param {import('puppeteer-core').Browser} browser
 * @param {string} html
 * @param {string} presetName
 * @param {{ getAsset?: (id: string) => Promise<{ body: Buffer, contentType: string } | null> | { body: Buffer, contentType: string } | null, js?: boolean, log?: any[] }} [options]
 */
export async function render(browser, html, presetName, { getAsset, js = false, log = [] } = {}) {
  const preset = PRESETS[presetName];
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  try {
    await page.setJavaScriptEnabled(js);
    await page.setViewport({ width: preset.width, height: preset.height, deviceScaleFactor: preset.dpr ?? 1 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      const url = req.url();
      if (url.startsWith('data:')) return req.continue();
      if (url.startsWith(INTERNAL_ASSET_ORIGIN + '/')) {
        const a = getAsset ? await getAsset(url.slice(INTERNAL_ASSET_ORIGIN.length + 1)) : null;
        log.push({ url, action: a ? 'fulfilled' : 'missing' });
        return a ? req.respond({ status: 200, contentType: a.contentType, body: a.body }) : req.respond({ status: 404, body: '' });
      }
      log.push({ url, action: 'blocked' });
      return req.abort('blockedbyclient');
    });
    await page.setContent(html, { waitUntil: 'load', timeout: 15000 });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => (i.decode ? i.decode().catch(() => {}) : null))); });
    if (preset.kind === 'pdf') return Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: false }));
    const img = Buffer.from(await page.screenshot({ type: preset.kind, quality: preset.quality, fullPage: !!preset.fullPage, captureBeyondViewport: false }));
    return preset.kind === 'png' ? tagSrgb(img) : img;
  } finally { await ctx.close(); }
}
