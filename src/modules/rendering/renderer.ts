// Chromium renderer (INVITATION-RENDERING-ENGINE §9; D2, D3, D47). Swappable host behind
// renderToPdf(html, preset) / renderToImage(html, preset):
//   - RENDERER=local: a local Chrome/Chromium (CHROMIUM_PATH, or Playwright's cached Chrome for
//     Testing build) driven by puppeteer-core — development, CI and the Gate 1 PoC environment;
//   - RENDERER=sparticuz: host A (Vercel Function + @sparticuz/chromium). Not exercised locally:
//     the host-A re-run is PENDING TECHNICAL VALIDATION (cloud testing is not authorised).
// Isolation: HTML in through page.setContent(); JavaScript off; request interception fulfils only
// internal asset IDs from the private store and data: URIs, blocks everything else; a fresh
// incognito context per render, so no cookies, storage or credentials ever reach the page.
import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import puppeteer, { type Browser } from "puppeteer-core";
import { env } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { timed } from "../../lib/metrics.ts";
import { INTERNAL_ASSET_ORIGIN } from "./compose.ts";

export type Preset = "a5" | "a4" | "story" | "portrait" | "og";
export const PRESETS: Record<Preset, { kind: "pdf" | "png" | "jpeg"; width: number; height: number; dpr: number; quality?: number }> = {
  a5: { kind: "pdf", width: 559, height: 794, dpr: 1 },
  a4: { kind: "pdf", width: 794, height: 1123, dpr: 1 },
  story: { kind: "png", width: 540, height: 960, dpr: 2 },
  portrait: { kind: "png", width: 540, height: 675, dpr: 2 },
  og: { kind: "jpeg", width: 1200, height: 630, dpr: 1, quality: 82 },
};

export type AssetFetcher = (assetId: string) => Promise<{ body: Buffer; contentType: string } | null>;
export type RenderLog = { url: string; action: "fulfilled" | "missing" | "blocked" }[];

export const RENDER_ARGS = ["--font-render-hinting=none", "--disable-lcd-text", "--force-color-profile=srgb", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking", "--disable-sync", "--metrics-recording-only", "--mute-audio"];

export function findLocalChrome() {
  const configured = env().CHROMIUM_PATH;
  if (configured) return configured;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright"), path.join(os.homedir(), ".cache", "ms-playwright"), path.join(os.homedir(), "Library", "Caches", "ms-playwright")].filter(Boolean) as string[];
  for (const root of roots) {
    if (!fs.existsSync(/*turbopackIgnore: true*/ root)) continue;
    const dirs = fs.readdirSync(/*turbopackIgnore: true*/ root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const d of dirs) for (const rel of ["chrome-win64/chrome.exe", "chrome-win/chrome.exe", "chrome-linux64/chrome", "chrome-linux/chrome", "chrome-mac/Chromium.app/Contents/MacOS/Chromium", "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"]) {
      const p = path.join(/*turbopackIgnore: true*/ root, d, rel);
      if (fs.existsSync(p)) return p;
    }
  }
  throw new AppError("RENDER_FAILED", "No local Chromium found: set CHROMIUM_PATH or run `npx playwright install chromium` once.");
}

const g = globalThis as unknown as { __aamBrowser?: Promise<Browser> };

async function launch(): Promise<Browser> {
  if (env().RENDERER === "sparticuz") {
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, ...RENDER_ARGS], headless: true });
  }
  return puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: RENDER_ARGS });
}

async function browser(): Promise<Browser> {
  if (g.__aamBrowser) {
    const b = await g.__aamBrowser.catch(() => null);
    if (b?.connected) return b;
  }
  g.__aamBrowser = launch();
  return g.__aamBrowser;
}

export async function closeRenderer() {
  const b = await g.__aamBrowser?.catch(() => null);
  g.__aamBrowser = undefined;
  await b?.close().catch(() => {});
}

// Tags PNG pixels as sRGB (the page is rendered with --force-color-profile=srgb).
export function tagSrgb(png: Buffer) {
  const ihdrEnd = 8 + 4 + 4 + png.readUInt32BE(8) + 4;
  const data = Buffer.from([0]);
  const type = Buffer.from("sRGB", "latin1");
  const len = Buffer.alloc(4); len.writeUInt32BE(1);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([type, data])) >>> 0);
  return Buffer.concat([png.subarray(0, ihdrEnd), len, type, data, crc, png.subarray(ihdrEnd)]);
}

async function renderOnce(html: string, preset: Preset, getAsset: AssetFetcher | undefined, log: RenderLog) {
  const p = PRESETS[preset];
  const b = await browser();
  const ctx = await b.createBrowserContext();
  const page = await ctx.newPage();
  try {
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width: p.width, height: p.height, deviceScaleFactor: p.dpr });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setRequestInterception(true);
    page.on("request", async (req) => {
      const url = req.url();
      try {
        if (url.startsWith("data:")) return void (await req.continue());
        if (url.startsWith(`${INTERNAL_ASSET_ORIGIN}/`)) {
          const a = getAsset ? await getAsset(decodeURIComponent(url.slice(INTERNAL_ASSET_ORIGIN.length + 1))) : null;
          log.push({ url: `${INTERNAL_ASSET_ORIGIN}/…`, action: a ? "fulfilled" : "missing" });
          return void (await (a ? req.respond({ status: 200, contentType: a.contentType, body: a.body }) : req.respond({ status: 404, body: "" })));
        }
        log.push({ url: new URL(url).origin, action: "blocked" });
        await req.abort("blockedbyclient");
      } catch { /* request already handled (page closing) */ }
    });
    await page.setContent(html, { waitUntil: "load", timeout: LIMITS.exportTimeoutMs });
    // Determinism: fonts ready and images decoded before capture (JS is off for page scripts;
    // evaluate() runs in an isolated world controlled by us).
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
    });
    if (p.kind === "pdf") return Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: false, timeout: LIMITS.exportTimeoutMs }));
    const img = Buffer.from(await page.screenshot({ type: p.kind, quality: p.quality, fullPage: false, captureBeyondViewport: false }));
    return p.kind === "png" ? tagSrgb(img) : img;
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function render(html: string, preset: Preset, opts: { getAsset?: AssetFetcher; log?: RenderLog } = {}) {
  const log = opts.log ?? [];
  let last: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      let timer: NodeJS.Timeout | undefined;
      return await timed("render", { preset, attempt: String(attempt) }, () => Promise.race([
        renderOnce(html, preset, opts.getAsset, log),
        new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error("render timeout")), LIMITS.exportTimeoutMs + 5000); }),
      ]).finally(() => clearTimeout(timer)));
    } catch (e) {
      last = e;
      await closeRenderer(); // a crashed or hung browser is replaced before the retry
    }
  }
  throw new AppError("RENDER_FAILED", "The file could not be generated. Please try again.", { cause: String((last as Error)?.message ?? last).slice(0, 120) });
}

export const renderToPdf = (html: string, preset: "a5" | "a4", o?: { getAsset?: AssetFetcher; log?: RenderLog }) => render(html, preset, o);
export const renderToImage = (html: string, preset: "story" | "portrait" | "og", o?: { getAsset?: AssetFetcher; log?: RenderLog }) => render(html, preset, o);

// Font bytes as data URIs for the print shell (read once per process).
const fontCache = new Map<string, string>();
export function fontDataUri(file: string) {
  let v = fontCache.get(file);
  if (!v) {
    if (!/^[A-Za-z0-9-]+\.ttf$/.test(file)) throw new Error("bad font file name");
    v = `data:font/ttf;base64,${fs.readFileSync(path.join(process.cwd(), "public", "fonts", file)).toString("base64")}`;
    fontCache.set(file, v);
  }
  return v;
}
