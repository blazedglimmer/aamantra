// F-5: nothing opens before the first admin has finished two-step verification. Checked in the services, so
// it does not depend on a page or route remembering it. Synthetic data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { enrol, makeUser, setupTestDb, teardown } from "./setup.ts";

const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };
let db: typeof import("../../src/lib/db.ts").db, setup: typeof import("../../src/modules/auth/setup.ts");
let creator: { id: string }, admin: { id: string }, id = "", inv = "", version = "";
let use: [string, () => Promise<unknown>][] = [], decide: [string, (by: string) => Promise<unknown>][] = [];

before(async () => {
  await setupTestDb({ open: false });
  ({ db } = await import("../../src/lib/db.ts")); setup = await import("../../src/modules/auth/setup.ts");
  const svc = await import("../../src/modules/celebrations/service.ts"), pub = await import("../../src/modules/publishing/service.ts"), adm = await import("../../src/modules/admin/service.ts");
  const media = await import("../../src/modules/media/service.ts"), ex = await import("../../src/modules/exports/service.ts");
  creator = await makeUser("creator@example.test"); admin = await makeUser("admin@example.test", { enrolled: false });
  const basics = { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" } as const;
  const ghost = "0190a000-0000-7000-8000-000000000000";
  use = [
    ["create", () => svc.createCelebration(creator.id, { ...basics, contentLocales: ["en"] })], ["import", () => svc.importLocalDraft(creator.id, {} as never)], ["dashboard", () => svc.listCelebrations(creator.id)],
    ["edit", () => svc.getForEdit(creator.id, ghost)], ["submit", () => pub.submitForReview(creator.id, ghost, { accepted: true })], ["republish", () => pub.republish(creator.id, ghost)], ["review link", () => pub.createReviewLink(creator.id, ghost)],
    ["upload", () => media.initiateUpload(creator.id, ghost, { size: 10, type: "image/png" })], ["download", () => ex.draftExport(creator.id, ghost, "PDF_A5", "en")],
  ];
  decide = [
    ["approve", (by) => pub.approve({ type: "ADMIN", id: by }, inv || ghost, version || ghost)], ["reject", (by) => pub.reject(by, inv || ghost, ghost, "a reason")], ["take down", (by) => pub.takeDown(by, ghost, "a reason")], ["lift", (by) => pub.restoreFromTakedown(by, ghost)],
    ["hold a photo", (by) => adm.holdMedia(by, ghost, "r")], ["legal hold", (by) => adm.setLegalHold(by, ghost, true)], ["handle a report", (by) => adm.resolveReport(by, ghost, "DISMISSED")],
  ];
});
after(teardown);

const allClosed = async (why: string) => {
  assert.equal(await setup.adminReady(), false, why);
  for (const [n, f] of use) assert.equal(await code(f()), "PRECONDITION", `${why}: ${n}`);
  assert.equal(await setup.mayEnter("creator@example.test"), false, why);
  assert.equal(await setup.mayEnter("Admin@Example.test"), true, "the admin can always sign in, to enrol");
};

test("closed until the enrolment of a listed admin is complete", async () => {
  await allClosed("nobody enrolled");
  for (const [n, f] of decide) assert.equal(await code(f(admin.id)), "FORBIDDEN", n);
  // Started, but the first code was never confirmed. Better Auth sets the user's flag last.
  await db().twoFactor.create({ data: { id: "t", userId: admin.id, secret: "s", backupCodes: "b", verified: false } });
  await allClosed("started");
  await db().user.update({ where: { id: admin.id }, data: { twoFactorEnabled: true } });
  await allClosed("flag without a verified factor");
  await db().twoFactor.deleteMany({ where: { userId: admin.id } });
  await allClosed("flag without any factor");
  await db().user.update({ where: { id: admin.id }, data: { twoFactorEnabled: false } });
  // Somebody else's second factor opens nothing.
  await enrol(creator.id);
  await allClosed("a creator with two-step verification");
  for (const [n, f] of decide) assert.equal(await code(f(creator.id)), "FORBIDDEN", n);
});

test("open once the admin is enrolled; closed again if that enrolment goes away", async () => {
  await enrol(admin.id);
  assert.equal(await setup.adminReady(), true); assert.equal(await setup.mayEnter("creator@example.test"), true);
  const svc = await import("../../src/modules/celebrations/service.ts"), pub = await import("../../src/modules/publishing/service.ts");
  const c = await svc.createCelebration(creator.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
  id = c.id;
  let rev = await svc.savePrincipals(creator.id, id, c.revision, { principals: [{ name: { en: "Anushree" } }, { name: { en: "Siddharth" } }] });
  rev = await svc.saveEvents(creator.id, id, rev, { venues: [], events: [{ name: { en: "Wedding" }, date: "2027-02-13", startTime: "11:35" }] });
  await svc.saveDesign(creator.id, id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  const s = await pub.submitForReview(creator.id, id, { accepted: true }); inv = s.invitationId; version = s.versionId;
  for (const [n, f] of decide) { const got = await code(f(creator.id)); assert.equal(got, "FORBIDDEN", `${n} by someone who is not an admin`); }
  assert.equal(await code(pub.approve({ type: "SYSTEM" }, inv, version)), "FORBIDDEN", "no approval without a person");
  const { slug } = await pub.approve({ type: "ADMIN", id: admin.id }, inv, version);

  await db().twoFactor.deleteMany({ where: { userId: admin.id } }); await db().user.update({ where: { id: admin.id }, data: { twoFactorEnabled: false } });
  await allClosed("enrolment removed");
  for (const [n, f] of decide) assert.equal(await code(f(admin.id)), "FORBIDDEN", n);
  assert.equal((await pub.resolveGuest(slug)).kind, "live", "guests are not affected");
  const account = await import("../../src/modules/auth/account.ts");
  assert.equal(await code(account.requestDeletion(creator.id, "creator@example.test")), "ok", "people can still leave");
});
