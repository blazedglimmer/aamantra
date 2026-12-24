// Restore drill (D50): two real copies of the database are taken ("the backup"), then people delete,
// restore, hold and take down content. One copy is replayed from the old database, the other from the
// log lines, through the same command an operator runs. Neither may bring anything back.
// The copy uses PostgreSQL's TEMPLATE, not a hosted point-in-time restore: that drill stays open.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import pg from "pg";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

const run = promisify(execFile);
const urls = {} as { superUrl: string; appUrl: string };
const copies = ["replay_from_db", "replay_from_log"].map((n) => `aamantra_test_${n}`);
const onDb = (u: string, name: string) => { const x = new URL(u); x.pathname = `/${name}`; return x.href; };
const ids: Record<string, { c: string; inv: string; slug: string; photo?: string }> = {};
let gone: { id: string }, leaving: { id: string }, back: { id: string }, logFile: string, dir: string;

const sql = async (u: string, q: string, p: unknown[] = []) => { const c = new pg.Client({ connectionString: u }); await c.connect(); try { return (await c.query(q, p)).rows; } finally { await c.end(); } };
const replay = async (copy: string, args: string[]) => {
  try { const r = await run(process.execPath, ["--conditions=react-server", "scripts/db-replay.ts", ...args], { env: { ...process.env, DATABASE_URL: onDb(urls.appUrl, copy), OLD_DATABASE_URL: urls.appUrl } }); return { code: 0, out: r.stdout, err: r.stderr }; }
  catch (e) { const x = e as { code: number; stdout: string; stderr: string }; return { code: x.code, out: x.stdout, err: x.stderr }; }
};

before(async () => {
  Object.assign(urls, await setupTestDb());
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "aam-replay-"));
  logFile = path.join(dir, "drain.jsonl");
  const svc = await import("../../src/modules/celebrations/service.ts"), pub = await import("../../src/modules/publishing/service.ts");
  const media = await import("../../src/modules/media/service.ts"), admin = await import("../../src/modules/admin/service.ts");
  const account = await import("../../src/modules/auth/account.ts"), jobs = await import("../../src/modules/maintenance/jobs.ts");
  const { db } = await import("../../src/lib/db.ts");
  const adminU = await makeUser("admin@example.test");
  [gone, leaving, back] = await Promise.all(["gone", "leaving", "back"].map((n) => makeUser(`${n}@example.test`)));
  const owner = await makeUser("owner@example.test");

  const live = async (name: string, userId = owner.id, withPhoto = false) => {
    await db().rateLimitBucket.deleteMany({});
    const c = await svc.createCelebration(userId, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
    let rev = await svc.savePrincipals(userId, c.id, c.revision, { principals: [{ name: { en: "Anushree" } }, { name: { en: "Siddharth" } }] });
    rev = await svc.saveEvents(userId, c.id, rev, { venues: [{ id: "new-venue1", kind: "VENUE", name: { en: "Test Hall" }, city: { en: "Pune" }, precision: "EXACT" }], events: [{ name: { en: "Wedding" }, date: "2027-02-13", startTime: "11:35", venueId: "new-venue1" }] });
    await svc.saveDesign(userId, c.id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
    let photo: string | undefined;
    if (withPhoto) { photo = (await media.uploadPhoto(userId, c.id, await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 9, g: 90, b: 40 } } }).jpeg().toBuffer())).id; await media.setCover(userId, photo, c.id); }
    const s = await pub.submitForReview(userId, c.id, { accepted: true });
    const { slug } = await pub.approve({ type: "ADMIN", id: adminU.id }, s.invitationId, s.versionId);
    ids[name] = { c: c.id, inv: s.invitationId, slug, photo };
  };
  for (const n of ["untouched", "deleted", "undone", "purged", "takendown", "lifted", "offline"]) await live(n);
  await live("photoHeld", owner.id, true);
  await live("gonesPage", gone.id); await live("leavingsPage", leaving.id); await live("backsPage", back.id);
  await db().session.create({ data: { id: "old-session", token: "old-session-token", expiresAt: new Date(Date.now() + 864e5), updatedAt: new Date(), userId: owner.id } });
  await db().emailMessage.create({ data: { idempotencyKey: "unsent", tag: "t", to: "owner@example.test", subject: "s", html: "h", text: "t", nextAttemptAt: new Date() } });

  // The backup.
  await db().$disconnect();
  for (const c of copies) {
    const root = onDb(urls.superUrl, "postgres");
    await sql(root, `DROP DATABASE IF EXISTS "${c}"`);
    await sql(root, `CREATE DATABASE "${c}" TEMPLATE "${new URL(urls.appUrl).pathname.slice(1)}" OWNER aamantra_migrate`);
  }

  // Everything after the backup, with the log drain listening.
  const info = console.info;
  console.info = (l: string) => fs.appendFileSync(logFile, `${l}\n`);
  try {
    await svc.softDeleteCelebration(owner.id, ids.deleted.c);
    await svc.softDeleteCelebration(owner.id, ids.undone.c); await svc.restoreCelebration(owner.id, ids.undone.c);
    await svc.softDeleteCelebration(owner.id, ids.purged.c);
    await pub.takeDown(adminU.id, ids.takendown.inv, "Reported by the family");
    await pub.takeDown(adminU.id, ids.lifted.inv, "Taken down by mistake"); await pub.restoreFromTakedown(adminU.id, ids.lifted.inv);
    await pub.unpublish(owner.id, ids.offline.c);
    await pub.revokeReviewLinks(owner.id, ids.untouched.c);
    await admin.holdMedia(adminU.id, ids.photoHeld.photo!, "reported");
    await account.requestDeletion(gone.id, "gone@example.test");
    await account.requestDeletion(leaving.id, "leaving@example.test");
    await account.requestDeletion(back.id, "back@example.test"); await account.restoreAccount(back.id);
    await live("createdLater"); await svc.softDeleteCelebration(owner.id, ids.createdLater.c);
    const old = new Date(Date.now() - 40 * 864e5);
    await db().celebration.update({ where: { id: ids.purged.c }, data: { deletedAt: old } });
    await db().user.update({ where: { id: gone.id }, data: { deletionRequestedAt: old } });
    assert.deepEqual((await jobs.purge()).result, { celebrations: 1, users: 1, photos: 0, kept: 0, errors: 0 });
  } finally { console.info = info; }
});
after(async () => {
  await teardown();
  for (const c of copies) await sql(onDb(urls.superUrl, "postgres"), `DROP DATABASE IF EXISTS "${c}" WITH (FORCE)`);
  fs.rmSync(dir, { recursive: true, force: true });
});

const STATE = `SELECT c.id, i.status::text AS status, c."deletedAt" IS NOT NULL AS deleted, c."legalHoldUntil"::date::text AS hold, i."reviewTokenVersion" AS links FROM "Celebration" c JOIN "Invitation" i ON i."celebrationId" = c.id ORDER BY c.id`;

test("audit lines in the log carry the IDs a replay needs, and nothing else", () => {
  const lines = fs.readFileSync(logFile, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((l) => l.event === "audit");
  const t = lines.find((l) => l.action === "admin.takedown");
  assert.equal(t.targetId, ids.takendown.inv); assert.equal(t.meta.celebrationId, ids.takendown.c);
  assert.ok(!/Anushree|example\.test|Reported by/.test(JSON.stringify(lines)));
});

test("without --apply nothing changes", async () => {
  const before = await sql(onDb(urls.appUrl, copies[0]), STATE);
  const r = await replay(copies[0], ["--from-database"]);
  assert.equal(r.code, 0, r.err); assert.match(r.out, /"purge\.celebration": 2/); assert.match(r.out, /Nothing was changed/);
  assert.deepEqual(await sql(onDb(urls.appUrl, copies[0]), STATE), before);
});

for (const [i, args] of [["--from-database"], ["--from-log"]].entries()) test(`the restored database matches the lost one, replayed ${args[0]}`, async () => {
  const copy = onDb(urls.appUrl, copies[i]), full = [...args, ...(i ? [logFile] : []), "--apply"];
  const r = await replay(copies[i], full);
  assert.equal(r.code, 0, r.err);
  const want = (await sql(urls.appUrl, STATE)).filter((x) => x.id !== ids.createdLater.c); // written after the backup: lost
  assert.deepEqual(await sql(copy, STATE), want);
  const got = Object.fromEntries((await sql(copy, STATE)).map((x) => [x.id, x]));
  assert.equal(got[ids.untouched.c].status, "PUBLISHED"); assert.equal(got[ids.takendown.c].status, "TAKEN_DOWN"); assert.equal(got[ids.offline.c].status, "UNPUBLISHED");
  assert.equal(got[ids.purged.c], undefined); assert.equal(got[ids.gonesPage.c], undefined);
  assert.deepEqual((await sql(copy, `SELECT id FROM "user" WHERE id = $1`, [gone.id])), []);
  assert.deepEqual((await sql(copy, `SELECT "deletionRequestedAt" IS NOT NULL AS d FROM "user" WHERE id = ANY($1) ORDER BY email`, [[leaving.id, back.id]])).map((x) => x.d), [false, true]);
  assert.equal((await sql(copy, `SELECT status::text AS s FROM "MediaAsset" WHERE id = $1`, [ids.photoHeld.photo]))[0].s, "HELD");
  assert.equal((await sql(copy, `SELECT count(*)::int AS n FROM "Slug" WHERE status = 'RETIRED' AND slug IS NULL`))[0].n, 2, "purged links stay retired");
  assert.equal((await sql(copy, `SELECT count(*)::int AS n FROM session`))[0].n, 0, "everyone signs in again");
  assert.equal((await sql(copy, `SELECT status::text AS s FROM "EmailMessage" WHERE "idempotencyKey" = 'unsent'`))[0].s, "FAILED", "not mailed twice");
  // The history is complete, and a second run finds nothing to do.
  const missing = await sql(urls.appUrl, `SELECT id FROM "AuditLog"`), have = new Set((await sql(copy, `SELECT id FROM "AuditLog"`)).map((x) => x.id));
  assert.deepEqual(missing.filter((x) => !have.has(x.id)), []);
  const again = await replay(copies[i], full);
  assert.equal(again.code, 0, again.err); assert.match(again.out, /"applied": \{\}/);
});

test("a damaged log export is refused instead of skipping events", async () => {
  for (const line of ['{"event":"audit","id":"x"', '{"event":"audit","at":"2026-12-01T00:00:00Z","action":"celebration.delete"}']) {
    const f = path.join(dir, "bad.jsonl"); fs.writeFileSync(f, line);
    assert.notEqual((await replay(copies[1], ["--from-log", f, "--apply"])).code, 0);
  }
  assert.equal((await replay(copies[1], [])).code, 2);
});
