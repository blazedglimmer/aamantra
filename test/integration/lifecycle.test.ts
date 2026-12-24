// Publishing lifecycle under adverse conditions: decisions bound to the reviewed version, state
// changes racing each other, and the public files (photo copies, link-preview image) that must follow
// the guest page offline on unpublish, takedown, celebration deletion and account deletion.
// Synthetic data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

type Svc = typeof import("../../src/modules/celebrations/service.ts");
type Pub = typeof import("../../src/modules/publishing/service.ts");
type Media = typeof import("../../src/modules/media/service.ts");
type Admin = typeof import("../../src/modules/admin/service.ts");
type Jobs = typeof import("../../src/modules/maintenance/jobs.ts");
type Account = typeof import("../../src/modules/auth/account.ts");
let svc: Svc, pub: Pub, media: Media, admin: Admin, jobs: Jobs, account: Account;
let db: typeof import("../../src/lib/db.ts").db;
let RENDERER_VERSION: string;
let owner: { id: string }, adminU: { id: string };

before(async () => {
  await setupTestDb();
  svc = await import("../../src/modules/celebrations/service.ts");
  pub = await import("../../src/modules/publishing/service.ts");
  media = await import("../../src/modules/media/service.ts");
  admin = await import("../../src/modules/admin/service.ts");
  jobs = await import("../../src/modules/maintenance/jobs.ts");
  account = await import("../../src/modules/auth/account.ts");
  db = (await import("../../src/lib/db.ts")).db;
  RENDERER_VERSION = (await import("../../src/modules/rendering/idoc.ts")).RENDERER_VERSION;
  owner = await makeUser("owner@example.test");
  adminU = await makeUser("admin@example.test");
});
after(teardown);

const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };
const days = (n: number) => new Date(Date.now() + n * 864e5);
const outbox = () => { const d = path.join(process.env.LOCAL_DATA_DIR!, "outbox"); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => JSON.parse(fs.readFileSync(path.join(d, f), "utf8")) as { to: string; tag: string; text: string }) : []; };
const publicFile = (key: string) => path.join(process.env.LOCAL_DATA_DIR!, "blob", "public", ...key.split("/"));
const asAdmin = () => ({ type: "ADMIN" as const, id: adminU.id });
let seed = 0;
const jpeg = () => sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 40 + (seed += 7) % 200, g: 90, b: seed % 255 } } }).jpeg().toBuffer();

async function celebration(userId = owner.id) {
  // The hourly publish limit is per user and shared; it is tested in rate-limit.test.ts.
  await db().rateLimitBucket.deleteMany({});
  const c = await svc.createCelebration(userId, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
  let rev = await svc.savePrincipals(userId, c.id, c.revision, { principals: [{ name: { en: "Anushree" } }, { name: { en: "Siddharth" } }] });
  rev = await svc.saveEvents(userId, c.id, rev, { venues: [{ id: "new-venue1", kind: "VENUE", name: { en: "Test Hall" }, city: { en: "Pune" }, precision: "EXACT" }], events: [{ name: { en: "Wedding" }, date: "2027-02-13", startTime: "11:35", venueId: "new-venue1" }] });
  rev = await svc.saveDesign(userId, c.id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  return { id: c.id, rev };
}
const submit = (id: string, userId = owner.id) => pub.submitForReview(userId, id, { accepted: true });

// A live invitation with one public photo and a link-preview image, without starting Chromium.
async function liveWithFiles(userId = owner.id) {
  const { id, rev } = await celebration(userId);
  const photo = await media.uploadPhoto(userId, id, await jpeg());
  assert.equal(photo.status, "READY");
  await media.setCover(userId, photo.id, id);
  const sub = await submit(id, userId);
  const { slug } = await pub.approve(asAdmin(), sub.invitationId, sub.versionId);
  const og = await fakeOg(sub.versionId);
  return { id, rev, sub, slug, photoId: photo.id, og, photoKey: await photoKey(photo.id) };
}
async function fakeOg(versionId: string) {
  const { store } = await import("../../src/modules/media/storage.ts");
  const key = `og/${versionId}-en.jpg`;
  await store("public").put(key, Buffer.from("synthetic"), "image/jpeg");
  await db().exportArtifact.create({ data: { versionId, kind: "OG", locale: "en", rendererVersion: RENDERER_VERSION, status: "READY", storageKey: key, attempts: 1 } });
  return publicFile(key);
}
async function photoKey(id: string) {
  const v = (await db().mediaAsset.findUniqueOrThrow({ where: { id } })).publicVariants as Record<string, string> | null;
  return v ? publicFile(v["960"]) : null;
}

test("approve and reject act only on the version the admin reviewed", async () => {
  const { id, rev } = await celebration();
  const first = await submit(id);
  await svc.saveWords(owner.id, id, rev, { intro: { en: "Changed after the admin opened the page" } });
  const second = await submit(id);
  assert.notEqual(first.versionId, second.versionId);
  assert.equal(await code(pub.approve(asAdmin(), first.invitationId, first.versionId)), "CONFLICT");
  assert.equal(await code(pub.reject(adminU.id, first.invitationId, first.versionId, "Please add the venue.")), "CONFLICT");
  const inv = await db().invitation.findUniqueOrThrow({ where: { id: first.invitationId } });
  assert.equal(inv.pendingVersionId, second.versionId, "the newer submission is still waiting");
  assert.equal(inv.status, "DRAFT");
  assert.equal(await code(pub.approve(asAdmin(), second.invitationId, second.versionId)), "ok");
});

test("two admins approving at once publish exactly once", async () => {
  const { id } = await celebration();
  const sub = await submit(id);
  const r = await Promise.all([1, 2, 3].map(() => code(pub.approve(asAdmin(), sub.invitationId, sub.versionId))));
  assert.equal(r.filter((x) => x === "ok").length, 1, r.join());
  assert.equal(await db().slug.count({ where: { invitationId: sub.invitationId } }), 1);
  assert.equal(await db().auditLog.count({ where: { action: "publish.approve", targetId: sub.invitationId } }), 1);
});

test("a takedown racing owner and admin actions always wins", async () => {
  for (let i = 0; i < 4; i++) {
    const { id } = await celebration();
    const sub = await submit(id);
    await pub.approve(asAdmin(), sub.invitationId, sub.versionId);
    await pub.unpublish(owner.id, id);
    const [td] = await Promise.all([code(pub.takeDown(adminU.id, sub.invitationId, "synthetic takedown test")), code(pub.republish(owner.id, id)), code(pub.unpublish(owner.id, id)), code(submit(id))]);
    assert.equal(td, "ok");
    const inv = await db().invitation.findUniqueOrThrow({ where: { id: sub.invitationId } });
    assert.equal(inv.status, "TAKEN_DOWN", `round ${i}`);
    assert.equal(inv.pendingVersionId, null);
  }
});

test("concurrent submissions get distinct version numbers and leave one pending", async () => {
  const { id } = await celebration();
  const r = await Promise.allSettled([submit(id), submit(id), submit(id)]);
  assert.deepEqual(r.map((x) => x.status), ["fulfilled", "fulfilled", "fulfilled"]);
  const inv = await db().invitation.findUniqueOrThrow({ where: { celebrationId: id }, include: { versions: { orderBy: { versionNo: "asc" } } } });
  assert.deepEqual(inv.versions.map((v) => v.versionNo), [1, 2, 3]);
  assert.equal(inv.pendingVersionId, inv.versions[2].id);
});

for (const [name, act] of [
  ["unpublish", (x: Awaited<ReturnType<typeof liveWithFiles>>) => pub.unpublish(owner.id, x.id)],
  ["takedown", (x: Awaited<ReturnType<typeof liveWithFiles>>) => pub.takeDown(adminU.id, x.sub.invitationId, "synthetic takedown test")],
  ["celebration deletion", (x: Awaited<ReturnType<typeof liveWithFiles>>) => svc.softDeleteCelebration(owner.id, x.id)],
] as const) test(`${name}: photo copies and the link-preview image leave the public store`, async () => {
  const x = await liveWithFiles();
  assert.ok(fs.existsSync(x.photoKey!) && fs.existsSync(x.og), "public before");
  await act(x);
  assert.notEqual((await pub.resolveGuest(x.slug)).kind, "live");
  assert.equal(fs.existsSync(x.photoKey!), false, "photo copy removed");
  assert.equal(fs.existsSync(x.og), false, "preview image removed");
  assert.equal(await photoKey(x.photoId), null);
  assert.equal(await db().exportArtifact.count({ where: { versionId: x.sub.versionId, kind: "OG" } }), 0);
});

test("account deletion: pages, public files and pending submissions go offline; approval is refused", async () => {
  const u = await makeUser("leaving@example.test");
  const x = await liveWithFiles(u.id);
  const waiting = await celebration(u.id);
  const sub = await submit(waiting.id, u.id);
  await account.requestDeletion(u.id, "leaving@example.test");
  assert.equal(fs.existsSync(x.photoKey!), false);
  assert.equal(fs.existsSync(x.og), false);
  assert.equal((await db().invitation.findUniqueOrThrow({ where: { id: sub.invitationId } })).pendingVersionId, null, "nothing left in the review queue");
  assert.notEqual(await code(pub.approve(asAdmin(), sub.invitationId, sub.versionId)), "ok");
});

test("deleting a celebration withdraws its pending submission; restoring brings the page and photos back", async () => {
  const x = await liveWithFiles();
  await submit(x.id);
  await svc.softDeleteCelebration(owner.id, x.id);
  assert.equal((await admin.reviewQueue()).some((q) => q.celebrationId === x.id), false);
  await svc.restoreCelebration(owner.id, x.id);
  const st = await pub.resolveGuest(x.slug);
  assert.ok(st.kind === "live" && st.media[x.photoId], "photo is public again");
  assert.equal((await db().invitation.findUniqueOrThrow({ where: { celebrationId: x.id } })).ogStatus, "PENDING", "preview image queued again");
});

test("a replaced preview image is kept 90 days for links already shared, then pruned", async () => {
  const x = await liveWithFiles();
  await svc.saveWords(owner.id, x.id, x.rev, { intro: { en: "Second version" } });
  const sub2 = await submit(x.id);
  await pub.approve(asAdmin(), sub2.invitationId, sub2.versionId);
  const art = await db().exportArtifact.findFirstOrThrow({ where: { versionId: x.sub.versionId, kind: "OG" } });
  const left = (art.expiresAt!.getTime() - Date.now()) / 864e5;
  assert.ok(left > 89 && left < 91, `${left} days`);
  assert.ok(fs.existsSync(x.og));
  await db().exportArtifact.update({ where: { id: art.id }, data: { expiresAt: days(-1) } });
  assert.equal((await jobs.prune()).status, "SUCCEEDED");
  assert.equal(fs.existsSync(x.og), false);
});

test("the sweeper repairs public files that a failed withdrawal left behind", async () => {
  const x = await liveWithFiles();
  // As if the process had died right after the state change.
  await db().invitation.update({ where: { id: x.sub.invitationId }, data: { status: "UNPUBLISHED" } });
  assert.ok(fs.existsSync(x.photoKey!));
  const r = await jobs.sweeper();
  assert.equal(r.status, "SUCCEEDED");
  assert.equal(fs.existsSync(x.photoKey!), false);
  assert.equal(fs.existsSync(x.og), false);
});

test("takedown always preserves the content for 180 days; lifting it lets the owner publish again", async () => {
  const x = await liveWithFiles();
  await pub.takeDown(adminU.id, x.sub.invitationId, "synthetic takedown test");
  const held = (await db().celebration.findUniqueOrThrow({ where: { id: x.id } })).legalHoldUntil!;
  assert.ok(Math.abs(held.getTime() - days(180).getTime()) < 60_000);
  assert.equal(await code(admin.setLegalHold(adminU.id, x.id, false)), "PRECONDITION", "the hold stays while the takedown stands");
  assert.equal(await code(pub.changeSlug(owner.id, x.id, "another link")), "FORBIDDEN");
  await pub.restoreFromTakedown(adminU.id, x.sub.invitationId);
  assert.equal((await db().celebration.findUniqueOrThrow({ where: { id: x.id } })).legalHoldUntil, null);
  assert.equal(await code(pub.republish(owner.id, x.id)), "ok");
  assert.equal((await pub.resolveGuest(x.slug)).kind, "live");
});

test("a legal hold that existed before a takedown survives lifting it", async () => {
  const x = await liveWithFiles();
  const ordered = days(90);
  await db().celebration.update({ where: { id: x.id }, data: { legalHoldUntil: ordered } });
  await pub.takeDown(adminU.id, x.sub.invitationId, "synthetic takedown test");
  await pub.restoreFromTakedown(adminU.id, x.sub.invitationId);
  assert.equal((await db().celebration.findUniqueOrThrow({ where: { id: x.id } })).legalHoldUntil?.getTime(), ordered.getTime());
});

test("purge: a standing takedown is kept during its hold and purged after it; the link then answers gone", async () => {
  const x = await liveWithFiles();
  await pub.takeDown(adminU.id, x.sub.invitationId, "synthetic takedown test");
  await svc.softDeleteCelebration(owner.id, x.id);
  await db().celebration.update({ where: { id: x.id }, data: { deletedAt: days(-40) } });
  await jobs.purge();
  assert.ok(await db().celebration.findUnique({ where: { id: x.id } }), "owner deletion waits for the hold");
  await db().celebration.update({ where: { id: x.id }, data: { deletedAt: null, legalHoldUntil: days(-1) } });
  await jobs.purge();
  assert.equal(await db().celebration.findUnique({ where: { id: x.id } }), null);
  assert.equal((await pub.resolveGuest(x.slug)).kind, "gone");
});

test("purge never deletes a held photo, nor the celebration or account it belongs to", async () => {
  const u = await makeUser("held@example.test");
  const x = await liveWithFiles(u.id);
  await admin.holdMedia(adminU.id, x.photoId, "synthetic hold");
  assert.equal(fs.existsSync(x.photoKey!), false, "no public copy while held");
  await svc.softDeleteCelebration(u.id, x.id);
  await db().celebration.update({ where: { id: x.id }, data: { deletedAt: days(-40) } });
  await account.requestDeletion(u.id, "held@example.test");
  await db().user.update({ where: { id: u.id }, data: { deletionRequestedAt: days(-40) } });
  assert.equal((await jobs.purge()).status, "SUCCEEDED");
  const a = await db().mediaAsset.findUnique({ where: { id: x.photoId } });
  assert.equal(a?.status, "HELD");
  const master = (a!.variants as Record<string, string>).master;
  assert.ok(fs.existsSync(path.join(process.env.LOCAL_DATA_DIR!, "blob", "private", ...master.split("/"))), "private evidence kept");
  assert.ok(await db().user.findUnique({ where: { id: u.id } }), "account waits too");
});

test("purging an account keeps its consent records under the pseudonymous id", async () => {
  const u = await makeUser("consent-kept@example.test", { consented: false });
  await account.recordConsents(u.id, { terms: true, privacy: true, age: true });
  await account.requestDeletion(u.id, "consent-kept@example.test");
  await db().user.update({ where: { id: u.id }, data: { deletionRequestedAt: days(-40) } });
  await jobs.purge();
  assert.equal(await db().user.findUnique({ where: { id: u.id } }), null);
  assert.equal(await db().consentRecord.count({ where: { userId: u.id } }), 3);
});

test("bringing back an earlier version needs the statement, respects holds, and notifies like a submission", async () => {
  const x = await liveWithFiles();
  await svc.saveWords(owner.id, x.id, x.rev, { intro: { en: "Second version" } });
  const sub2 = await submit(x.id);
  await pub.approve(asAdmin(), sub2.invitationId, sub2.versionId);
  assert.equal(await code(pub.resubmitVersion(owner.id, x.id, x.sub.versionId, { accepted: false })), "INVALID");
  await db().celebration.update({ where: { id: x.id }, data: { legalHoldUntil: days(10) } });
  assert.equal(await code(pub.resubmitVersion(owner.id, x.id, x.sub.versionId, { accepted: true })), "FORBIDDEN");
  await db().celebration.update({ where: { id: x.id }, data: { legalHoldUntil: null } });
  const n = outbox().filter((m) => m.tag === "admin.review").length;
  const consents = await db().consentRecord.count({ where: { celebrationId: x.id, purpose: "PUBLISH_ATTESTATION" } });
  await pub.resubmitVersion(owner.id, x.id, x.sub.versionId, { accepted: true });
  assert.ok(outbox().filter((m) => m.tag === "admin.review").length > n, "admins are told");
  assert.equal(await db().consentRecord.count({ where: { celebrationId: x.id, purpose: "PUBLISH_ATTESTATION" } }), consents + 1);
});

test("a rejection reason that contains a web address still reaches the creator", async () => {
  const { id } = await celebration();
  const sub = await submit(id);
  await pub.reject(adminU.id, sub.invitationId, sub.versionId, "The map link https://maps.example/xyz opens the wrong hall.");
  const mail = outbox().filter((m) => m.tag === "publish.rejected").at(-1);
  assert.ok(mail && /maps\.example\/xyz/.test(mail.text), "reason delivered");
  assert.doesNotMatch(mail!.text, /https:\/\/maps\.example/, "not as a clickable link");
});

test("custom labels can be cleared, and removing a language does not lock the other sections", async () => {
  await db().rateLimitBucket.deleteMany({});
  const c = await svc.createCelebration(owner.id, { type: "CUSTOM", typeLabel: { en: "Housewarming", mr: "गृहप्रवेश" }, traditionPack: "custom@1", contentLocales: ["en", "mr"], primaryLocale: "en", numerals: "latin" });
  let rev = await svc.savePrincipals(owner.id, c.id, c.revision, { principals: [{ name: { en: "Aarav", mr: "आरव" }, honorific: { en: "Shri" } }] });
  rev = await svc.saveBasics(owner.id, c.id, rev, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
  const loaded = await svc.loadCelebration(c.id);
  assert.equal(loaded.typeLabel, null, "the custom label is gone");
  // What the editor sends back is what it was given: only the languages still in use.
  const src = (await svc.getForEdit(owner.id, c.id)).source;
  assert.deepEqual(src.principals[0].name, { en: "Aarav" });
  await svc.savePrincipals(owner.id, c.id, rev, { principals: src.principals.map((p) => ({ ...p, name: p.name, honorific: null })) as never });
  assert.equal((await svc.loadCelebration(c.id)).people[0].honorific, null, "optional text can be cleared");
});
