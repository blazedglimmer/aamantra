// Deployment configuration: local defaults are refused outside local development, every problem is
// listed by name, and no value is ever printed.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { env, resetEnvForTests } from "../../src/lib/env.ts";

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
