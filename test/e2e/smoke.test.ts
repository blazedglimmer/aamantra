// HTTP smoke test against a RUNNING local server (npm run build && npm start), seeded with
// npm run db:seed. Synthetic accounts only; codes are read from the local dev outbox.
//   BASE_URL=http://localhost:3000 npm run test:e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import "../../scripts/load-env.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUTBOX = path.join(process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data"), "outbox");
let dbc: pg.Client;
let slug = "", draftId = "", publishedId = "";

before(async () => {
  try { await fetch(BASE, { redirect: "manual", signal: AbortSignal.timeout(15_000) }); } catch { throw new Error(`No server at ${BASE}: run npm run build && npm start`); }
  dbc = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await dbc.connect();
  // Local synthetic test data: start from fresh shared rate-limit counters so reruns are deterministic.
  await dbc.query(`DELETE FROM "RateLimitBucket"`);
  const s = await dbc.query(`SELECT s.slug, i."celebrationId" FROM "Slug" s JOIN "Invitation" i ON i.id = s."invitationId" JOIN "Celebration" c ON c.id = i."celebrationId" WHERE c."deletedAt" IS NULL AND s.status = 'ACTIVE' AND i.status = 'PUBLISHED' ORDER BY s."createdAt" DESC LIMIT 1`);
  assert.ok(s.rowCount, "seeded published invitation (npm run db:seed)");
  slug = s.rows[0].slug; publishedId = s.rows[0].celebrationId;
  const d = await dbc.query(`SELECT c.id FROM "Celebration" c JOIN "Membership" m ON m."celebrationId" = c.id JOIN "user" u ON u.id = m."userId" WHERE u.email = 'creator@example.test' AND c.type = 'ENGAGEMENT' AND c."deletedAt" IS NULL LIMIT 1`);
  draftId = d.rows[0].id;
});
after(async () => { await dbc?.end(); });

const T = () => AbortSignal.timeout(30_000);
const get = (p: string, cookie = "") => fetch(BASE + p, { redirect: "manual", signal: T(), headers: cookie ? { Cookie: cookie } : {} });
// A redirect is either a real 3xx (proxy, route handlers) or, for a request-time redirect() after the
// Cache Components shell was sent, a streamed one in the RSC payload (status stays 200, documented).
async function redirectTarget(r: Response) {
  if (r.status >= 300 && r.status < 400) return r.headers.get("location") ?? "";
  return /NEXT_REDIRECT;(?:replace|push);([^;]+);30[78];/.exec(await r.text())?.[1] ?? "";
}
const NOT_FOUND_UI = /Page not found/;

const outboxFor = (to: string) => fs.existsSync(OUTBOX) ? fs.readdirSync(OUTBOX).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8"))).filter((m) => m.to === to).sort((a, b) => (a.at < b.at ? 1 : -1)) : [];
const post = (p: string, body: unknown, cookie = "") => fetch(BASE + p, { method: "POST", redirect: "manual", signal: T(), headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
const cookieOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

async function signIn(email: string) {
  const before = outboxFor(email).length;
  const r = await post("/api/auth/email-otp/send-verification-otp", { email, type: "sign-in" });
  assert.equal(r.status, 200);
  const mails = outboxFor(email);
  assert.equal(mails.length, before + 1, "one code email in the dev outbox");
  const code = /\b(\d{6})\b/.exec(mails[0].text)?.[1];
  assert.ok(code);
  const s = await post("/api/auth/sign-in/email-otp", { email, otp: code });
  assert.equal(s.status, 200, await s.clone().text());
  const cookie = cookieOf(s);
  assert.match(cookie, /aam\.session_token=/);
  // Record the current (draft ⚖️) notice consents directly, as the welcome step would.
  const { recordConsents } = await import("../../src/modules/auth/account.ts");
  const u = await dbc.query(`SELECT id FROM "user" WHERE email = $1`, [email]);
  await recordConsents(u.rows[0].id, { terms: true, privacy: true, age: true });
  return cookie;
}

function checkNonces(html: string, csp: string) {
  const nonce = /'nonce-([A-Za-z0-9+/=_-]+)'/.exec(csp)?.[1];
  assert.ok(nonce, `CSP has a nonce: ${csp}`);
  const scripts = [...html.matchAll(/<script\b([^>]*)>/g)];
  assert.ok(scripts.length > 0, "page has scripts");
  for (const s of scripts) assert.ok(s[1].includes(`nonce="${nonce}"`), `script without the request nonce: <script${s[1].slice(0, 120)}>`);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
}

test("app pages carry a per-request nonce CSP and every script uses it (including partially prerendered routes)", async () => {
  for (const p of ["/", "/sign-in", "/create", "/privacy", `/report/${slug}`]) {
    const t0 = Date.now();
    const r = await get(p);
    assert.equal(r.status, 200, p);
    assert.ok(Date.now() - t0 < 10_000, `${p} took ${Date.now() - t0} ms`);
    const csp = r.headers.get("content-security-policy") ?? "";
    checkNonces(await r.text(), csp);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.match(r.headers.get("referrer-policy") ?? "", /strict-origin|no-referrer/);
    assert.match(csp, /frame-ancestors 'none'/);
  }
  const a = (await get("/")).headers.get("content-security-policy");
  const b = (await get("/")).headers.get("content-security-policy");
  assert.notEqual(a, b, "nonce changes per request");
});

test("guest page: static HTML, no inline script, only the same-origin island, strict CSP, noindex", async () => {
  const r = await get(`/i/${slug}`);
  assert.equal(r.status, 200);
  const html = await r.text();
  const csp = r.headers.get("content-security-policy") ?? "";
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /script-src 'self'(;|$)/, "no inline or third-party script allowed");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attrs, body] of scripts) {
    assert.equal(body.trim(), "", "no inline script content");
    assert.match(attrs, /src="\/g\/island\.[0-9a-f]{16}\.js"/, `only the hashed same-origin island: ${attrs}`);
  }
  assert.ok(scripts.length <= 1);
  assert.doesNotMatch(html, /\son[a-z]+=/i, "no inline event handlers");
  assert.match(r.headers.get("x-robots-tag") ?? "", /noindex/);
  assert.match(html, /अनुश्री|Anushree/);
  assert.equal((await get(`/i/does-not-exist-aaaaaa`)).status, 404);
  assert.equal((await get(`/i/${slug}/en`)).status, 200);
  const ics = await get(`/i/${slug}/cal/00000000-0000-0000-0000-000000000000`);
  assert.equal(ics.status, 404);
});

test("unauthenticated users are sent to sign-in; private routes and downloads refuse them", async () => {
  for (const p of ["/dashboard", `/c/${draftId}/edit/names`, "/settings", "/admin", `/c/${draftId}/download?what=draft&kind=PDF_A5&locale=en`, `/c/${draftId}/frame?lang=en`]) {
    const r = await get(p);
    assert.equal(r.status, 307, p);
    assert.match(r.headers.get("location") ?? "", /\/sign-in\?next=/, p);
  }
  // A forged session cookie gets past the proxy's presence check but not the server's verification.
  const forged = "aam.session_token=forged.value";
  assert.equal((await get(`/c/${draftId}/download?what=draft&kind=PDF_A5&locale=en`, forged)).status, 401);
  assert.match(await redirectTarget(await get("/dashboard", forged)), /\/sign-in/);
});

test("sign-in is invite-only: no code is sent to an address outside the beta allow-list", async () => {
  const before = outboxFor("outsider@example.test").length;
  const r = await post("/api/auth/email-otp/send-verification-otp", { email: "outsider@example.test", type: "sign-in" });
  assert.equal(r.status, 200, "same response as for invited addresses (no enumeration)");
  assert.equal(outboxFor("outsider@example.test").length, before);
});

test("an invited user signs in with an emailed code, sees only their celebrations and gets draft exports", async () => {
  const cookie = await signIn("creator@example.test");
  const dash = await get("/dashboard", cookie);
  assert.equal(dash.status, 200);
  const html = await dash.text();
  assert.match(html, /Anushree|अनुश्री/);
  assert.match(html, /Aarav/);

  const pdf = await get(`/c/${draftId}/download?what=draft&kind=PDF_A5&locale=en`, cookie);
  assert.equal(pdf.status, 200, await pdf.clone().text());
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.match(pdf.headers.get("cache-control") ?? "", /no-store/);
  const bytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");

  // Share base is not configured (PO decision #1): locally APP_URL stands in, marked provisional.
  const qr = await get(`/c/${publishedId}/download?what=qr&format=svg`, cookie);
  assert.equal(qr.status, 200);
  const svg = await qr.text();
  assert.match(svg, /^(<\?xml[^>]*>\s*)?<svg /);
  assert.match(svg, /viewBox="-4 -4 (\d+) \1"/, "4-module quiet zone on every side");
  const mm = Number(/width="([\d.]+)mm"/.exec(svg)?.[1]);
  assert.ok(mm >= 20, `QR printed size ${mm} mm (minimum 20 mm)`);
  assert.doesNotMatch(svg, /<script|on[a-z]+=|href=/i);
});

test("another user cannot tell someone else's celebration from one that does not exist", async () => {
  const cookie = await signIn("second@example.test");
  const ghost = "0190a000-0000-7000-8000-000000000000";
  for (const p of [`/c/${draftId}/download?what=draft&kind=PDF_A5&locale=en`, `/c/${draftId}/frame?lang=en`, `/c/${publishedId}/download?what=archive`]) {
    const r = await get(p, cookie);
    assert.equal(r.status, 404, p);
    const g = await get(p.replace(/[0-9a-f-]{36}/, ghost), cookie);
    assert.equal(g.status, 404);
    assert.equal(await r.text(), await g.text(), "identical answer for not-yours and not-there");
  }
  // Pages: request-time notFound() streams the not-found UI with noindex; the status stays 200 under
  // Cache Components (documented). What matters: same UI as a nonexistent ID, and no data.
  for (const step of ["names", "events"]) {
    const html = await (await get(`/c/${draftId}/edit/${step}`, cookie)).text();
    assert.match(html, NOT_FOUND_UI);
    assert.match(html, /<meta name="robots" content="noindex/);
    assert.doesNotMatch(html, /Aarav|Meera/);
    assert.match(await (await get(`/c/${ghost}/edit/${step}`, cookie)).text(), NOT_FOUND_UI);
  }
  const dash = await (await get("/dashboard", cookie)).text();
  assert.doesNotMatch(dash, /Aarav|Anushree|अनुश्री/);
});

test("admin console requires an admin account (and then TOTP enrolment and step-up)", async () => {
  const cookie = await signIn("creator@example.test");
  const html = await (await get("/admin", cookie)).text();
  assert.match(html, NOT_FOUND_UI, "non-admins see the generic not-found page");
  assert.doesNotMatch(html, /Review queue|Reports|Audit/);
  const admin = await signIn("admin@example.test");
  assert.match(await redirectTarget(await get("/admin", admin)), /\/admin\/verify/, "an admin without TOTP 2FA is sent to enrol");
  assert.equal((await get("/admin/media/00000000-0000-0000-0000-000000000000/480", admin)).status, 404, "admin media needs the step-up");
});

test("cron endpoints refuse calls without the shared secret", async () => {
  assert.equal((await get("/api/cron/sweeper")).status, 401);
  assert.equal((await fetch(BASE + "/api/cron/sweeper", { signal: T(), headers: { Authorization: "Bearer wrong" } })).status, 401);
});

test("cross-site POSTs to auth are refused (origin check)", async () => {
  const r = await fetch(BASE + "/api/auth/email-otp/send-verification-otp", { method: "POST", signal: T(), headers: { "Content-Type": "application/json", Origin: "https://evil.example" }, body: JSON.stringify({ email: "creator@example.test", type: "sign-in" }) });
  assert.equal(r.status, 403);
});

test("shared rate limit: repeated sign-in code requests for one address get 429 with Retry-After", async () => {
  const email = "creator@example.test";
  let last: Response | undefined;
  for (let i = 0; i < 7; i++) last = await fetch(`${BASE}/api/auth/email-otp/send-verification-otp`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE }, body: JSON.stringify({ email, type: "sign-in" }) });
  assert.equal(last!.status, 429);
  assert.ok(Number(last!.headers.get("retry-after")) > 0, "Retry-After present");
  await dbc.query(`DELETE FROM "RateLimitBucket"`); // leave no state for later tests
});

test("CSP violation reports: app and guest policies report to /api/csp-report, which accepts both formats and stores nothing", async () => {
  const app = await fetch(`${BASE}/sign-in`);
  assert.match(app.headers.get("content-security-policy") ?? "", /report-uri \/api\/csp-report/);
  assert.match(app.headers.get("reporting-endpoints") ?? "", /csp="\/api\/csp-report"/);
  const legacy = await fetch(`${BASE}/api/csp-report`, { method: "POST", headers: { "Content-Type": "application/csp-report" }, body: JSON.stringify({ "csp-report": { "document-uri": `${BASE}/i/some-slug-k7m2pq`, "effective-directive": "script-src-elem", "blocked-uri": "inline" } }) });
  assert.equal(legacy.status, 204);
  const modern = await fetch(`${BASE}/api/csp-report`, { method: "POST", headers: { "Content-Type": "application/reports+json" }, body: JSON.stringify([{ type: "csp-violation", body: { documentURL: `${BASE}/sign-in`, effectiveDirective: "img-src", blockedURL: "https://x.example/a.png" } }]) });
  assert.equal(modern.status, 204);
  assert.equal((await fetch(`${BASE}/api/csp-report`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: "x" })).status, 415);
});
