// Restore replay (docs/runbooks/BACKUP-AND-RESTORE.md, D50). Point DATABASE_URL at the RESTORED
// database, before any traffic reaches it, then:
//   npm run db:replay -- --from-database            events read from OLD_DATABASE_URL (preferred)
//   npm run db:replay -- --from-log drain.jsonl     events read from "audit" lines in a log export
// Without --apply it only prints what it would do. The exit code is 0 only if nothing is left to decide.
import "./load-env.ts";
import fs from "node:fs";
import readline from "node:readline";
import pg from "pg";

const args = process.argv.slice(2), after = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const file = after("--from-log"), fromDb = args.includes("--from-database"), apply = args.includes("--apply");
if (!!file === fromDb) { console.error("Use either --from-database or --from-log <file>."); process.exit(2); }
const { auditGaps, OPEN_ITEMS, parseAuditEvent, previewReplay, replayAudit, resurrected } = await import("../src/modules/maintenance/replay.ts");
const { db } = await import("../src/lib/db.ts");

const events: NonNullable<ReturnType<typeof parseAuditEvent>>[] = [];
const committed = new Set<string>(), links = new Map<string, string>(), oldItems = new Set<string>();
if (fromDb) {
  const old = process.env.OLD_DATABASE_URL;
  if (!old || old === process.env.DATABASE_URL) { console.error("OLD_DATABASE_URL must name the database that was replaced, not the restored one."); process.exit(2); }
  const c = new pg.Client({ connectionString: old });
  await c.connect();
  try {
    await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY"); // one moment, never changed
    for (const r of (await c.query(`SELECT row_to_json(a) AS e FROM "AuditLog" a ORDER BY seq`)).rows) events.push(parseAuditEvent(r.e)!);
    for (const r of (await c.query(`SELECT "slugHash", slug FROM "Slug" WHERE slug IS NOT NULL`)).rows) links.set(r.slugHash, r.slug);
    for (const r of (await c.query(OPEN_ITEMS)).rows) oldItems.add(r.item);
  } finally { await c.end(); }
} else {
  let n = 0;
  for await (const line of readline.createInterface({ input: fs.createReadStream(file!), crlfDelay: Infinity })) {
    n++;
    if (!line.includes('"audit')) continue;
    let v: unknown;
    try { v = JSON.parse(line); } catch { console.error(`Line ${n} is not valid JSON. Fix the export; events must not be skipped.`); process.exit(2); }
    if ((v as { event?: unknown }).event === "audit.committed") { const id = (v as { id?: unknown }).id; if (typeof id === "string") committed.add(id); continue; }
    const e = parseAuditEvent(v);
    if (e) events.push(e);
  }
}
let exit = 0;
const stop = (m: string) => { console.error(m); exit = 1; };
let blocked = false;
if (file) {
  const lines = events.length, gaps = await auditGaps(events);
  if (!lines) { stop("The export holds no audit events, so it proves nothing. Nothing was changed. Check the period and the filter."); blocked = true; }
  else console.log(`The export's last audit event is from ${events.reduce((a, b) => (a.seq > b.seq ? a : b)).at.toISOString()}. It cannot show whether anything happened after that: compare it with the time of the loss.`);
  if (gaps.length) {
    stop(`Audit events are missing from the export: numbers ${gaps.join(", ")}. A deletion, takedown or withdrawal may be among them.`);
    if (!args.includes("--despite-gaps")) { blocked = true; console.error("Nothing was changed. Export the missing lines and run it again. Only if they are lost for good: --despite-gaps."); }
  }
}
console.log("Would replay:", JSON.stringify(await previewReplay(events), null, 2));
if (blocked) { /* explained above */ } else if (apply) {
  const r = await replayAudit(events, fromDb ? { links } : { committed });
  console.log("Done:", JSON.stringify(r, null, 2));
  if (r.kept.length) stop(`${r.kept.length} purges were not repeated because the content is on hold in the restored database. Check them before going live.`);
  if (r.unconfirmed.length) stop(`${r.unconfirmed.length} events were not applied, because it is not certain that they took effect: they bring something back, or erase it for good. Their targets stay deleted, offline or on hold. Settle each one with its owner or an admin (docs/runbooks/BACKUP-AND-RESTORE.md).`);
  if (r.doubtful.length) stop(`${r.doubtful.length} events were applied although the log does not confirm them, because they close something. Nothing was erased; what was deleted can be restored for 30 days from now. Check each one.`);
  if (r.outdated.length) console.log(`${r.outdated.length} invitations are online with an older approved text than before the loss. Tell the owners, who can correct it or take it offline.`);
  if (r.relinked.length) console.log(`${r.relinked.length} invitations have a new link, because the changed link is only known by its hash. Links already shared redirect to it. Tell the owners.`);
  if (fromDb) {
    const back = await resurrected(oldItems);
    if (back.length) stop(`${back.length} things are more open than they were in the old database, and no audit event explains it:\n  ${back.join("\n  ")}\nDo not go live. Decide for each whether the old database lost it by accident or somebody removed it on purpose.`);
  }
} else console.log("Nothing was changed. Add --apply to run it.");
await db().$disconnect();
process.exit(exit);
