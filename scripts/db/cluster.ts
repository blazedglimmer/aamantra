// Local PostgreSQL for development and tests, without a system install or Docker: the
// embedded-postgres package ships real PostgreSQL 17 binaries. Development and CI only; staging
// and production use Neon (SYSTEM-ARCHITECTURE §7). Roles mirror production (D49):
// aamantra_migrate owns the schema, aamantra_app is the runtime role.
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export type ClusterOptions = { dir: string; port: number; superPassword: string; persistent: boolean };
export type Roles = { migratePassword: string; appPassword: string; database: string };

export async function startCluster(o: ClusterOptions) {
  const fresh = !fs.existsSync(path.join(o.dir, "PG_VERSION"));
  const cluster = new EmbeddedPostgres({ databaseDir: o.dir, user: "postgres", password: o.superPassword, port: o.port, persistent: o.persistent, initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {}, onError: () => {} });
  if (fresh) await cluster.initialise();
  await cluster.start();
  return cluster;
}

const q = (s: string) => `'${s.replaceAll("'", "''")}'`;

export async function ensureDatabase(port: number, superPassword: string, r: Roles) {
  const admin = new pg.Client({ host: "127.0.0.1", port, user: "postgres", password: superPassword, database: "postgres" });
  await admin.connect();
  try {
    for (const [role, pw] of [["aamantra_migrate", r.migratePassword], ["aamantra_app", r.appPassword]] as const) {
      const exists = await admin.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [role]);
      await admin.query(`${exists.rowCount ? "ALTER" : "CREATE"} ROLE ${role} LOGIN PASSWORD ${q(pw)} NOSUPERUSER NOCREATEROLE NOCREATEDB`);
    }
    const db = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [r.database]);
    // UTF-8 explicitly: on Windows the cluster default can be WIN1252, which cannot store Devanagari.
    if (!db.rowCount) await admin.query(`CREATE DATABASE "${r.database}" OWNER aamantra_migrate ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0`);
    const enc = await admin.query("SELECT pg_encoding_to_char(encoding) AS e FROM pg_database WHERE datname = $1", [r.database]);
    if (enc.rows[0]?.e !== "UTF8") throw new Error(`Database ${r.database} is ${enc.rows[0]?.e}, not UTF8: drop it and run again`);
  } finally {
    await admin.end();
  }
  // PostgreSQL 15+: the public schema belongs to the database owner (aamantra_migrate).
  const own = new pg.Client({ host: "127.0.0.1", port, user: "postgres", password: superPassword, database: r.database });
  await own.connect();
  try {
    await own.query("ALTER SCHEMA public OWNER TO aamantra_migrate");
    await own.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
  } finally {
    await own.end();
  }
}

export const url = (user: string, password: string, port: number, database: string) =>
  `postgresql://${user}:${encodeURIComponent(password)}@127.0.0.1:${port}/${database}`;

// Applies migrations with Prisma (as the migration role), then the runtime grants.
export async function migrate(migrateUrl: string) {
  execFileSync(process.execPath, [path.resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"], { stdio: "inherit", env: { ...process.env, DATABASE_URL_MIGRATE: migrateUrl } });
  const c = new pg.Client({ connectionString: migrateUrl });
  await c.connect();
  try {
    await c.query(fs.readFileSync(path.resolve("prisma/sql/grants.sql"), "utf8"));
  } finally {
    await c.end();
  }
}
