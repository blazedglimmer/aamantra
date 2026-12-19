// One simulated application instance: its own process, its own connection pool. Fires `n` concurrent
// hits at one policy/identifier and prints how many were allowed.
import { limit } from "../../../src/lib/rate-limit.ts";
import { db } from "../../../src/lib/db.ts";

const [, , policyJson, identifier, n] = process.argv;
const policy = JSON.parse(policyJson);
const results = await Promise.all(Array.from({ length: Number(n) }, () => limit(policy, identifier)));
process.stdout.write(JSON.stringify({ allowed: results.filter((r) => r.ok).length, degraded: results.filter((r) => r.degraded).length }));
await db().$disconnect();
