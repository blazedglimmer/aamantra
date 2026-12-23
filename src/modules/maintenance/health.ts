// Readiness: can this instance serve requests? Configuration parses, the database answers, and the
// schema is the one this build expects. Results are cached for a few seconds so that a public caller
// cannot turn the endpoint into database load. Reports pass/fail names only, never values.
import "server-only";
import { db } from "../../lib/db.ts";
import { env } from "../../lib/env.ts";
import { captureError } from "../../lib/observability.ts";

export type Readiness = { ok: boolean; checks: { config: boolean; database: boolean; schema: boolean } };
const TTL_MS = 5000, TIMEOUT_MS = 3000;
let cached: { at: number; value: Promise<Readiness> } | null = null;

const within = <T>(p: Promise<T>) => {
  let t: NodeJS.Timeout;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error("readiness check timed out")), TIMEOUT_MS); })]).finally(() => clearTimeout(t));
};
async function check(op: string, fn: () => unknown): Promise<boolean> {
  try { await within(Promise.resolve().then(fn)); return true; } catch (e) { captureError(e, { area: "app", op: `ready.${op}` }); return false; }
}

async function run(): Promise<Readiness> {
  const config = await check("config", () => env());
  const database = config && await check("database", () => db().$queryRaw`SELECT 1`);
  // One column from the newest migration: fails if the code is ahead of the database.
  const schema = database && await check("schema", () => db().$queryRaw`SELECT "nextAttemptAt" FROM "EmailMessage" LIMIT 0`);
  return { ok: config && database && schema, checks: { config, database, schema } };
}
export function readiness(): Promise<Readiness> {
  if (!cached || Date.now() - cached.at > TTL_MS) cached = { at: Date.now(), value: run() };
  return cached.value;
}
