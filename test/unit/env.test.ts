// Deployment configuration: local defaults are refused outside local development, every problem is
// listed by name, and no value is ever printed.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { env, isLocal, resetEnvForTests } from "../../src/lib/env.ts";
import { isLoopbackRequest } from "../../src/lib/loopback.ts";

const saved = { ...process.env };
after(() => { for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); resetEnvForTests(); });
const s = () => randomBytes(32).toString("base64url");
const good = (): Record<string, string> => ({
  APP_ENV: "production", APP_URL: "https://app.aamantra-test.net", DATABASE_URL: "postgresql://u:p@db.aamantra-test.net/x", BETTER_AUTH_SECRET: s(), SLUG_PEPPER: s(), REVIEW_LINK_KEY: s(), RENDER_TOKEN_KEY: s(), ADMIN_STEPUP_KEY: s(), CRON_SECRET: s(),
  EMAIL_REPLY_TO: "help@aamantra-test.net", EMAIL_TRANSPORT: "resend", RESEND_API_KEY: "k", EMAIL_FROM: "Aamantra <hello@aamantra-test.net>", STORAGE_DRIVER: "vercel-blob", BLOB_PRIVATE_READ_WRITE_TOKEN: "a", BLOB_PUBLIC_READ_WRITE_TOKEN: "b", PUBLIC_MEDIA_ORIGIN: "https://media.aamantra-test.net",
  RENDERER: "sparticuz", CHROMIUM_PATH: "", ADMIN_EMAILS: "a@aamantra-test.net", BETA_ALLOWLIST_ENABLED: "true", BETA_ALLOWLIST_KEY: s(), PUBLICATION_REQUIRES_APPROVAL: "true", DESIGN_STUDY_ENABLED: "false", CUSTOMER_LOCALES: "en,mr", SHARE_BASE_URL: "",
});
const load = (over: Record<string, string> = {}) => { Object.assign(process.env, good(), over); resetEnvForTests(); return env(); };

test("a complete production configuration is accepted, with the share domain still undecided", () => { assert.equal(load().APP_ENV, "production"); });

test("each unsafe setting is refused by name", () => {
  const same = s();
  const cases: [Record<string, string>, RegExp][] = [
    [{ APP_URL: "http://app.aamantra-test.net" }, /APP_URL/], [{ APP_URL: "https://app.aamantra-test.net/x" }, /APP_URL/], [{ SHARE_BASE_URL: "http://x.net" }, /SHARE_BASE_URL/],
    [{ EMAIL_TRANSPORT: "outbox" }, /outbox/], [{ EMAIL_FROM: "Aamantra <no-reply@example.test>" }, /EMAIL_FROM/], [{ RESEND_API_KEY: "" }, /RESEND_API_KEY/], [{ EMAIL_REPLY_TO: "" }, /EMAIL_REPLY_TO/],
    [{ STORAGE_DRIVER: "local" }, /STORAGE_DRIVER/], [{ BLOB_PUBLIC_READ_WRITE_TOKEN: "" }, /BLOB_/], [{ BLOB_PUBLIC_READ_WRITE_TOKEN: "a" }, /must be different/], [{ PUBLIC_MEDIA_ORIGIN: "" }, /PUBLIC_MEDIA_ORIGIN/],
    [{ RENDERER: "local" }, /CHROMIUM_PATH/], [{ ADMIN_EMAILS: "" }, /ADMIN_EMAILS/], [{ BETA_ALLOWLIST_KEY: "short" }, /BETA_ALLOWLIST_KEY/], [{ BETA_ALLOWLIST_ENABLED: "false" }, /BETA_ALLOWLIST_ENABLED/],
    [{ PUBLICATION_REQUIRES_APPROVAL: "false" }, /approval/], [{ SLUG_PEPPER: same, CRON_SECRET: same }, /every secret/], [{ CRON_SECRET: "a".repeat(40) }, /CRON_SECRET/], [{ CRON_SECRET: "change-me-change-me-change-me-1234567890" }, /CRON_SECRET/],
    [{ DESIGN_STUDY_ENABLED: "true" }, /DESIGN_STUDY/], [{ CUSTOMER_LOCALES: "en,mr,hi" }, /CUSTOMER_LOCALES/],
  ];
  for (const [over, re] of cases) assert.throws(() => load(over), re, JSON.stringify(Object.keys(over)));
});

test("all problems are reported together and values are not echoed", () => {
  const secret = "change-me-super-private-value-0123456789";
  try { load({ APP_URL: "http://x.net", STORAGE_DRIVER: "local", CRON_SECRET: secret }); assert.fail("accepted"); }
  catch (e) { const m = (e as Error).message; assert.match(m, /APP_URL.*STORAGE_DRIVER.*CRON_SECRET/); assert.ok(!m.includes(secret)); }
});

// ---- F-1: APP_ENV fails closed --------------------------------------------------------------------
const local = { APP_ENV: "local", APP_URL: "http://localhost:3000", EMAIL_TRANSPORT: "outbox", STORAGE_DRIVER: "local", RENDERER: "local" };

test("a missing, empty or misspelt APP_ENV is refused: it never falls back to local", () => {
  for (const v of [undefined, "", " ", "Local", "prod", "development"]) {
    Object.assign(process.env, good(), local);
    if (v === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = v;
    resetEnvForTests();
    assert.throws(() => env(), /APP_ENV: must be set to local, staging or production/, JSON.stringify(v));
    assert.throws(() => isLocal(), /APP_ENV/, "code that asks 'is this local?' gets an error, not yes");
  }
});

test("APP_ENV=local is accepted only on this computer", () => {
  for (const APP_URL of ["http://localhost:3000", "http://127.0.0.1:3100", "http://[::1]:3000"]) assert.equal(load({ ...local, APP_URL }).APP_ENV, "local", APP_URL);
  for (const APP_URL of ["https://app.aamantra-test.net", "http://192.168.1.20:3000", "https://localhost.evil.example", "http://127.0.0.1.nip.io"]) assert.throws(() => load({ ...local, APP_URL }), /APP_ENV=local needs an APP_URL on this computer/, APP_URL);
  for (const marker of ["VERCEL", "AWS_LAMBDA_FUNCTION_NAME", "K_SERVICE", "KUBERNETES_SERVICE_HOST"]) {
    try { assert.throws(() => load({ ...local, [marker]: "1" }), /refused on a hosting platform/, marker); } finally { delete process.env[marker]; }
  }
});

test("the outbox cannot be read outside local development, whoever asks", async () => {
  const { readOutbox } = await import("../../src/lib/email/send.ts");
  load(); assert.throws(() => readOutbox(), /only in local development/);
  load({ APP_ENV: "staging" }); assert.throws(() => readOutbox(), /only in local development/);
  delete process.env.APP_ENV; resetEnvForTests(); assert.throws(() => readOutbox(), /APP_ENV/);
});

test("a request counts as local only if every address in it is this computer", () => {
  const req = (h: Record<string, string>) => isLoopbackRequest(new Headers(h));
  assert.ok(req({ host: "localhost:3000" })); assert.ok(req({ host: "[::1]:3000", "x-forwarded-for": "::1" })); assert.ok(req({ host: "127.0.0.1", "x-forwarded-host": "127.0.0.1", "x-forwarded-for": "::ffff:127.0.0.1" }));
  for (const h of [{}, { host: "app.aamantra-test.net" }, { host: "192.168.1.20:3000" }, { host: "localhost:3000", "x-forwarded-host": "app.aamantra-test.net" }, { host: "localhost:3000", "x-forwarded-for": "203.0.113.7" }, { host: "localhost", "x-forwarded-for": "127.0.0.1, 203.0.113.7" }, { host: "localhost", "x-real-ip": "203.0.113.7" }, { host: "localhost", forwarded: "for=203.0.113.7" }] as Record<string, string>[]) assert.ok(!req(h), JSON.stringify(h));
});
