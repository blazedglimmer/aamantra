// Database guarantees (DATABASE-DESIGN §5, D49): privileges of the runtime role, immutability
// triggers, same-celebration reference triggers and CHECK constraints, exercised as aamantra_app.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

let app: pg.Client;
let ids: { a: string; b: string; inv: string; ver: string };

before(async () => {
  const u = await setupTestDb();
  app = new pg.Client({ connectionString: u.appUrl });
  await app.connect();
  const { db } = await import("../../src/lib/db.ts");
  const user = await makeUser("db-owner@example.test");
  const mk = () => db().celebration.create({ data: { type: "WEDDING", traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", policyVersion: 1, memberships: { create: { userId: user.id, role: "OWNER" } } } });
  const a = await mk(), b = await mk();
  const inv = await db().invitation.create({ data: { celebrationId: a.id } });
  const ver = await db().invitationVersion.create({ data: { invitationId: inv.id, versionNo: 1, idocSchema: 1, idoc: {}, designKey: "akshar", rendererVersion: "t", mediaAssetIds: [] } });
  ids = { a: a.id, b: b.id, inv: inv.id, ver: ver.id };
});
after(async () => { await app?.end(); await teardown(); });

const code = async (sql: string, params: unknown[] = []) => { try { await app.query(sql, params); return "ok"; } catch (e) { return (e as { code?: string }).code ?? "error"; } };

test("the runtime role cannot TRUNCATE, rewrite the audit log, update versions or delete slugs", async () => {
  assert.equal(await code(`TRUNCATE "AuditLog"`), "42501");
  await app.query(`INSERT INTO "AuditLog"(id, "actorType", action, "targetType", "targetId") VALUES (gen_random_uuid(), 'SYSTEM', 't', 'T', 'x')`);
  assert.equal(await code(`UPDATE "AuditLog" SET action = 'y'`), "42501");
  assert.equal(await code(`DELETE FROM "AuditLog"`), "42501");
  assert.equal(await code(`UPDATE "InvitationVersion" SET "designKey" = 'x'`), "42501");
  assert.equal(await code(`DELETE FROM "Slug"`), "42501");
  assert.equal(await code(`SELECT * FROM "_prisma_migrations"`), "42501");
  assert.equal(await code(`CREATE TABLE evil(x int)`), "42501");
});

test("slugs: one active per invitation, retired means unlinked, hash is permanent, never reused", async () => {
  await app.query(`INSERT INTO "Slug"(id, slug, "slugHash", "invitationId", status) VALUES (gen_random_uuid(), 's1-aaaaaa', 'h1', $1, 'ACTIVE')`, [ids.inv]);
  assert.equal(await code(`INSERT INTO "Slug"(id, slug, "slugHash", "invitationId", status) VALUES (gen_random_uuid(), 's2-aaaaaa', 'h2', $1, 'ACTIVE')`, [ids.inv]), "23505");
  assert.equal(await code(`INSERT INTO "Slug"(id, slug, "slugHash", "invitationId", status) VALUES (gen_random_uuid(), 's3-aaaaaa', 'h1', NULL, 'RETIRED')`), "23514", "RETIRED must have no slug text");
  assert.equal(await code(`INSERT INTO "Slug"(id, slug, "slugHash", "invitationId", status) VALUES (gen_random_uuid(), 's4-aaaaaa', 'h1', $1, 'REDIRECT')`, [ids.inv]), "23505", "hash reuse");
  assert.equal(await code(`UPDATE "Slug" SET "slugHash" = 'other' WHERE "slugHash" = 'h1'`), "23514");
  assert.equal(await code(`UPDATE "Slug" SET status = 'RETIRED', slug = NULL, "invitationId" = NULL, "retiredAt" = now() WHERE "slugHash" = 'h1'`), "ok");
  assert.equal(await code(`UPDATE "Slug" SET status = 'ACTIVE', slug = 'back-aaaaaa', "invitationId" = $1 WHERE "slugHash" = 'h1'`, [ids.inv]), "23514", "RETIRED is final");
});

test("cross-celebration references are refused by triggers", async () => {
  const venueB = (await app.query(`INSERT INTO "Venue"(id, "celebrationId", kind, name, precision, "updatedAt") VALUES (gen_random_uuid(), $1, 'VENUE', '{}', 'EXACT', now()) RETURNING id`, [ids.b])).rows[0].id;
  assert.equal(await code(`INSERT INTO "Event"(id, "celebrationId", name, "sortKey", "venueId", "updatedAt") VALUES (gen_random_uuid(), $1, '{}', 1, $2, now())`, [ids.a, venueB]), "23514");
  const groupB = (await app.query(`INSERT INTO "FamilyGroup"(id, "celebrationId", label, "sortKey") VALUES (gen_random_uuid(), $1, '{}', 1) RETURNING id`, [ids.b])).rows[0].id;
  assert.equal(await code(`INSERT INTO "Person"(id, "celebrationId", name, "sortKey", "groupId", "updatedAt") VALUES (gen_random_uuid(), $1, '{}', 1, $2, now())`, [ids.a, groupB]), "23514");
  const mediaB = (await app.query(`INSERT INTO "MediaAsset"(id, "celebrationId", "updatedAt") VALUES (gen_random_uuid(), $1, now()) RETURNING id`, [ids.b])).rows[0].id;
  assert.equal(await code(`INSERT INTO "Person"(id, "celebrationId", name, "sortKey", "photoId", "updatedAt") VALUES (gen_random_uuid(), $1, '{}', 1, $2, now())`, [ids.a, mediaB]), "23514");
});

test("versions may only reference READY media of their own celebration", async () => {
  const mediaB = (await app.query(`INSERT INTO "MediaAsset"(id, "celebrationId", status, variants, "updatedAt") VALUES (gen_random_uuid(), $1, 'READY', '{}', now()) RETURNING id`, [ids.b])).rows[0].id;
  assert.equal(await code(`INSERT INTO "InvitationVersion"(id, "invitationId", "versionNo", "idocSchema", idoc, "designKey", "rendererVersion", "mediaAssetIds") VALUES (gen_random_uuid(), $1, 2, 1, '{}', 'a', 't', ARRAY[$2]::uuid[])`, [ids.inv, mediaB]), "23514");
  const pendingA = (await app.query(`INSERT INTO "MediaAsset"(id, "celebrationId", status, "updatedAt") VALUES (gen_random_uuid(), $1, 'UPLOADED', now()) RETURNING id`, [ids.a])).rows[0].id;
  assert.equal(await code(`INSERT INTO "InvitationVersion"(id, "invitationId", "versionNo", "idocSchema", idoc, "designKey", "rendererVersion", "mediaAssetIds") VALUES (gen_random_uuid(), $1, 3, 1, '{}', 'a', 't', ARRAY[$2]::uuid[])`, [ids.inv, pendingA]), "23514");
});

test("invitation state checks: published needs a live version; pending iff in review; live must belong", async () => {
  assert.equal(await code(`UPDATE "Invitation" SET status = 'PUBLISHED' WHERE id = $1`, [ids.inv]), "23514");
  assert.equal(await code(`UPDATE "Invitation" SET "reviewState" = 'PENDING' WHERE id = $1`, [ids.inv]), "23514");
  const otherInv = (await app.query(`INSERT INTO "Invitation"(id, "celebrationId", "updatedAt") VALUES (gen_random_uuid(), $1, now()) RETURNING id`, [ids.b])).rows[0].id;
  assert.equal(await code(`UPDATE "Invitation" SET "liveVersionId" = $2 WHERE id = $1`, [otherInv, ids.ver]), "23514");
  assert.equal(await code(`UPDATE "Invitation" SET "liveVersionId" = $2, status = 'PUBLISHED' WHERE id = $1`, [ids.inv, ids.ver]), "ok");
  assert.equal(await code(`UPDATE "Invitation" SET "pendingVersionId" = $2, "reviewState" = 'PENDING' WHERE id = $1`, [ids.inv, ids.ver]), "23514", "pending cannot equal live");
});

test("celebration CHECKs: at least one locale and the primary among them", async () => {
  assert.equal(await code(`UPDATE "Celebration" SET "contentLocales" = '{}' WHERE id = $1`, [ids.a]), "23514");
  assert.equal(await code(`UPDATE "Celebration" SET "primaryLocale" = 'gu' WHERE id = $1`, [ids.a]), "23514");
  assert.equal(await code(`UPDATE "Celebration" SET revision = -1 WHERE id = $1`, [ids.a]), "23514");
});
