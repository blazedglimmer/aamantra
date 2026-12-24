// F-2: the services themselves refuse someone who has not accepted the current notices, so a route that
// forgets to check cannot hand out a preview, a file or a photo. Synthetic data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };
let owner: { id: string }, id = "", photo = "";
let db: typeof import("../../src/lib/db.ts").db;
let calls: [string, () => Promise<unknown>][] = [];

before(async () => {
  await setupTestDb();
  ({ db } = await import("../../src/lib/db.ts"));
  const svc = await import("../../src/modules/celebrations/service.ts"), pub = await import("../../src/modules/publishing/service.ts");
  const media = await import("../../src/modules/media/service.ts"), ex = await import("../../src/modules/exports/service.ts"), ar = await import("../../src/modules/exports/archive.ts");
  owner = await makeUser("consent-owner@example.test");
  const adminU = await makeUser("admin@example.test");
  const basics = { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" } as const;
  const c = await svc.createCelebration(owner.id, { ...basics, contentLocales: ["en"] });
  id = c.id;
  let rev = await svc.savePrincipals(owner.id, id, c.revision, { principals: [{ name: { en: "Anushree" } }, { name: { en: "Siddharth" } }] });
  rev = await svc.saveEvents(owner.id, id, rev, { venues: [], events: [{ name: { en: "Wedding" }, date: "2027-02-13", startTime: "11:35" }] });
  await svc.saveDesign(owner.id, id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  photo = (await media.uploadPhoto(owner.id, id, await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 9, g: 90, b: 40 } } }).jpeg().toBuffer())).id;
  const s = await pub.submitForReview(owner.id, id, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, s.invitationId, s.versionId);
  calls = [
    ["draft export", () => ex.draftExport(owner.id, id, "PNG_PORTRAIT", "en")], ["published export", () => ex.publishedExport(owner.id, id, "PNG_PORTRAIT", "en")],
    ["QR", () => ex.qrDownload(owner.id, id, "svg")], ["archive plan", () => ar.archivePlan(owner.id, id)], ["archive", () => ar.openArchive(owner.id, id)], ["archive file", () => ar.prepareArchiveFile(owner.id, id, "PDF_A5", "en")],
    ["photo", () => media.readVariantForUser(owner.id, photo, 480)], ["photo list", () => media.listPhotos(owner.id, id)], ["upload", () => media.initiateUpload(owner.id, id, { size: 10, type: "image/png" })],
    ["edit", () => svc.getForEdit(owner.id, id)], ["dashboard", () => svc.listCelebrations(owner.id)], ["deleted list", () => svc.listDeleted(owner.id)], ["create", () => svc.createCelebration(owner.id, { ...basics, contentLocales: ["en"] })],
    ["submit", () => pub.submitForReview(owner.id, id, { accepted: true })], ["versions", () => pub.listVersions(owner.id, id)], ["review link", () => pub.createReviewLink(owner.id, id)], ["unpublish", () => pub.unpublish(owner.id, id)],
  ];
});
after(async () => { await (await import("../../src/modules/rendering/renderer.ts")).closeRenderer(); await teardown(); });

for (const [what, change] of [
  ["never given", () => db().consentRecord.deleteMany({ where: { userId: owner.id } })],
  ["given for older notices", () => db().consentRecord.updateMany({ where: { userId: owner.id }, data: { noticeVersion: "2026-old" } })],
  ["given for only some notices", () => db().consentRecord.deleteMany({ where: { userId: owner.id, purpose: "PRIVACY_NOTICE" } })],
  ["refused", () => db().consentRecord.updateMany({ where: { userId: owner.id, purpose: "TERMS" }, data: { granted: false } })],
] as const) test(`consent ${what}: every service refuses, and does so for any celebration ID`, async () => {
  const kept = await db().consentRecord.findMany({ where: { userId: owner.id } });
  try {
    await change();
    for (const [name, run] of calls) assert.equal(await code(run()), "PRECONDITION", name);
    const { requireRole } = await import("../../src/modules/auth/access.ts");
    for (const other of ["0190a000-0000-7000-8000-000000000000", "not-an-id"]) assert.equal(await code(requireRole(owner.id, other)), "PRECONDITION", other);
  } finally { await db().consentRecord.deleteMany({ where: { userId: owner.id } }); await db().consentRecord.createMany({ data: kept }); }
});

test("control: with the consents in place the same calls work", async () => {
  for (const [name, run] of calls.filter(([n]) => !["archive", "create", "submit", "unpublish"].includes(n))) assert.equal(await code(run()), "ok", name);
});

// F-6. A review link needs no account, so nothing else would stop it from showing what has been closed.
test("a family review link ends with a takedown, a deletion, or the owner's request to delete the account", async () => {
  const pub = await import("../../src/modules/publishing/service.ts"), svc = await import("../../src/modules/celebrations/service.ts"), account = await import("../../src/modules/auth/account.ts");
  const adminId = (await db().user.findUniqueOrThrow({ where: { email: "admin@example.test" } })).id;
  const token = (await pub.createReviewLink(owner.id, id)).split("/review/")[1], shown = async () => (await pub.resolveReviewToken(token)) === id;
  const inv = (await db().invitation.findUniqueOrThrow({ where: { celebrationId: id } })).id;
  assert.equal(await shown(), true);
  await pub.takeDown(adminId, inv, "reported by the family"); assert.equal(await shown(), false, "taken down");
  await pub.restoreFromTakedown(adminId, inv); assert.equal(await shown(), true);
  await svc.softDeleteCelebration(owner.id, id); assert.equal(await shown(), false, "deleted");
  await svc.restoreCelebration(owner.id, id); assert.equal(await shown(), true);
  await account.requestDeletion(owner.id, "consent-owner@example.test"); assert.equal(await shown(), false, "account deletion requested");
  await account.restoreAccount(owner.id); assert.equal(await shown(), true);
});
