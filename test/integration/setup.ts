// Integration-test harness: a fresh database per test file (`aamantra_test_<file>`) on the local
// embedded PostgreSQL cluster (npm run db:start), migrated with the real migrations and grants, used
// through the runtime role (aamantra_app) exactly as the application uses it. Files go to a temp
// directory. One database per file lets the files run side by side without seeing each other's rows.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import "../../scripts/load-env.ts";
import { ensureDatabase, migrate, url } from "../../scripts/db/cluster.ts";

const DB = `aamantra_test_${path.basename(process.argv[1] ?? "adhoc").replace(/\.test\.ts$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
// Roles belong to the whole cluster, and concurrent ALTER ROLE statements on one role fail with
// "tuple concurrently updated", so parallel files take turns on this lock.
const SETUP_LOCK = 740021;
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set (copy .env.example to .env.local)`); return v; };

export async function setupTestDb(opts: { open?: boolean } = {}) {
  const port = Number(process.env.LOCAL_PG_PORT ?? 54329);
  const superPw = need("LOCAL_PG_SUPER_PASSWORD");
  const admin = new pg.Client({ host: "127.0.0.1", port, user: "postgres", password: superPw, database: "postgres" });
  try { await admin.connect(); } catch { throw new Error("Local PostgreSQL is not running: start it with `npm run db:start`."); }
  try {
    await admin.query("SELECT pg_advisory_lock($1)", [SETUP_LOCK]);
    await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`, [DB]);
    await admin.query(`DROP DATABASE IF EXISTS "${DB}"`);
    await ensureDatabase(port, superPw, { migratePassword: need("LOCAL_PG_MIGRATE_PASSWORD"), appPassword: need("LOCAL_PG_APP_PASSWORD"), database: DB });
  } finally { await admin.end(); } // closing the session releases the lock
  const migrateUrl = url("aamantra_migrate", need("LOCAL_PG_MIGRATE_PASSWORD"), port, DB);
  const devnull = process.stdout.write.bind(process.stdout);
  process.stdout.write = (() => true) as never; // keep Prisma's migrate output out of the TAP stream
  try { await migrate(migrateUrl); } finally { process.stdout.write = devnull; }
  process.env.DATABASE_URL = url("aamantra_app", need("LOCAL_PG_APP_PASSWORD"), port, DB);
  process.env.LOCAL_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "aam-test-"));
  process.env.PUBLICATION_REQUIRES_APPROVAL = "true";
  process.env.PHOTO_UPLOADS_ENABLED = "true";
  process.env.SHARE_BASE_URL = "";
  process.env.APP_ENV = "local";
  process.env.ADMIN_EMAILS = "admin@example.test,setup-admin@example.test";
  const { resetEnvForTests } = await import("../../src/lib/env.ts");
  resetEnvForTests();
  if (opts.open !== false) await makeUser("setup-admin@example.test"); // nothing opens before an admin is enrolled (F-5)
  return { superUrl: url("postgres", superPw, port, DB), appUrl: process.env.DATABASE_URL, migrateUrl };
}

export async function teardown() {
  const { db } = await import("../../src/lib/db.ts");
  await db().$disconnect();
  if (process.env.LOCAL_DATA_DIR?.includes("aam-test-")) fs.rmSync(process.env.LOCAL_DATA_DIR, { recursive: true, force: true });
}

// Creates a user row directly (the auth flow itself is covered by the HTTP smoke test). The user has
// accepted the current notices unless the test is about someone who has not.
export async function makeUser(email: string, opts: { consented?: boolean; enrolled?: boolean } = {}) {
  const { db } = await import("../../src/lib/db.ts");
  const { NOTICE_VERSIONS } = await import("../../src/modules/auth/consent.ts");
  const u = await db().user.create({ data: { id: crypto.randomUUID(), email, name: email.split("@")[0], emailVerified: true } });
  if (opts.enrolled ?? /^(setup-)?admin@/.test(email)) await enrol(u.id);
  if (opts.consented !== false) await db().consentRecord.createMany({ data: (Object.entries(NOTICE_VERSIONS) as [keyof typeof NOTICE_VERSIONS, string][]).map(([purpose, noticeVersion]) => ({ userId: u.id, purpose, noticeVersion, granted: true })) });
  return u;
}

/** What a finished two-step enrolment leaves behind (the real one is covered in test/e2e). */
export async function enrol(userId: string) {
  const { db } = await import("../../src/lib/db.ts");
  await db().twoFactor.create({ data: { id: crypto.randomUUID(), userId, secret: "s", backupCodes: "b", verified: true } });
  await db().user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
}
