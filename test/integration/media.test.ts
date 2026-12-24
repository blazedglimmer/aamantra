// Upload workflow (MEDIA-AND-EXPORT-ARCHITECTURE §3): server-authorised initiation, the issued key as
// the only writable target, no overwrites, ownership, completion verification, signature checks,
// dedupe, the photo cap under concurrency, the Blob token policy, and the orphan sweeps. Local store,
// real database, synthetic images only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

type Media = typeof import("../../src/modules/media/service.ts");
let media: Media;
let owner: { id: string }, stranger: { id: string };
const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };

before(async () => {
  await setupTestDb();
  media = await import("../../src/modules/media/service.ts");
  owner = await makeUser("media-owner@example.test");
  stranger = await makeUser("media-stranger@example.test");
});
after(teardown);

async function celebration() {
  const svc = await import("../../src/modules/celebrations/service.ts");
  const c = await svc.createCelebration(owner.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
  return c.id;
}
const jpeg = (seed = 0) => sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 120 + seed, g: 80, b: 60 } } }).jpeg().toBuffer();
const rawFile = (key: string) => path.join(process.env.LOCAL_DATA_DIR!, "blob", "private", ...key.split("/"));
const publicFile = (key: string) => path.join(process.env.LOCAL_DATA_DIR!, "blob", "public", ...key.split("/"));
const age = (file: string, minutes: number) => { const t = new Date(Date.now() - minutes * 60_000); fs.utimesSync(file, t, t); };

test("initiate: server-chosen random raw key; declared size and type validated; role required", async () => {
  const cid = await celebration();
  const t = await media.initiateUpload(owner.id, cid, { size: 1000, type: "image/jpeg" });
  assert.equal(t.mode, "local");
  assert.match(t.uploadKey, new RegExp(`^raw/${cid}/${t.assetId}-[0-9a-f]{32}$`));
  assert.equal(t.uploadUrl, `/api/media/upload/${t.assetId}`);
  assert.equal(t.maxBytes, 15 * 1024 * 1024);
  const t2 = await media.initiateUpload(owner.id, cid, { size: 1000, type: "image/jpeg" });
  assert.notEqual(t.uploadKey.split("-").at(-1), t2.uploadKey.split("-").at(-1), "random part differs");
  assert.equal(await code(media.initiateUpload(owner.id, cid, { size: 0, type: "image/jpeg" })), "INVALID");
  assert.equal(await code(media.initiateUpload(owner.id, cid, { size: 16 * 1024 * 1024, type: "image/jpeg" })), "UPLOAD_REJECTED");
  for (const type of ["image/svg+xml", "image/gif", "application/pdf", "image/heic", "text/html"]) assert.equal(await code(media.initiateUpload(owner.id, cid, { size: 10, type })), "UPLOAD_REJECTED", type);
  assert.equal(await code(media.initiateUpload(stranger.id, cid, { size: 10, type: "image/jpeg" })), "NOT_FOUND");
});

test("receive: only the issuing user, only once, never overwriting; completion verifies the object exists", async () => {
  const cid = await celebration();
  const body = await jpeg(1);
  const t = await media.initiateUpload(owner.id, cid, { size: body.length, type: "image/jpeg" });
  assert.equal(await code(media.completeUpload(owner.id, t.assetId)), "PRECONDITION", "nothing uploaded yet");
  assert.equal(await code(media.receiveLocalUpload(stranger.id, t.assetId, body)), "NOT_FOUND");
  await media.receiveLocalUpload(owner.id, t.assetId, body);
  assert.equal(await code(media.receiveLocalUpload(owner.id, t.assetId, Buffer.from("replacement"))), "CONFLICT", "second write refused");
  assert.equal(fs.readFileSync(rawFile(t.uploadKey)).equals(body), true, "original bytes intact");
  const done = await media.completeUpload(owner.id, t.assetId);
  assert.equal(done.status, "READY");
  assert.equal(fs.existsSync(rawFile(t.uploadKey)), false, "raw object deleted after processing");
  assert.equal((await media.completeUpload(owner.id, t.assetId)).status, "READY", "idempotent");
  assert.equal(await code(media.receiveLocalUpload(owner.id, "00000000-0000-0000-0000-000000000000", body)), "NOT_FOUND");
  assert.equal(await code(media.receiveLocalUpload(owner.id, "../../etc/passwd", body)), "NOT_FOUND");
});

test("an existing object at the issued key is never overwritten (store-level guarantee)", async () => {
  const cid = await celebration();
  const t = await media.initiateUpload(owner.id, cid, { size: 10, type: "image/png" });
  fs.mkdirSync(path.dirname(rawFile(t.uploadKey)), { recursive: true });
  fs.writeFileSync(rawFile(t.uploadKey), "pre-existing");
  assert.equal(await code(media.receiveLocalUpload(owner.id, t.assetId, await jpeg(2))), "CONFLICT");
  assert.equal(fs.readFileSync(rawFile(t.uploadKey), "utf8"), "pre-existing");
});

test("signature: bytes decide, not names or declared types; mismatched and polyglot content is rejected", async () => {
  assert.equal(media.sniff(await jpeg()), "jpeg");
  assert.equal(media.sniff(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).png().toBuffer()), "png");
  assert.equal(media.sniff(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).webp().toBuffer()), "webp");
  assert.equal(media.sniff(Buffer.from("GIF89a....")), null);
  assert.equal(media.sniff(Buffer.from("%PDF-1.7")), null);
  assert.equal(media.sniff(Buffer.from("<svg")), null);
  const gif = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).gif().toBuffer();
  assert.deepEqual(await media.processImage(gif), { error: "UNSUPPORTED_TYPE" });
  // A JPEG header followed by HTML: decoding fails, so it is rejected.
  assert.ok("error" in (await media.processImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("<script>alert(1)</script>")]))));
  // Declared as PNG, actually a GIF: rejected after upload.
  const cid = await celebration();
  const t = await media.initiateUpload(owner.id, cid, { size: gif.length, type: "image/png" });
  await media.receiveLocalUpload(owner.id, t.assetId, gif);
  const r = await media.completeUpload(owner.id, t.assetId);
  assert.equal(r.status, "REJECTED"); assert.equal(r.failureCode, "UNSUPPORTED_TYPE");
  assert.equal(fs.existsSync(rawFile(t.uploadKey)), false, "rejected raw deleted at once");
});

test("animated WebP (two frames) is rejected as ANIMATED", async () => {
  const f1 = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c00" } }).png().toBuffer();
  const strip = await sharp(f1).extend({ bottom: 8, background: "#00c" }).raw().toBuffer({ resolveWithObject: true });
  const anim = await sharp(strip.data, { raw: { width: 8, height: 16, channels: strip.info.channels, pageHeight: 8 } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
  assert.equal((await sharp(anim).metadata()).pages, 2, "fixture has two frames");
  assert.deepEqual(await media.processImage(anim), { error: "ANIMATED" });
});

test("dedupe: the same photo twice in one celebration is rejected as DUPLICATE", async () => {
  const cid = await celebration();
  const body = await jpeg(7);
  assert.equal((await media.uploadPhoto(owner.id, cid, body)).status, "READY");
  const second = await media.uploadPhoto(owner.id, cid, body);
  assert.equal(second.status, "REJECTED"); assert.equal(second.failureCode, "DUPLICATE");
});

test("finalising the same upload twice at once gives one finished photo, whichever run is slower", async () => {
  const cid = await celebration();
  for (let i = 0; i < 4; i++) {
    const t = await media.initiateUpload(owner.id, cid, { size: 5000, type: "image/jpeg" });
    fs.mkdirSync(path.dirname(rawFile(t.uploadKey)), { recursive: true });
    fs.writeFileSync(rawFile(t.uploadKey), await jpeg(20 + i * 35));
    const { db } = await import("../../src/lib/db.ts");
    await db().mediaAsset.update({ where: { id: t.assetId }, data: { status: "UPLOADED" } });
    const runs = await Promise.all([media.finalizeUpload(t.assetId), media.finalizeUpload(t.assetId), new Promise((r) => setTimeout(r, 15 * i)).then(() => media.finalizeUpload(t.assetId))]);
    assert.ok(runs.some((r) => (r as { status: string }).status === "READY"), JSON.stringify(runs.map((r) => { const x = r as { status: string; failureCode: string | null }; return [i, x.status, x.failureCode]; })));
    const a = await db().mediaAsset.findUniqueOrThrow({ where: { id: t.assetId } });
    assert.equal(a.status, "READY"); assert.equal(a.uploadKey, null); assert.equal(a.failureCode, null);
    assert.ok(!fs.existsSync(rawFile(t.uploadKey)), "raw file removed");
    for (const k of Object.values(a.variants as Record<string, string>)) assert.ok(fs.existsSync(rawFile(k)), k);
  }
});

test("photo cap holds under concurrent initiation (advisory lock)", async () => {
  const { LIMITS } = await import("../../src/lib/limits.ts");
  const cid = await celebration();
  const res = await Promise.allSettled(Array.from({ length: LIMITS.photosPerCelebration + 8 }, () => media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" })));
  assert.equal(res.filter((r) => r.status === "fulfilled").length, LIMITS.photosPerCelebration);
});

test("Blob token policy: only the issued key, for an UPLOADING asset the user can edit; strict token options", async () => {
  const cid = await celebration();
  const t = await media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" });
  const p = await media.authorizeBlobUpload(owner.id, t.uploadKey, t.assetId);
  assert.deepEqual(p.allowedContentTypes, ["image/jpeg", "image/png", "image/webp"]);
  assert.equal(p.maximumSizeInBytes, 15 * 1024 * 1024);
  assert.equal(p.addRandomSuffix, false);
  assert.equal(p.allowOverwrite, false);
  assert.ok(p.validUntil > Date.now() && p.validUntil <= Date.now() + 10 * 60_000 + 1000);
  assert.equal(JSON.parse(p.tokenPayload).assetId, t.assetId);
  assert.equal(await code(media.authorizeBlobUpload(owner.id, `raw/${cid}/other-key`, t.assetId)), "FORBIDDEN", "different pathname");
  assert.equal(await code(media.authorizeBlobUpload(owner.id, "media/evil.webp", t.assetId)), "FORBIDDEN");
  assert.equal(await code(media.authorizeBlobUpload(stranger.id, t.uploadKey, t.assetId)), "NOT_FOUND", "other user");
  assert.equal(await code(media.authorizeBlobUpload(owner.id, t.uploadKey, null)), "NOT_FOUND", "no asset id");
  await media.receiveLocalUpload(owner.id, t.assetId, await jpeg(3));
  assert.equal(await code(media.authorizeBlobUpload(owner.id, t.uploadKey, t.assetId)), "FORBIDDEN", "no token once received");
});

test("Blob completion callback is idempotent and ignores mismatched keys", async () => {
  const cid = await celebration();
  const body = await jpeg(4);
  const t = await media.initiateUpload(owner.id, cid, { size: body.length, type: "image/jpeg" });
  fs.mkdirSync(path.dirname(rawFile(t.uploadKey)), { recursive: true });
  fs.writeFileSync(rawFile(t.uploadKey), body); // as if the provider stored it
  await media.blobUploadCompleted("raw/x/y", JSON.stringify({ assetId: t.assetId }));
  const { db } = await import("../../src/lib/db.ts");
  assert.equal((await db().mediaAsset.findUnique({ where: { id: t.assetId } }))!.status, "UPLOADING", "wrong key ignored");
  await media.blobUploadCompleted(t.uploadKey, "not json");
  await media.blobUploadCompleted(t.uploadKey, JSON.stringify({ assetId: t.assetId }));
  await media.blobUploadCompleted(t.uploadKey, JSON.stringify({ assetId: t.assetId }));
  assert.equal((await db().mediaAsset.findUnique({ where: { id: t.assetId } }))!.status, "READY");
});

test("uploads are refused when the beta flag is off, at every entry point", async () => {
  const cid = await celebration();
  const t = await media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" });
  const { resetEnvForTests } = await import("../../src/lib/env.ts");
  process.env.PHOTO_UPLOADS_ENABLED = "false"; resetEnvForTests();
  try {
    assert.equal(await code(media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" })), "DISABLED");
    assert.equal(await code(media.receiveLocalUpload(owner.id, t.assetId, await jpeg())), "DISABLED");
    assert.equal(await code(media.authorizeBlobUpload(owner.id, t.uploadKey, t.assetId)), "DISABLED");
  } finally { process.env.PHOTO_UPLOADS_ENABLED = "true"; resetEnvForTests(); }
});

test("sweeper: stale UPLOADING rows fail and lose their raw object; orphan raw objects older than 1 h are deleted; fresh ones kept", async () => {
  const { db } = await import("../../src/lib/db.ts");
  const jobs = await import("../../src/modules/maintenance/jobs.ts");
  const cid = await celebration();
  // Stale in-flight upload.
  const stale = await media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" });
  await media.receiveLocalUpload(owner.id, stale.assetId, await jpeg(5));
  await db().mediaAsset.update({ where: { id: stale.assetId }, data: { status: "UPLOADING", updatedAt: new Date(Date.now() - 2 * 3600_000) } });
  // Orphans: an old raw object with no row, and a fresh one.
  const old = `raw/${cid}/00000000-0000-4000-8000-000000000001-${"a".repeat(32)}`;
  const fresh = `raw/${cid}/00000000-0000-4000-8000-000000000002-${"b".repeat(32)}`;
  for (const k of [old, fresh]) { fs.mkdirSync(path.dirname(rawFile(k)), { recursive: true }); fs.writeFileSync(rawFile(k), "x"); }
  age(rawFile(old), 120);
  // A live upload whose object is old but whose row is still UPLOADING and recent must survive.
  const live = await media.initiateUpload(owner.id, cid, { size: 10, type: "image/jpeg" });
  await media.receiveLocalUpload(owner.id, live.assetId, await jpeg(6));
  await db().mediaAsset.update({ where: { id: live.assetId }, data: { status: "UPLOADED" } });
  age(rawFile(live.uploadKey), 120);
  const r = await jobs.sweeper();
  assert.equal(r.status, "SUCCEEDED");
  assert.equal(fs.existsSync(rawFile(old)), false, "old orphan removed");
  assert.equal(fs.existsSync(rawFile(fresh)), true, "fresh orphan kept (may be in flight)");
  const s = await db().mediaAsset.findUnique({ where: { id: stale.assetId } });
  assert.equal(s!.status, "FAILED"); assert.equal(s!.failureCode, "STALE_UPLOAD");
  assert.equal(fs.existsSync(rawFile(stale.uploadKey)), false);
  assert.equal(fs.existsSync(rawFile(live.uploadKey)), true, "raw object of an UPLOADED row is not an orphan");
});

test("prune: public copies no row refers to are deleted after an hour; referenced ones kept", async () => {
  const jobs = await import("../../src/modules/maintenance/jobs.ts");
  const orphan = `p/${"c".repeat(32)}/960.webp`;
  fs.mkdirSync(path.dirname(publicFile(orphan)), { recursive: true });
  fs.writeFileSync(publicFile(orphan), "x");
  age(publicFile(orphan), 120);
  const freshOrphan = `p/${"d".repeat(32)}/960.webp`;
  fs.mkdirSync(path.dirname(publicFile(freshOrphan)), { recursive: true });
  fs.writeFileSync(publicFile(freshOrphan), "x");
  const r = await jobs.prune();
  assert.equal(r.status, "SUCCEEDED");
  assert.ok((r.result?.orphanPublic ?? 0) >= 1);
  assert.equal(fs.existsSync(publicFile(orphan)), false);
  assert.equal(fs.existsSync(publicFile(freshOrphan)), true);
});

test("storage keys and prefixes are validated (no traversal)", async () => {
  const { _testing } = await import("../../src/modules/media/storage.ts");
  for (const k of ["../x", "a/../../b", "/abs", "a//b", "A/upper", "", "a\\b"]) assert.throws(() => _testing.checkKey(k), k);
  for (const p of ["raw", "../", "raw/../", "/raw/"]) assert.throws(() => _testing.checkPrefix(p), p);
  assert.equal(_testing.checkPrefix("raw/"), "raw/");
});
