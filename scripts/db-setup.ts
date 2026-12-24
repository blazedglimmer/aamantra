// `npm run db:setup`: on a PostgreSQL server that is ALREADY running on 127.0.0.1, creates the two roles and
// the database named in DATABASE_URL_MIGRATE, if they are missing. For CI and for a separate test database;
// `npm run db:start` does the same for the development database. Never used for staging or production.
import "./load-env.ts";
import { ensureDatabase } from "./db/cluster.ts";

const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set`); return v; };
const target = new URL(need("DATABASE_URL_MIGRATE"));
if (!["127.0.0.1", "localhost"].includes(target.hostname)) throw new Error("db:setup works only on this computer's own PostgreSQL");
const database = target.pathname.slice(1);
await ensureDatabase(Number(target.port || 5432), need("LOCAL_PG_SUPER_PASSWORD"), { migratePassword: need("LOCAL_PG_MIGRATE_PASSWORD"), appPassword: need("LOCAL_PG_APP_PASSWORD"), database });
console.log(`Roles and database ${database} are ready.`);
