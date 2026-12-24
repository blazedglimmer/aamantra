// What a guest would see for each link, on the database in DATABASE_URL (used on restored copies).
import { resolveGuest } from "../../../src/modules/publishing/service.ts";
import { db } from "../../../src/lib/db.ts";
const out: Record<string, { kind: string; to?: string }> = {};
for (const slug of process.argv.slice(2)) { const g = await resolveGuest(slug); out[slug] = { kind: g.kind, ...(g.kind === "redirect" ? { to: g.to } : {}) }; }
console.log(JSON.stringify(out));
await db().$disconnect();
