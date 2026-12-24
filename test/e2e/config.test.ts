// F-1: what a deployment with a wrong APP_ENV shows. Starts the REAL build (npm run build first) on its own
// ports with synthetic settings; needs no database and no other server. A synthetic sign-in email is
// waiting in the outbox each time: only a correct local configuration may show it.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";

const CODE = "407913", s = () => randomBytes(32).toString("base64url");
let dir = "";
const running = new Set<ChildProcess>();
before(() => {
  assert.ok(fs.existsSync(".next/BUILD_ID"), "run npm run build first");
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "aam-config-"));
  fs.mkdirSync(path.join(dir, "outbox"));
  fs.writeFileSync(path.join(dir, "outbox", "1.json"), JSON.stringify({ id: "1", at: new Date().toISOString(), from: "a@example.test", to: "canary@example.test", subject: "Your sign-in code", text: `Your sign-in code is ${CODE}.`, html: "", tag: "auth.code" }));
});
after(() => { for (const c of running) c.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

const secrets = () => Object.fromEntries(["BETTER_AUTH_SECRET", "SLUG_PEPPER", "REVIEW_LINK_KEY", "RENDER_TOKEN_KEY", "ADMIN_STEPUP_KEY", "CRON_SECRET", "BETA_ALLOWLIST_KEY"].map((k) => [k, s()]));
const LOCAL = { APP_ENV: "local", EMAIL_TRANSPORT: "outbox", EMAIL_FROM: "Aamantra <no-reply@example.invalid>", STORAGE_DRIVER: "local", RENDERER: "local", VERCEL: "" };
const PRODUCTION = { APP_ENV: "production", APP_URL: "https://app.aamantra-test.net", EMAIL_REPLY_TO: "help@aamantra-test.net", EMAIL_TRANSPORT: "resend", RESEND_API_KEY: "k", EMAIL_FROM: "Aamantra <hello@aamantra-test.net>", STORAGE_DRIVER: "vercel-blob", BLOB_PRIVATE_READ_WRITE_TOKEN: "a", BLOB_PUBLIC_READ_WRITE_TOKEN: "b", PUBLIC_MEDIA_ORIGIN: "https://media.aamantra-test.net", RENDERER: "sparticuz", ADMIN_EMAILS: "a@aamantra-test.net", BETA_ALLOWLIST_ENABLED: "true", PUBLICATION_REQUIRES_APPROVAL: "true", DESIGN_STUDY_ENABLED: "false", CUSTOMER_LOCALES: "en,mr" };

const freePort = () => new Promise<number>((res) => { const n = net.createServer().listen(0, "127.0.0.1", () => { const p = (n.address() as net.AddressInfo).port; n.close(() => res(p)); }); });
async function serve<T>(over: Record<string, string>, fn: (port: number) => Promise<T>): Promise<T> {
  const port = await freePort();
  // Variables set here win over .env.local, also when empty.
  const c = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { stdio: "ignore", env: { ...process.env, NODE_ENV: "production", APP_URL: `http://localhost:${port}`, DATABASE_URL: "postgresql://u:p@127.0.0.1:1/none", LOCAL_DATA_DIR: dir, SHARE_BASE_URL: "", CHROMIUM_PATH: "", ...secrets(), ...over } });
  running.add(c);
  try {
    for (const end = Date.now() + 30_000; ;) { try { if ((await get(port, "/api/health")).status === 200) break; } catch { /* not yet */ } if (Date.now() > end) throw new Error("the server did not start"); await new Promise((r) => setTimeout(r, 150)); }
    return await fn(port);
  } finally { c.kill(); running.delete(c); }
}
// node:http, because fetch() does not let a test choose the Host header. Follows Next's own redirects.
function get(port: number, p: string, headers: Record<string, string> = {}, hops = 3): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const r = http.get({ host: "127.0.0.1", port, path: p, headers: { Host: `localhost:${port}`, ...headers }, timeout: 20_000 }, (res) => {
      let body = ""; res.setEncoding("utf8"); res.on("data", (d) => { body += d; });
      res.on("end", () => { const to = res.headers.location; if (to && hops) { const u = new URL(to, `http://localhost:${port}`); resolve(get(port, u.pathname + u.search, headers, hops - 1)); } else resolve({ status: res.statusCode!, body }); });
    });
    r.on("timeout", () => r.destroy(new Error("timeout"))); r.on("error", reject);
  });
}
// The page, a client-side navigation, and both prefetch forms: prerendered output is served by the last two.
const FORMS: Record<string, string>[] = [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": "/_full" }, { RSC: "1", "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": "/dev/outbox/__PAGE__" }];
const outbox = async (port: number, extra: Record<string, string> = {}) => (await Promise.all(FORMS.map((h) => get(port, "/dev/outbox", { ...h, ...extra })))).map((r) => r.body).join("\n");
const assertHidden = (body: string, why: string) => { assert.ok(!body.includes(CODE), `${why}: a sign-in code was shown`); assert.doesNotMatch(body, /@example\.test|Nothing here was sent/, why); };

describe("deployment configuration", { concurrency: 2 }, () => {
for (const [name, over] of [
  ["APP_ENV missing", { ...LOCAL, APP_ENV: "" }], ["APP_ENV misspelt", { ...LOCAL, APP_ENV: "prod" }],
  ["local settings copied to a hosting platform", { ...LOCAL, VERCEL: "1" }], ["local settings with a public address", { ...LOCAL, APP_URL: "https://app.aamantra-test.net" }],
] as [string, Record<string, string>][]) test(`${name}: not ready, no sign-in code shown, no sign-in possible`, () => serve(over, async (port) => {
  const ready = await get(port, "/api/ready");
  assert.equal(ready.status, 503); assert.match(ready.body, /"config":false/);
  assertHidden(await outbox(port), name);
  const files = fs.readdirSync(path.join(dir, "outbox")).length;
  const r = await fetch(`http://localhost:${port}/api/auth/email-otp/send-verification-otp`, { method: "POST", headers: { "Content-Type": "application/json", Origin: `http://localhost:${port}` }, body: JSON.stringify({ email: "canary@example.test", type: "sign-in" }) });
  assert.ok(r.status >= 500, `sign-in answered ${r.status}`);
  assert.equal(fs.readdirSync(path.join(dir, "outbox")).length, files, "no code was written");
}));

test("a correct production configuration shows no outbox, not even through prefetching", () => serve(PRODUCTION, async (port) => {
  assert.match((await get(port, "/api/ready")).body, /"config":true/);
  assertHidden(await outbox(port), "production");
}));

test("control: on this computer the outbox works, but not through a public name or a proxy", () => serve(LOCAL, async (port) => {
  assert.ok((await outbox(port)).includes(CODE), "the canary is really there");
  assertHidden(await outbox(port, { Host: "app.aamantra-test.net" }), "public host name");
  assertHidden(await outbox(port, { "X-Forwarded-For": "203.0.113.7" }), "proxied visitor");
}));
});
