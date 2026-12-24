// Real-browser journey against a RUNNING local server (seeded): sign in through the UI with the
// emailed code, open the dashboard and every builder step, the share page and a guest page, and
// fail on any CSP violation, page error or failed same-origin request. Screenshots are written to
// .data/screens for human review (they are not committed).
//   BASE_URL=http://localhost:3000 npm run test:e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";
import crypto from "node:crypto";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import "../../scripts/load-env.ts";
import { findLocalChrome } from "../../src/modules/rendering/renderer.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUTBOX = path.join(process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data"), "outbox");
const SHOTS = path.join(process.cwd(), ".data", "screens");
let browser: Browser, page: Page, dbc: pg.Client;
const problems: string[] = [];
let draftId = "", publishedId = "", slug = "";

before(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  dbc = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await dbc.connect();
  // Local synthetic test data: start from fresh shared rate-limit counters so reruns are deterministic.
  await dbc.query(`DELETE FROM "RateLimitBucket"`);
  const s = await dbc.query(`SELECT s.slug, i."celebrationId" FROM "Slug" s JOIN "Invitation" i ON i.id = s."invitationId" JOIN "Celebration" c ON c.id = i."celebrationId" WHERE c."deletedAt" IS NULL AND s.status = 'ACTIVE' AND i.status = 'PUBLISHED' ORDER BY s."createdAt" DESC LIMIT 1`);
  slug = s.rows[0].slug; publishedId = s.rows[0].celebrationId;
  draftId = (await dbc.query(`SELECT c.id FROM "Celebration" c JOIN "Membership" m ON m."celebrationId" = c.id JOIN "user" u ON u.id = m."userId" WHERE u.email = 'creator@example.test' AND c.type = 'ENGAGEMENT' AND c."deletedAt" IS NULL LIMIT 1`)).rows[0].id;
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: ["--no-first-run"] });
  page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("console", (m) => { if (m.type() === "error" || /Content Security Policy|Refused to/i.test(m.text())) problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`pageerror: ${(e as Error).message}`));
  page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.evaluateOnNewDocument(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`)));
});
after(async () => { await browser?.close(); await dbc?.end(); });

// After sign-in: on first use the welcome step asks for the (draft ⚖️) notice consents through the
// real UI; afterwards it forwards straight to the dashboard.
async function passWelcome(p: Page) {
  await p.waitForFunction(() => location.pathname === "/dashboard" || document.querySelector("main input[type=checkbox]"), { timeout: 30_000 });
  if (!(await p.$("main input[type=checkbox]"))) return;
  await shot("02-welcome", p);
  for (const cb of await p.$$("main input[type=checkbox]")) await cb.click();
  await p.click("main form button.btn-primary");
  await p.waitForFunction(() => location.pathname === "/dashboard" || /Go to my invitations/.test(document.body.innerText), { timeout: 30_000 });
  for (const b of await p.$$("button")) if (/Go to my invitations/.test(await b.evaluate((e) => e.textContent ?? ""))) { await b.click(); break; }
  await p.waitForFunction(() => location.pathname === "/dashboard", { timeout: 30_000 });
}
const shot = (name: string, p: Page = page) => p.screenshot({ path: path.join(SHOTS, `${name}.png`) as `${string}.png`, fullPage: true });
const latestCode = (to: string) => fs.readdirSync(OUTBOX).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8"))).filter((m) => m.to === to).sort((a, b) => (a.at < b.at ? 1 : -1))[0];

test("landing renders without CSP violations or errors", async () => {
  await page.goto(BASE + "/", { waitUntil: "networkidle0" });
  await shot("01-landing");
  assert.deepEqual(problems, []);
});

test("sign in through the UI with the emailed code", async () => {
  await page.goto(BASE + "/sign-in", { waitUntil: "networkidle0" });
  const before = latestCode("creator@example.test")?.at ?? "";
  await page.type("#email", "creator@example.test");
  await page.click("main form button.btn-primary");
  await page.waitForSelector("#code", { timeout: 15_000 });
  const mail = latestCode("creator@example.test");
  assert.ok(mail.at > before, "a new code email arrived in the dev outbox");
  await page.type("#code", /\b(\d{6})\b/.exec(mail.text)![1]);
  await page.click("main form button.btn-primary");
  await passWelcome(page);
  await page.waitForFunction(() => location.pathname === "/dashboard" && /My invitations/.test(document.body.innerText), { timeout: 30_000 });
  await page.waitForNetworkIdle({ idleTime: 300 });
  assert.match(page.url(), /\/dashboard/);
  await shot("03-dashboard");
  assert.match(await page.content(), /Anushree|अनुश्री/);
  assert.deepEqual(problems, []);
});

test("every builder step, the preview and the share page load and hydrate cleanly", async () => {
  for (const step of ["basics", "names", "events", "family", "words", "design", "photos"]) {
    await page.goto(`${BASE}/c/${draftId}/edit/${step}`, { waitUntil: "networkidle0" });
    // Visible text only: the RSC payload always embeds the not-found template.
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /Page not found|Something went wrong/, step);
    if (step !== "basics") {
      const frame = page.frames().find((f) => f.url().includes("/frame?"));
      assert.ok(frame, `${step}: preview frame present`);
      assert.match(await frame!.evaluate(() => document.body.innerText), /Aarav/, `${step}: preview renders the draft`);
    }
    await shot(`04-edit-${step}`);
  }
  await page.goto(`${BASE}/c/${publishedId}/share`, { waitUntil: "networkidle0" });
  await shot("05-share");
  assert.match(await page.content(), new RegExp(slug));
  await page.goto(`${BASE}/c/${publishedId}/preview`, { waitUntil: "networkidle0" });
  await shot("06-preview");
  assert.deepEqual(problems, []);
});

test("a builder edit saves, moves to the next step, and survives a reload", async () => {
  await page.goto(`${BASE}/c/${draftId}/edit/words`, { waitUntil: "networkidle0" });
  const area = await page.$("textarea");
  assert.ok(area, "words step has a text area");
  await area!.click({ count: 3 });
  await page.keyboard.press("Delete");
  await area!.type("Synthetic browser-test wording.");
  let clicked = false;
  for (const b of await page.$$("button")) { if (/Save and continue/.test(await b.evaluate((e) => e.textContent ?? ""))) { await b.click(); clicked = true; break; } }
  assert.ok(clicked, "a Save and continue button exists");
  await page.waitForFunction(() => location.pathname.endsWith("/edit/review"), { timeout: 20_000 });
  await page.goto(`${BASE}/c/${draftId}/edit/words`, { waitUntil: "networkidle0" });
  const values = await page.$$eval("textarea", (els) => els.map((e) => (e as HTMLTextAreaElement).value));
  assert.ok(values.includes("Synthetic browser-test wording."), JSON.stringify(values));
  const frame = page.frames().find((f) => f.url().includes("/frame?"));
  assert.match(await frame!.evaluate(() => document.body.innerText), /Synthetic browser-test wording\./, "preview shows the saved text");
  assert.deepEqual(problems, []);
});

test("autosave: an edit is saved without pressing Save and survives a reload; sections can be hidden and reordered", async () => {
  await page.goto(`${BASE}/c/${draftId}/edit/words`, { waitUntil: "networkidle0" });
  const area = (await page.$("textarea"))!;
  await area.click({ count: 3 });
  await page.keyboard.press("Delete");
  await area.type("Autosaved synthetic wording.");
  await page.waitForFunction(() => /All changes saved/.test(document.querySelector('[role="status"]')?.textContent ?? ""), { timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle0" });
  const values = await page.$$eval("textarea", (els) => els.map((e) => (e as HTMLTextAreaElement).value));
  assert.ok(values.includes("Autosaved synthetic wording."), JSON.stringify(values));

  await page.goto(`${BASE}/c/${draftId}/edit/design`, { waitUntil: "networkidle0" });
  for (const l of await page.$$("label")) if (/^Blessing$/.test((await l.evaluate((e) => e.textContent ?? "")).trim())) { await l.click(); break; }
  await page.click('button[aria-label="Move Letter up"]');
  await page.waitForFunction(() => /All changes saved/.test(document.querySelector('[role="status"]')?.textContent ?? ""), { timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle0" });
  const order = await page.$$eval('ol[aria-label="Section order"] li', (els) => els.map((e) => e.textContent ?? ""));
  assert.match(order[1] ?? "", /Letter/, JSON.stringify(order));
  assert.match(order.join("|"), /Blessing \(hidden\)/);
  const blessingChecked = await page.evaluate(() => [...document.querySelectorAll("label")].find((l) => l.textContent?.trim() === "Blessing")?.querySelector("input")?.checked);
  assert.equal(blessingChecked, false);
  // Restore the defaults so later runs start from the same state.
  for (const l of await page.$$("label")) if (/^Blessing$/.test((await l.evaluate((e) => e.textContent ?? "")).trim())) { await l.click(); break; }
  for (const b of await page.$$("button")) if (/Use the design.s order/.test(await b.evaluate((e) => e.textContent ?? ""))) { await b.click(); break; }
  await page.waitForFunction(() => /All changes saved/.test(document.querySelector('[role="status"]')?.textContent ?? ""), { timeout: 15_000 });
  assert.deepEqual(problems, []);
});

test("guest page on a phone viewport: renders, no CSP violations", async () => {
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  await page.goto(`${BASE}/i/${slug}`, { waitUntil: "networkidle0" });
  await shot("07-guest-mobile");
  const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family); });
  assert.ok(fontsOk.length > 0, "web fonts loaded");
  // The countdown follows the invitation's numerals: no Latin digits in the Marathi version.
  const countdown = await page.$$eval("article[data-locale=mr] .countdown:not([hidden])", (els) => els.map((e) => e.textContent ?? ""));
  assert.ok(countdown.length > 0, "Marathi countdown shown");
  for (const t of countdown) assert.doesNotMatch(t, /[0-9]/, `Latin digits in Marathi countdown: ${t}`);
  assert.deepEqual(problems, []);
});

// RFC 6238 TOTP (SHA-1, 30 s, 6 digits) for the synthetic admin's freshly enrolled secret.
function totp(base32: string, at = Date.now()) {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of base32.replace(/=+$/, "").toUpperCase()) bits += alpha.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8);
  ctr.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const mac = crypto.createHmac("sha1", key).update(ctr).digest();
  const o = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

async function clearAndType(p: Page, selector: string, text: string) {
  await p.$eval(selector, (e) => { (e as HTMLInputElement).select(); });
  await p.keyboard.press("Backspace");
  await p.type(selector, text);
}

test("guest page: the entrance animation does not leave the names cropped", async () => {
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  const names = async (motion: "reduce" | "no-preference", css = "") => {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: motion }]);
    await page.goto(`${BASE}/i/${slug}`, { waitUntil: "networkidle0" });
    if (css) await page.evaluate((c) => { const s = new CSSStyleSheet(); s.replaceSync(c); document.adoptedStyleSheets = [s]; }, css);
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))); });
    const animated = await page.evaluate(() => document.getAnimations().length);
    const r = await page.$eval("article[data-locale=mr] .names", (e) => { const b = e.getBoundingClientRect(); return { x: 0, y: b.top + scrollY - 30, width: innerWidth, height: b.height + 60 }; });
    return { animated, px: await sharp(Buffer.from(await page.screenshot({ clip: r }))).greyscale().raw().toBuffer() };
  };
  try {
    const still = await names("reduce"), moved = await names("no-preference");
    // Ink that is there without the animation and missing after it. Smoothing differs by shades, not by ink.
    const lost = (px: Buffer) => { let n = 0; for (let i = 0; i < px.length; i++) if (still.px[i] < 90 && px[i] > 200) n++; return n; };
    assert.ok(moved.animated > 0, "the animation ran");
    assert.equal(moved.px.length, still.px.length);
    const cropped = lost((await names("no-preference", ".s-web .names .pname{clip-path:inset(0)!important}")).px);
    assert.ok(cropped > 100, `the measurement notices cropping (${cropped} px)`);
    assert.equal(lost(moved.px), 0, "vowel signs above the line must not be cropped");
  } finally { await page.emulateMediaFeatures([]); }
});

test("admin: TOTP enrolment, then a step-up unlocks the console and is audited", async () => {
  // Start from an un-enrolled synthetic admin so the journey can be rerun (local test data only).
  const admin = (await dbc.query(`SELECT id FROM "user" WHERE email = 'admin@example.test'`)).rows[0];
  assert.ok(admin, "seeded synthetic admin (npm run db:seed)");
  await dbc.query(`DELETE FROM "twoFactor" WHERE "userId" = $1`, [admin.id]);
  await dbc.query(`UPDATE "user" SET "twoFactorEnabled" = false WHERE id = $1`, [admin.id]);
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  p.on("pageerror", (e) => problems.push(`pageerror: ${(e as Error).message}`));
  // Outstanding requests, reported if the page never goes network-idle.
  const pending = new Map<string, number>();
  p.on("request", (r) => pending.set(r.url(), Date.now()));
  for (const ev of ["requestfinished", "requestfailed"] as const) p.on(ev, (r) => pending.delete(r.url()));
  let secret = "";
  p.on("response", async (r) => { if (r.url().includes("/api/auth/two-factor/enable") && r.ok()) secret = new URL((await r.json()).totpURI).searchParams.get("secret") ?? ""; });
  try {
    await p.setViewport({ width: 1280, height: 900 });
    await p.goto(BASE + "/sign-in", { waitUntil: "networkidle0" });
    await p.type("#email", "admin@example.test");
    await p.click("main form button.btn-primary");
    await p.waitForSelector("#code", { timeout: 15_000 });
    await p.type("#code", /\b(\d{6})\b/.exec(latestCode("admin@example.test").text)![1]);
    await p.click("main form button.btn-primary");
    await passWelcome(p);
    // Let the dashboard's link prefetches finish first: requests abandoned by a navigation are never
    // reported to Puppeteer, which then waits forever for "network idle" on the next page.
    await p.waitForNetworkIdle({ idleTime: 300 });
    await p.goto(BASE + "/admin", { waitUntil: "networkidle0" });
    await p.waitForFunction(() => location.pathname === "/admin/verify", { timeout: 15_000 });
    for (const b of await p.$$("button")) if (/Set up two-step verification/.test(await b.evaluate((e) => e.textContent ?? ""))) { await b.click(); break; }
    await p.waitForSelector('input[aria-label="6-digit code"]', { timeout: 15_000 });
    assert.match(secret, /^[A-Z2-7]+=*$/, "TOTP secret issued");
    await p.type('input[aria-label="6-digit code"]', totp(secret));
    await p.click("main form button.btn-primary");
    await p.waitForSelector('input[autocomplete="one-time-code"]', { timeout: 20_000 });
    await p.screenshot({ path: path.join(SHOTS, "08-admin-verify.png") as `${string}.png` });
    // A wrong code is refused; the right one unlocks /admin.
    await clearAndType(p, 'input[autocomplete="one-time-code"]', "000000");
    await p.click("main form button.btn-primary");
    await p.waitForFunction(() => /didn.t work/.test(document.body.innerText), { timeout: 15_000 });
    await clearAndType(p, 'input[autocomplete="one-time-code"]', totp(secret));
    await p.click("main form button.btn-primary");
    await p.waitForFunction(() => location.pathname === "/admin", { timeout: 20_000 });
    await p.waitForNetworkIdle({ idleTime: 300 }).catch((e) => { throw new Error(`not idle; pending: ${[...pending].map(([u, t]) => `${u.replace(BASE, "")} (${Date.now() - t} ms)`).join(", ")}`, { cause: e }); });
    await p.screenshot({ path: path.join(SHOTS, "09-admin.png") as `${string}.png`, fullPage: true });
    assert.doesNotMatch(await p.evaluate(() => document.body.innerText), /Page not found/);
    const audit = await dbc.query(`SELECT count(*)::int AS n FROM "AuditLog" WHERE action = 'admin.stepup'`);
    assert.ok(audit.rows[0].n >= 1, "step-up recorded in the audit log");
    assert.deepEqual(problems, []);
  } catch (e) {
    // Leave evidence for a person: where the journey stopped and what the page showed.
    await p.screenshot({ path: path.join(SHOTS, "admin-failure.png") as `${string}.png` }).catch(() => {});
    throw new Error(`admin journey stopped at ${p.url()}: ${(e as Error).message}`, { cause: e });
  } finally { await ctx.close(); }
});
