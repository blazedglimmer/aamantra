// The whole product, click by click, against a RUNNING local server: a new bilingual invitation from
// the empty form to the guest page, approved by an admin with two-step verification, downloaded,
// updated, taken offline, brought back and finally taken down. Also: which auth endpoints are open.
//   BASE_URL=http://localhost:3000 npm run test:e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import puppeteer, { type Browser, type BrowserContext, type Page } from "puppeteer-core";
import { at, BASE, click, fill, goto, mails, sees, settle, shot, signIn, text, totp } from "./helpers.ts";
import { findLocalChrome } from "../../src/modules/rendering/renderer.ts";

const CREATOR = "creator@example.test", ADMIN = "admin@example.test";
let browser: Browser, creatorCtx: BrowserContext, adminCtx: BrowserContext, c: Page, a: Page, db: pg.Client;
let id = "", url = "", secret = "", backup: string[] = [], adminId = "", downloads = "";
const problems: string[] = [];

function watch(p: Page, who: string) {
  p.on("console", (m) => { if (m.type() === "error" && !/status of (4\d\d)/.test(m.text())) problems.push(`${who} console: ${m.text()}`); });
  p.on("pageerror", (e) => problems.push(`${who} pageerror: ${(e as Error).message}`));
  p.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 500) problems.push(`${who} HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
  p.on("dialog", (d) => void d.accept());
}
const code = async () => { const now = Date.now() % 30_000; if (now > 27_000) await new Promise((r) => setTimeout(r, 30_500 - now)); return totp(secret); };
const cookies = async (ctx: BrowserContext) => (await ctx.cookies()).map((x) => `${x.name}=${x.value}`).join("; ");
// Each step needs the one before: after a failure the rest fail at once instead of timing out.
let broken = "";
const stopAt = async (name: string, p: Page, fn: () => Promise<void>) => { assert.equal(broken, "", "an earlier step failed"); try { await fn(); } catch (e) { broken = name; await shot(p, `journey-failed-${name}`).catch(() => {}); throw new Error(`${(e as Error).message} (at ${new URL(p.url()).pathname})`, { cause: e }); } };

before(async () => {
  db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query(`DELETE FROM "RateLimitBucket"`);
  adminId = (await db.query(`SELECT id FROM "user" WHERE email = $1`, [ADMIN])).rows[0].id;
  // Local synthetic data: the admin starts un-enrolled so that the journey can be repeated.
  await db.query(`DELETE FROM "twoFactor" WHERE "userId" = $1`, [adminId]);
  await db.query(`UPDATE "user" SET "twoFactorEnabled" = false WHERE id = $1`, [adminId]);
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: ["--no-first-run"] });
  downloads = fs.mkdtempSync(path.join(os.tmpdir(), "aam-dl-"));
  creatorCtx = await browser.createBrowserContext({ downloadBehavior: { policy: "allow", downloadPath: downloads } });
  adminCtx = await browser.createBrowserContext();
  [c, a] = [await creatorCtx.newPage(), await adminCtx.newPage()];
  await c.setViewport({ width: 390, height: 844 }); // a phone: most families will use one
  await a.setViewport({ width: 1280, height: 900 });
  watch(c, "creator"); watch(a, "admin");
});
after(async () => {
  if (id) await db.query(`UPDATE "Celebration" SET "deletedAt" = timezone('utc', now()) WHERE id = $1`, [id]); // keep the seeded dashboard tidy
  await browser?.close(); await db?.end(); if (downloads) fs.rmSync(downloads, { recursive: true, force: true });
});

test("creator: new bilingual invitation on a phone, from the empty form to the review step", async () => stopAt("create", c, async () => {
  await signIn(c, CREATOR);
  await goto(c, "/c/new");
  await click(c, /^Create invitation$/);
  await at(c, /^\/c\/[0-9a-f-]{36}\/edit\/names$/);
  id = new URL(c.url()).pathname.split("/")[2];
  await settle(c);
  await fill(c, "Name 1 (English)", "Ketaki"); await fill(c, "Name 1 (मराठी)", "केतकी");
  await fill(c, "Name 2 (English)", "Nachiket"); await fill(c, "Name 2 (मराठी)", "नचिकेत");
  await click(c, /^Save and continue$/);
  await at(c, /edit\/design$/); // the design comes straight after the names
  await settle(c);
  await click(c, /^Show the preview$/);
  const frame = await c.waitForFrame((f) => f.url().includes("/frame?"), { timeout: 15_000 });
  await frame.waitForFunction(() => /केतकी/.test(document.body?.innerText ?? ""), { timeout: 15_000 });
  await shot(c, "10-phone-design");
  await click(c, /^Save and continue$/); // accepting the preselected design counts as choosing it
  await at(c, /edit\/events$/);
  await settle(c);
  await click(c, /Add a venue/);
  await fill(c, "Name (English)", "Test Mangal Karyalay", 0); await fill(c, "Name (मराठी)", "चाचणी मंगल कार्यालय", 0);
  await fill(c, "Name (English)", "Wedding", 1); await fill(c, "Name (मराठी)", "विवाह", 1);
  await c.$eval('input[type="date"]', (e) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!; set.call(e, "2027-11-21"); e.dispatchEvent(new Event("input", { bubbles: true })); });
  await fill(c, "Note (optional) (English)", "Dinner follows");
  const venueId = await c.$$eval('select[id^="v-"] option', (o) => o.map((x) => (x as HTMLOptionElement).value).find((v) => v && v !== "__new")!);
  await c.select('select[id^="v-"]', venueId);
  await click(c, /^Save and continue$/);
  await at(c, /edit\/family$/);
  await goto(c, `/c/${id}/edit/review`);
  const t = await text(c);
  assert.match(t, /Everything needed is filled in\./);
  assert.match(t, /1 text is in one language only/, "the side-by-side check marks the untranslated note");
  assert.match(t, /Test Mangal Karyalay/);
  await shot(c, "11-phone-review");
  assert.deepEqual(problems, []);
}));

test("on narrow phones no page scrolls sideways", async () => stopAt("narrow", c, async () => {
  const wide: string[] = [];
  for (const width of [320, 390]) {
    await c.setViewport({ width, height: 800 });
    for (const u of ["/dashboard", "/c/new", "/settings", ...["basics", "names", "design", "events", "family", "photos", "words", "review"].map((s) => `/c/${id}/edit/${s}`), `/c/${id}/share`, `/c/${id}/preview`]) {
      await c.goto(BASE + u, { waitUntil: "load" });
      await c.waitForSelector("main, h1");
      const over = await c.evaluate(() => { const w = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= w) return null; const e = [...document.querySelectorAll("body *")].filter((x) => x.getBoundingClientRect().right > w + 1 && !x.closest(".overflow-x-auto")).at(-1); return `${document.documentElement.scrollWidth}px: ${e?.tagName}.${String(e?.className).slice(0, 60)}`; });
      if (over) wide.push(`${width} ${u.replace(id, "<id>")} -> ${over}`);
    }
  }
  assert.deepEqual(wide, []);
  await goto(c, `/c/${id}/edit/review`);
}));

test("creator: edits that could not be saved are offered back after a reload", async () => stopAt("backup", c, async () => {
  await goto(c, `/c/${id}/edit/words`);
  const label = await c.$eval("main textarea, main input[aria-label]", (e) => e.getAttribute("aria-label")!);
  const value = () => c.$eval(`[aria-label="${label}"]`, (e) => (e as HTMLInputElement).value);
  await c.setOfflineMode(true);
  await fill(c, label, "Kept on this phone");
  await sees(c, /Not saved: kept on this device/);
  await c.setOfflineMode(false);
  // This step cut the connection itself: that one message is expected here, and nowhere else.
  for (let i = problems.length - 1; i >= 0; i--) if (/ERR_INTERNET_DISCONNECTED/.test(problems[i])) problems.splice(i, 1);
  await c.reload({ waitUntil: "load" }); // the "leave page?" question is accepted
  await sees(c, /You have unsaved edits from/);
  assert.notEqual(await value(), "Kept on this phone");
  await click(c, /^Restore them$/);
  assert.equal(await value(), "Kept on this phone");
  await sees(c, /All changes saved/);
  await goto(c, `/c/${id}/edit/words`);
  assert.equal(await value(), "Kept on this phone"); assert.doesNotMatch(await c.evaluate(() => document.body.innerText), /unsaved edits/);
  await goto(c, `/c/${id}/edit/review`);
}));

test("creator: submit for review", async () => stopAt("submit", c, async () => {
  await click(c, /^Continue to publish$/);
  await at(c, /\/share$/);
  await settle(c);
  await (await c.$('main input[type="checkbox"]'))!.click();
  await click(c, /^Submit for review$/);
  await sees(c, /Waiting for review/);
}));

test("an email-code session alone cannot read, replace or remove the admin's second factor", async () => stopAt("enrol", a, async () => {
  a.on("response", async (r) => { if (r.url().endsWith("/api/auth/two-factor/enable") && r.ok()) { const b = await r.json(); secret = new URL(b.totpURI).searchParams.get("secret")!; backup = b.backupCodes; } });
  await signIn(a, ADMIN);
  await goto(a, "/admin/verify");
  await click(a, /Set up two-step verification/);
  await a.waitForSelector('input[aria-label="6-digit code"]');
  await a.type('input[aria-label="6-digit code"]', await code());
  await click(a, /^Confirm$/);
  await a.waitForSelector('input[aria-label="6-digit code or backup code"]', { timeout: 20_000 });
  const ck = await cookies(adminCtx);
  for (const p of ["get-totp-uri", "generate-backup-codes", "disable", "verify-totp", "verify-backup-code", "send-otp", "verify-otp"]) {
    const r = await fetch(`${BASE}/api/auth/two-factor/${p}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE, Cookie: ck }, body: JSON.stringify({ code: "000000" }) });
    const b = await r.text();
    assert.equal(r.status, 404, p);
    assert.doesNotMatch(b, /secret|backupCodes/, p);
  }
  // F-3. "enable" stays open for the first enrolment. For an enrolled admin it must neither replace the
  // second factor nor hand out a new secret, whatever the request asks for (today Better Auth refuses).
  const record = async () => (await db.query(`SELECT t.*, u."twoFactorEnabled" FROM "twoFactor" t JOIN "user" u ON u.id = t."userId" WHERE t."userId" = $1`, [adminId])).rows;
  const enrolled = await record();
  assert.deepEqual([enrolled.length, enrolled[0].verified, enrolled[0].twoFactorEnabled], [1, true, true]);
  for (const [path, body] of [["enable", {}], ["enable", { method: "totp" }], ["enable", { method: "otp" }], ["enable", { method: "totp", issuer: "x" }], ["enable", { password: "" }], ["enable", { password: "guess" }], ["enable?force=true", { force: true, verified: true }], ["enable/", {}], ["ENABLE", {}], ["%65nable", {}]] as const) {
    await db.query(`DELETE FROM "RateLimitBucket"`); // a 429 would prove nothing
    const r = await fetch(`${BASE}/api/auth/two-factor/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE, Cookie: ck }, body: JSON.stringify(body) });
    const b = await r.text(), what = `${path} ${JSON.stringify(body)}`;
    assert.ok(r.status >= 400 && r.status < 500 && r.status !== 429, `${what} answered ${r.status}`);
    assert.doesNotMatch(b, /totpURI|otpauth|secret|backupCodes/i, what);
    assert.deepEqual(await record(), enrolled, `${what} changed the second factor`);
  }
  for (const p of ["update-user", "change-email", "delete-user", "list-sessions", "sign-up/email", "sign-in/email"]) assert.equal((await fetch(`${BASE}/api/auth/${p}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE, Cookie: ck }, body: "{}" })).status, 404, p);
  assert.equal((await db.query(`SELECT "twoFactorEnabled" AS e FROM "user" WHERE id = $1`, [adminId])).rows[0].e, true);
  await goto(a, "/admin");
  await at(a, /^\/admin\/verify$/);
}));

test("admin: a backup code works once for step-up; then the submitted version is approved", async () => stopAt("approve", a, async () => {
  await a.waitForSelector('input[aria-label="6-digit code or backup code"]');
  await a.type('input[aria-label="6-digit code or backup code"]', backup[0]);
  await click(a, /^Verify$/);
  await at(a, /^\/admin$/);
  await settle(a);
  await goto(a, `/admin?q=${id}`);
  await at(a, /^\/admin\/review\//);
  await click(a, /^Approve and publish$/);
  await at(a, /^\/admin$/, 60_000);
  assert.ok(mails(CREATOR).some((m) => /approved|live/i.test(m.tag + m.text)), "the creator is told by email");
}));

test("creator: the live page, downloads and the keepsake archive", async () => stopAt("downloads", c, async () => {
  await goto(c, `/c/${id}/share`);
  await sees(c, /Share your invitation/);
  await shot(c, "12-phone-share");
  url = await c.$eval('input[aria-label="Invitation link"]', (e) => (e as HTMLInputElement).value);
  const guest = await fetch(url);
  assert.equal(guest.status, 200);
  assert.match(await guest.text(), /केतकी/);
  const ck = await cookies(creatorCtx);
  const dl = async (q: string) => { const r = await fetch(`${BASE}/c/${id}/download?${q}`, { headers: { Cookie: ck } }); return { status: r.status, type: r.headers.get("content-type"), rid: r.headers.get("x-request-id"), body: Buffer.from(await r.arrayBuffer()) }; };
  const png = await dl("what=published&kind=PNG_PORTRAIT&locale=mr");
  assert.deepEqual([png.status, png.type, png.body.readUInt32BE(16), png.body.readUInt32BE(20)], [200, "image/png", 1080, 1350]);
  assert.match(png.rid ?? "", /^[0-9a-f]{20}$/);
  assert.equal((await dl("what=archive")).status, 412, "the archive never renders in one long request");
  await click(c, /^Prepare the archive$/);
  await sees(c, /Your archive is ready/, 90_000);
  await click(c, /^Download the archive \(ZIP\)$/);
  let zip = "";
  for (const end = Date.now() + 30_000; Date.now() < end && !zip; await new Promise((r) => setTimeout(r, 200))) zip = fs.readdirSync(downloads).find((f) => f.endsWith(".zip")) ?? "";
  assert.ok(zip, "the ZIP arrived in the browser's download folder");
  const z = fs.readFileSync(path.join(downloads, zip));
  assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50, "complete ZIP");
  assert.equal(z.readUInt16LE(z.length - 12), 12, "8 files, 2 QR codes, content and README");
  assert.deepEqual(problems, []);
}));

test("creator: offline and back online, with the guest page following at once", async () => stopAt("offline", c, async () => {
  const og = /property="og:image" content="([^"]+)"/.exec(await (await fetch(url)).text())?.[1];
  assert.ok(og, "link preview present");
  const ogPath = new URL(og!, BASE).pathname;
  await click(c, /^Take offline$/);
  await sees(c, /Put back online/);
  assert.equal((await fetch(url)).status, 410);
  if (ogPath.startsWith("/m/")) assert.equal((await fetch(BASE + ogPath)).status, 404, "the preview image is gone too");
  await click(c, /^Put back online$/);
  await sees(c, /Share your invitation/, 60_000);
  assert.equal((await fetch(url)).status, 200);
  const audit = (await db.query(`SELECT action FROM "AuditLog" WHERE "targetId" = (SELECT id::text FROM "Invitation" WHERE "celebrationId" = $1)`, [id])).rows.map((r) => r.action as string);
  for (const re of [/submit/, /approve/, /unpublish/, /republish/]) assert.ok(audit.some((x) => re.test(x)), `${re} in ${audit.join(", ")}`);
}));

test("admin: a takedown needs a fresh code; the page goes offline and the creator is told", async () => stopAt("takedown", a, async () => {
  await goto(a, `/admin?q=${id}`);
  await at(a, /^\/admin\/review\//);
  await a.type('textarea[aria-label="Internal reason for takedown"]', "Synthetic takedown for the browser test");
  await a.type('input[aria-label="Authenticator code"]', backup[0]); // already used
  await click(a, /^Take down$/);
  await sees(a, /didn.t work/);
  assert.equal((await fetch(url)).status, 200, "nothing happens without a valid code");
  await a.type('input[aria-label="Authenticator code"]', backup[1]);
  await click(a, /^Take down$/);
  await sees(a, /Lift takedown/);
  assert.equal((await fetch(url)).status, 410);
  assert.ok(!/Lift legal hold/.test(await text(a)), "the evidence hold cannot be lifted while taken down");
  await goto(c, `/c/${id}/share`);
  assert.match(await text(c), /taken offline after a report/);
  assert.deepEqual(problems, []);
}));

test("trying the builder keeps a draft only after something was typed", async () => {
  const ctx = await browser.createBrowserContext();
  try {
    const p = await ctx.newPage(); watch(p, "visitor");
    await goto(p, "/create");
    await p.waitForSelector('[aria-label="Name 1 (English)"]');
    const stored = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("aamantra:draft")).map((k) => localStorage.getItem(k)));
    assert.deepEqual(await stored(), [], "only looking leaves nothing behind");
    await fill(p, "Name 1 (English)", "Ira");
    assert.match((await stored())[0] ?? "", /"Ira"/);
    await p.reload({ waitUntil: "networkidle0" });
    assert.equal(await p.$eval('[aria-label="Name 1 (English)"]', (e) => (e as HTMLInputElement).value), "Ira");
  } finally { await ctx.close(); }
});

test("health and readiness answer without authentication and reveal nothing else", async () => {
  const h = await fetch(`${BASE}/api/health`), r = await fetch(`${BASE}/api/ready`);
  assert.deepEqual([h.status, await h.json()], [200, { ok: true }]);
  assert.deepEqual([r.status, await r.json()], [200, { ok: true, checks: { config: true, database: true, schema: true } }]);
  assert.equal((await fetch(`${BASE}/api/cron/health`)).status, 401);
});

test("signed-in people without the current consents are sent to the consent step from any page, and get no file or preview", async () => {
  const ck = await cookies(creatorCtx), some = "0190a000-0000-7000-8000-000000000000";
  const photo = (await db.query(`SELECT id FROM "MediaAsset" LIMIT 1`)).rows[0]?.id ?? some;
  const private_ = [`/c/${id}/frame?lang=mr`, ...["what=draft&kind=PDF_A5&locale=mr", "what=draft&kind=PNG_PORTRAIT&locale=en", "what=published&kind=PNG_PORTRAIT&locale=mr", "what=qr&format=svg", "what=qr&format=png", "what=archive"].map((q) => `/c/${id}/download?${q}`), `/media/${photo}/480`, `/c/${some}/frame`, `/c/${some}/download?what=qr`];
  const ask = (p: string) => fetch(BASE + p, { redirect: "manual", headers: { Cookie: ck } });
  const u = (await db.query(`SELECT id FROM "user" WHERE email = $1`, [CREATOR])).rows[0].id;
  const p = await creatorCtx.newPage();
  try {
    await db.query(`UPDATE "ConsentRecord" SET "noticeVersion" = 'old-' || "noticeVersion" WHERE "userId" = $1`, [u]);
    // F-2: the same answer for every file, and for a celebration that does not exist.
    for (const x of private_) { const r = await ask(x), b = await r.text(); assert.equal(r.status, 412, x); assert.match(b, /^Please accept the current Terms/, x); assert.match(r.headers.get("cache-control") ?? "", /no-store/, x); }
    const up = await fetch(`${BASE}/api/media/upload/${some}`, { method: "PUT", headers: { Cookie: ck, Origin: BASE }, body: "x" });
    assert.equal(up.status, 412);
    await goto(p, `/c/${id}/share`);
    await at(p, /^\/welcome$/);
    await goto(p, "/settings");
    assert.match(await text(p), /Delete account/, "leaving is always possible");
  } finally { await db.query(`UPDATE "ConsentRecord" SET "noticeVersion" = substr("noticeVersion", 5) WHERE "userId" = $1 AND "noticeVersion" LIKE 'old-%'`, [u]); await p.close(); }
  // Control: with the consents back, the preview answers again, so it was the consent that was missing.
  assert.equal((await ask(`/c/${id}/frame?lang=mr`)).status, 200);
  assert.equal((await ask(`/c/${some}/frame`)).status, 404);
});
