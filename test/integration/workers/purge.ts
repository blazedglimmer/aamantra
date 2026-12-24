// The nightly purge, on the database in DATABASE_URL (used on restored copies).
import { purge } from "../../../src/modules/maintenance/jobs.ts";
import { db } from "../../../src/lib/db.ts";
const r = await purge();
await db().$disconnect();
if (r.status !== "SUCCEEDED") throw new Error(r.error ?? r.status);
