// Font bytes a real browser downloads per page (UX §9 budget; D29 trigger), against a RUNNING local
// server (seeded). Cold cache per page. Results are printed as diagnostics and written to
// .data/font-budget.json; the limits asserted are the budget recorded in docs/FONT-BUDGET.md.
//   BASE_URL=http://localhost:3000 npm run test:e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import puppeteer, { type Browser } from "puppeteer-core";
import "../../scripts/load-env.ts";
import { findLocalChrome } from "../../src/modules/rendering/renderer.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let browser: Browser, slug = "";
const results: Record<string, { bytes: number; files: string[] }> = {};

// Budget (bytes of font files per page, cold cache): see docs/FONT-BUDGET.md for the reasoning.
export const BUDGET = { guestMarathi: 340 * 1024, guestEnglish: 120 * 1024, appUi: 100 * 1024, landing: 400 * 1024 };

before(async () => {
  const dbc = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await dbc.connect();
  slug = (await dbc.query(`SELECT s.slug FROM "Slug" s JOIN "Invitation" i ON i.id = s."invitationId" JOIN "Celebration" c ON c.id = i."celebrationId" WHERE c."deletedAt" IS NULL AND s.status = 'ACTIVE' AND i.status = 'PUBLISHED' ORDER BY s."createdAt" DESC LIMIT 1`)).rows[0].slug;
  await dbc.end();
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: ["--no-first-run"] });
});
after(async () => {
  await browser?.close();
  fs.mkdirSync(path.join(process.cwd(), ".data"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), ".data", "font-budget.json"), JSON.stringify(results, null, 2));
});

async function fontsFor(url: string, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.createBrowserContext(); // fresh cache
  const page = await ctx.newPage();
  await page.setViewport(viewport);
  const files: { url: string; bytes: number }[] = [];
  page.on("response", async (r) => {
    if (r.request().resourceType() !== "font") return;
    if (r.fromCache()) return; // count bytes actually transferred
    try { files.push({ url: new URL(r.url()).pathname, bytes: (await r.buffer()).length }); } catch { /* aborted */ }
  });
  await page.goto(url, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 300));
  await ctx.close();
  return { bytes: files.reduce((t, f) => t + f.bytes, 0), files: files.map((f) => `${f.url.split("/").pop()} ${f.bytes}`) };
}

test("guest page, Marathi (primary): font bytes within budget, no TTF", async (t) => {
  const r = await fontsFor(`${BASE}/i/${slug}`);
  results.guestMarathi = r;
  t.diagnostic(`guest mr: ${r.bytes} B — ${r.files.join(", ")}`);
  assert.ok(r.files.every((f) => f.includes(".woff2")), "only WOFF2 subsets");
  assert.ok(r.bytes <= BUDGET.guestMarathi, `${r.bytes} > ${BUDGET.guestMarathi}`);
});

test("guest page, English: no Devanagari font is downloaded", async (t) => {
  const r = await fontsFor(`${BASE}/i/${slug}/en`);
  results.guestEnglish = r;
  t.diagnostic(`guest en: ${r.bytes} B — ${r.files.join(", ")}`);
  assert.ok(!r.files.some((f) => f.includes(".deva.")), "no Devanagari subset on the English page");
  assert.ok(r.bytes <= BUDGET.guestEnglish, `${r.bytes} > ${BUDGET.guestEnglish}`);
});

test("app UI page (sign-in): Latin UI subsets only, within budget", async (t) => {
  const r = await fontsFor(`${BASE}/sign-in`, { width: 1280, height: 900 });
  results.signIn = r;
  t.diagnostic(`signIn: ${r.bytes} B — ${r.files.join(", ")}`);
  assert.ok(!r.files.some((f) => f.includes(".deva.")), "no Devanagari on an English UI page");
  assert.ok(r.bytes <= BUDGET.appUi, `${r.bytes} > ${BUDGET.appUi}`);
});

test("landing page (UI plus an embedded Marathi sample invitation): unique font files within budget", async (t) => {
  const r = await fontsFor(`${BASE}/`, { width: 1280, height: 900 });
  results.landing = r;
  t.diagnostic(`landing: ${r.bytes} B — ${r.files.join(", ")}`);
  // The page and its sample-invitation iframe request the same versioned URLs. On a cold cache Chrome
  // occasionally fetches one twice when both requests start before the first response is cached
  // (observed about 1 run in 6; docs/FONT-BUDGET.md). That is reported here, not counted: the budget
  // is on the distinct files the page needs.
  const unique = new Map(r.files.map((f) => [f.split(" ")[0], Number(f.split(" ")[1])]));
  const uniqueBytes = [...unique.values()].reduce((a, b) => a + b, 0);
  if (unique.size !== r.files.length) t.diagnostic(`cold-cache duplicate download: ${r.bytes - uniqueBytes} B extra`);
  assert.ok(uniqueBytes <= BUDGET.landing, `${uniqueBytes} > ${BUDGET.landing}`);
});
