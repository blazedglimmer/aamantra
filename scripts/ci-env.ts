// `npm run ci:env`: writes .env.local for a throwaway machine (CI, or a clean clone used as a rehearsal):
// fresh random secrets, synthetic accounts only, nothing that can send, pay or deploy. Never overwrites a file.
import crypto from "node:crypto";
import fs from "node:fs";
import { hmacHex } from "../src/lib/crypto.ts";

const secret = () => crypto.randomBytes(32).toString("base64url");
const port = Number(process.env.CI_PG_PORT ?? 54329), db = process.env.CI_PG_DATABASE ?? "aamantra";
const superPw = process.env.CI_PG_SUPER_PASSWORD ?? secret(), migratePw = secret(), appPw = secret(), allowlistKey = secret();
const vars: Record<string, string> = {
  APP_ENV: "local", APP_URL: process.env.CI_APP_URL ?? "http://localhost:3000",
  DATABASE_URL: `postgresql://aamantra_app:${appPw}@127.0.0.1:${port}/${db}`,
  DATABASE_URL_MIGRATE: `postgresql://aamantra_migrate:${migratePw}@127.0.0.1:${port}/${db}`,
  LOCAL_PG_PORT: String(port), LOCAL_PG_SUPER_PASSWORD: superPw, LOCAL_PG_MIGRATE_PASSWORD: migratePw, LOCAL_PG_APP_PASSWORD: appPw,
  BETTER_AUTH_SECRET: secret(), SLUG_PEPPER: secret(), REVIEW_LINK_KEY: secret(), RENDER_TOKEN_KEY: secret(), ADMIN_STEPUP_KEY: secret(), CRON_SECRET: secret(),
  ADMIN_EMAILS: "admin@example.test,setup-admin@example.test", BETA_ALLOWLIST_ENABLED: "true", BETA_ALLOWLIST_KEY: allowlistKey,
  BETA_ALLOWLIST_HMACS: ["admin", "creator", "second"].map((n) => hmacHex(allowlistKey, `${n}@example.test`)).join(","),
  EMAIL_TRANSPORT: "outbox", EMAIL_FROM: '"Aamantra <no-reply@example.invalid>"', STORAGE_DRIVER: "local", RENDERER: "local",
  PUBLICATION_REQUIRES_APPROVAL: "true", PHOTO_UPLOADS_ENABLED: "true", CUSTOMER_LOCALES: "en,mr",
};
fs.writeFileSync(".env.local", `# Written by npm run ci:env. Synthetic values for a throwaway machine.\n${Object.entries(vars).map(([k, v]) => `${k}=${v}`).join("\n")}\n`, { flag: "wx" });
console.log(".env.local written: random secrets, synthetic accounts, local outbox.");
