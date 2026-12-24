// Automated accessibility checks (axe-core 4.14, WCAG 2.0/2.1 A and AA rules) on the public pages, a
// guest page in each language, and every builder step, against a RUNNING seeded server.
// This is the AUTOMATED SUBSET only: it cannot judge screen-reader reading of Devanagari, 200 % text
// on real phones, or keyboard flows end to end. Those need people (TalkBack/VoiceOver; S6). Passing
// here is NOT a claim of WCAG conformance.
//   BASE_URL=http://localhost:3100 node --conditions=react-server --test test/e2e/a11y.test.ts
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import pg from "pg";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import "../../scripts/load-env.ts";
import { findLocalChrome } from "../../src/modules/rendering/renderer.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUTBOX = path.join(process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data"), "outbox");
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
let browser: Browser, page: Page, dbc: pg.Client;
let slug = "", draftId = "";
type V = { id: string; impact: string | null; nodes: number; help: string; targets: string[]; detail: string[] };
const report: Record<string, V[]> = {};

before(async () => {
  dbc = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await dbc.connect();
  await dbc.query(`DELETE FROM "RateLimitBucket"`); // local synthetic data only
  slug = (await dbc.query(`SELECT s.slug FROM "Slug" s JOIN "Invitation" i ON i.id = s."invitationId" JOIN "Celebration" c ON c.id = i."celebrationId" WHERE c."deletedAt" IS NULL AND s.status = 'ACTIVE' AND i.status = 'PUBLISHED' ORDER BY s."createdAt" DESC LIMIT 1`)).rows[0].slug;
  draftId = (await dbc.query(`SELECT c.id FROM "Celebration" c JOIN "Membership" m ON m."celebrationId" = c.id JOIN "user" u ON u.id = m."userId" WHERE u.email = 'creator@example.test' AND c."deletedAt" IS NULL ORDER BY c."createdAt" LIMIT 1`)).rows[0].id;
  browser = await puppeteer.launch({ executablePath: findLocalChrome(), headless: true, args: ["--no-first-run"] });
  page = await browser.newPage();
  // Lets the test inject axe; the CSP itself is covered by the smoke and browser suites.
  await page.setBypassCSP(true);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true });
});
after(async () => {
  fs.mkdirSync(path.join(process.cwd(), ".data"), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), ".data", "a11y-report.json"), JSON.stringify(report, null, 2));
  await browser?.close(); await dbc?.end();
});

async function audit(name: string, url: string) {
  await page.goto(BASE + url, { waitUntil: "networkidle0" });
  // Let entrance animations finish so contrast is measured on the final colours.
  await page.evaluate(() => new Promise((r) => setTimeout(r, 2200)));
  await page.evaluate(AXE);
  const res = await page.evaluate(async (tags) => {
    type N = { target: string[]; any: { data?: { fgColor?: string; bgColor?: string; contrastRatio?: number; expectedContrastRatio?: string } }[] };
    const r = await (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; impact: string | null; help: string; nodes: N[] }[] }> } }).axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
      detail: v.nodes.slice(0, 5).map((n) => { const d = n.any[0]?.data; return d?.fgColor ? `${d.fgColor} on ${d.bgColor} = ${d.contrastRatio} (needs ${d.expectedContrastRatio})` : ""; }) }));
  }, TAGS);
  report[name] = res;
  return res.map((v) => `${name}: ${v.id} (${v.impact}, ${v.nodes}) ${v.targets[0]}`);
}

test("public pages: landing, sign-in, try the builder", async () => {
  const v = [...await audit("landing", "/"), ...await audit("sign-in", "/sign-in"), ...await audit("create", "/create")];
  assert.deepEqual(v, []);
});

test("guest page, Marathi and English", async () => {
  const v = [...await audit("guest-mr", `/i/${slug}`), ...await audit("guest-en", `/i/${slug}?lang=en`)];
  assert.deepEqual(v, []);
});

// WCAG 1.4.10: at 320 CSS px (a 1280 px window at 400 % zoom) nothing needs sideways scrolling.
test("reflow: public and guest pages fit 320 px", async () => {
  await page.setViewport({ width: 320, height: 640, deviceScaleFactor: 1, isMobile: false });
  const wide: string[] = [];
  for (const u of ["/", "/create", "/sign-in", "/terms", "/privacy", `/i/${slug}`, `/i/${slug}?lang=en`, `/report/${slug}`]) {
    await page.goto(BASE + u, { waitUntil: "networkidle0" });
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 320) wide.push(`${u.replace(slug, "<slug>")}: ${w}px`);
  }
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true });
  assert.deepEqual(wide, []);
});

// Tabs through a page as a keyboard user would: every stop has a name and a visible focus mark, sits
// inside the window, and the walk comes to an end (no trap).
async function keyboardWalk(url: string) {
  await page.goto(BASE + url, { waitUntil: "networkidle0" });
  const problems: string[] = [];
  let stops = 0;
  for (; stops < 150; stops++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      if (e.tagName === "IFRAME") return { seen: false, bad: "" };
      const seen = e.dataset.kb === "1"; e.dataset.kb = "1";
      const input = e as HTMLInputElement, label = (e.getAttribute("aria-label") || e.getAttribute("title") || input.labels?.[0]?.innerText || e.innerText || "").trim();
      const s = getComputedStyle(e), box = e.getBoundingClientRect(), host = e.classList.contains("sr-only") || box.width <= 1 ? e.closest("label") : null, hs = host && getComputedStyle(host);
      const mark = (x: CSSStyleDeclaration | null) => !!x && ((x.outlineStyle !== "none" && parseFloat(x.outlineWidth) > 0) || x.boxShadow !== "none");
      const b = host?.getBoundingClientRect() ?? box, visible = b.bottom > 0 && b.top < innerHeight;
      const id = `${e.tagName.toLowerCase()} "${label.slice(0, 30)}"`;
      return { seen, bad: [!label && "no name", !(mark(s) || mark(hs)) && "no focus mark", !visible && "outside the window"].filter(Boolean).map((x) => `${id}: ${x}`).join("; ") };
    });
    if (!r || r.seen) break;
    if (r.bad) problems.push(`${url.replace(slug, "<slug>").replace(draftId, "<id>")} ${r.bad}`);
  }
  assert.ok(stops >= 2 && stops < 150, `${url}: ${stops} stops`);
  return problems;
}
test("keyboard: public and guest pages", async () => {
  const v: string[] = [];
  for (const u of ["/", "/create", "/sign-in", `/i/${slug}`, `/report/${slug}`]) v.push(...await keyboardWalk(u));
  assert.deepEqual(v, []);
});

test("signed-in: dashboard, settings and every builder step", async () => {
  await page.goto(BASE + "/sign-in", { waitUntil: "networkidle0" });
  await page.type("#email", "creator@example.test");
  await page.click("main form button.btn-primary");
  await page.waitForSelector("#code", { timeout: 15_000 });
  const mail = fs.readdirSync(OUTBOX).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8"))).filter((m) => m.to === "creator@example.test").sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  await page.type("#code", /\b(\d{6})\b/.exec(mail.text)![1]);
  await page.click("main form button.btn-primary");
  await page.waitForFunction(() => location.pathname !== "/sign-in", { timeout: 30_000 });
  const v: string[] = [];
  v.push(...await audit("dashboard", "/dashboard"), ...await audit("settings", "/settings"));
  for (const step of ["basics", "names", "events", "family", "words", "design", "photos", "review"]) v.push(...await audit(`builder-${step}`, `/c/${draftId}/edit/${step}`));
  v.push(...await audit("share", `/c/${draftId}/share`));
  assert.deepEqual(v, []);
});

test("keyboard: dashboard, settings, every builder step and the share page", async () => {
  const v: string[] = [];
  for (const u of ["/dashboard", "/settings", ...["basics", "names", "design", "events", "family", "words", "photos", "review"].map((s) => `/c/${draftId}/edit/${s}`), `/c/${draftId}/share`]) v.push(...await keyboardWalk(u));
  assert.deepEqual(v, []);
});
