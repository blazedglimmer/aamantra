// `npm run db:start`: starts the local development database and keeps it running (Ctrl+C stops it).
// Data lives in .data/postgres (git-ignored). Passwords come from .env.local (see .env.example).
import "./load-env.ts";
import { startCluster, ensureDatabase } from "./db/cluster.ts";

const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set: copy .env.example to .env.local`); return v; };
const port = Number(process.env.LOCAL_PG_PORT ?? 54329);
const superPassword = need("LOCAL_PG_SUPER_PASSWORD");
const cluster = await startCluster({ dir: ".data/postgres", port, superPassword, persistent: true });
await ensureDatabase(port, superPassword, { migratePassword: need("LOCAL_PG_MIGRATE_PASSWORD"), appPassword: need("LOCAL_PG_APP_PASSWORD"), database: "aamantra" });
console.log(`Local PostgreSQL 17 on 127.0.0.1:${port} (database aamantra). Ctrl+C to stop.`);
const stop = async () => { await cluster.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
