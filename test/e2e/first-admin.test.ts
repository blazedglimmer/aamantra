// F-5 in the browser: before the first admin has two-step verification, everyone else stays outside, also with
// a session or a code from before. Then the admin enrols, and the product opens.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import puppeteer, { type Browser } from "puppeteer-core";
import { at, BASE, click, goto, mails, sees, signIn, text, totp } from "./helpers.ts";
import { findLocalChrome } from "../../src/modules/rendering/renderer.ts";

const CREATOR = "creator@example.test", ADMIN = "admin@example.test";
let browser: Browser, db: pg.Client, kept: { users: string[]; factors: Record<string, unknown>[] };
const post = (p: string, body: unknown) => fetch(`${BASE}/api/auth/${p}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE }, body: JSON.stringify(body) });
const ask = (email: string) => post("email-otp/send-verification-otp", { email, type: "sign-in" });

before(async () => {
  db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
  await db.query(`DELETE FROM "RateLimitBucket"`);
  kept = { users: (await db.query(`SELECT id FROM "user" WHERE "twoFactorEnabled"`)).rows.map((r) => r.id), factors: (await db.query(`SELECT * FROM "twoFactor"`)).rows };
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: ["--no-first-run"] });
});
after(async () => {
  await browser?.close();
  await db.query(`DELETE FROM "twoFactor"`);
  for (const f of kept.factors) await db.query(`INSERT INTO "twoFactor" (${Object.keys(f).map((k) => `"${k}"`).join(",")}) VALUES (${Object.keys(f).map((_, i) => `$${i + 1}`).join(",")})`, Object.values(f));
  await db.query(`UPDATE "user" SET "twoFactorEnabled" = (id = ANY($1))`, [kept.users]);
  await db.end();
});

test("until the first admin has enrolled, nobody else gets in; afterwards the product is open", async () => {
  const c = await (await browser.createBrowserContext()).newPage(), adminCtx = await browser.createBrowserContext(), a = await adminCtx.newPage();
  await signIn(c, CREATOR); // while it is open: a session from before
  assert.equal((await ask(CREATOR)).status, 200);
  const early = /\b(\d{6})\b/.exec(mails(CREATOR)[0].text)![1];
  const draft = (await db.query(`SELECT c.id FROM "Celebration" c JOIN "Membership" m ON m."celebrationId" = c.id JOIN "user" u ON u.id = m."userId" WHERE u.email = $1 AND c."deletedAt" IS NULL LIMIT 1`, [CREATOR])).rows[0].id;
  const slug = (await db.query(`SELECT s.slug FROM "Slug" s JOIN "Invitation" i ON i.id = s."invitationId" WHERE s.status = 'ACTIVE' AND i.status = 'PUBLISHED' LIMIT 1`)).rows[0].slug;

  await db.query(`DELETE FROM "twoFactor"`); await db.query(`UPDATE "user" SET "twoFactorEnabled" = false`); // no admin is enrolled
  // First, because asking for another code would cancel this one.
  const old = await post("sign-in/email-otp", { email: CREATOR, otp: early });
  assert.equal(old.status, 403, await old.text()); assert.equal(old.headers.getSetCookie().filter((x) => /session_token=[^;]/.test(x)).length, 0);
  const sent = mails(CREATOR).length;
  const [r1, r2] = [await ask(CREATOR), await ask("nobody@example.test")];
  assert.deepEqual([r1.status, await r1.text()], [r2.status, await r2.text()], "the answer does not tell who is invited");
  assert.equal(mails(CREATOR).length, sent, "no code is sent");
  for (const p of ["/dashboard", "/c/new", `/c/${draft}/edit/names`, `/c/${draft}/share`, `/c/${draft}/preview`]) {
    await c.goto(BASE + p, { waitUntil: "load" }); await at(c, /^\/sign-in$/); await sees(c, /not open yet/);
  }
  const files = await c.evaluate(async (id) => Promise.all([`/c/${id}/frame?lang=en`, `/c/${id}/download?what=draft&kind=PDF_A5&locale=en`].map(async (u) => (await fetch(u)).status)), draft);
  assert.deepEqual(files, [412, 412]);
  await goto(c, "/settings"); assert.match(await text(c), /Delete/, "people can still reach their account and leave");
  assert.equal((await fetch(`${BASE}/i/${slug}`)).status, 200, "guests are not affected");

  // The admin signs in and is led to the enrolment, whatever page was asked for.
  let secret = "";
  a.on("response", async (r) => { if (r.url().endsWith("/two-factor/enable") && r.ok()) secret = new URL((await r.json()).totpURI).searchParams.get("secret")!; });
  await goto(a, "/sign-in"); await a.type("#email", ADMIN); await a.click("main form button.btn-primary"); await a.waitForSelector("#code");
  await a.type("#code", /\b(\d{6})\b/.exec(mails(ADMIN)[0].text)![1]); await a.click("main form button.btn-primary");
  await at(a, /^\/admin\/verify$/);
  await click(a, /Set up two-step verification/);
  await a.waitForSelector('input[aria-label="6-digit code"]');
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM "twoFactor"`)).rows[0].n, 1); // started, not confirmed
  await ask(CREATOR); assert.equal(mails(CREATOR).length, sent, "a started enrolment opens nothing");
  await a.type('input[aria-label="6-digit code"]', totp(secret)); await click(a, /^Confirm$/);
  await a.waitForSelector('input[aria-label="6-digit code or backup code"]', { timeout: 20_000 });

  await ask(CREATOR); assert.equal(mails(CREATOR).length, sent + 1, "now it is open");
  await c.goto(`${BASE}/dashboard`, { waitUntil: "load" }); await at(c, /^\/dashboard$/);
  await goto(await (await browser.createBrowserContext()).newPage(), "/sign-in").then(async (r) => assert.doesNotMatch(await r!.text(), /not open yet/));
});
