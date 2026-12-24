// Builder, authorisation, publishing, guest resolution, media and exports, through the services
// against the real database (synthetic data only).
import { test, before, after } from "node:test";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

type Svc = typeof import("../../src/modules/celebrations/service.ts");
type Pub = typeof import("../../src/modules/publishing/service.ts");
type Media = typeof import("../../src/modules/media/service.ts");
let svc: Svc, pub: Pub, media: Media;
let owner: { id: string }, stranger: { id: string }, adminU: { id: string };

before(async () => {
  await setupTestDb();
  svc = await import("../../src/modules/celebrations/service.ts");
  pub = await import("../../src/modules/publishing/service.ts");
  media = await import("../../src/modules/media/service.ts");
  owner = await makeUser("creator@example.test");
  stranger = await makeUser("second@example.test");
  adminU = await makeUser("admin@example.test");
});
after(async () => {
  await (await import("../../src/modules/rendering/renderer.ts")).closeRenderer(); // the OG retry test starts Chromium
  await teardown();
});

const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };
const outbox = () => { const d = path.join(process.env.LOCAL_DATA_DIR!, "outbox"); return fs.existsSync(d) ? fs.readdirSync(d).map((f) => JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))) : []; };

async function fullCelebration(userId: string) {
  const c = await svc.createCelebration(userId, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", numerals: "native" });
  let rev = c.revision;
  rev = await svc.savePrincipals(userId, c.id, rev, { principals: [
    { name: { mr: "अनुश्री", en: "Anushree" }, roleLabel: { mr: "वधू", en: "Bride" }, parentName: { mr: "श्री. सुधीर कुलकर्णी", en: "Sudhir Kulkarni" }, parentKin: { mr: "यांची कन्या", en: "daughter of" } },
    { name: { mr: "सिद्धार्थ", en: "Siddharth" } },
  ] });
  rev = await svc.saveEvents(userId, c.id, rev, {
    venues: [{ id: "new-venue1", kind: "HOME", name: { mr: "निवास", en: "Residence" }, address: { mr: "१२, गुलमोहर", en: "12, Gulmohar Society" }, city: { mr: "पुणे", en: "Pune" }, precision: "AREA" }],
    events: [{ name: { mr: "शुभविवाह", en: "Wedding" }, packKey: "mr.lagna", date: "2027-02-13", startTime: "11:35", venueId: "new-venue1" }],
  });
  rev = await svc.saveDesign(userId, c.id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  return { id: c.id, rev };
}

test("authorisation: another user gets NOT_FOUND for every read and write (no ID confirmation)", async () => {
  const { id, rev } = await fullCelebration(owner.id);
  assert.equal(await code(svc.getForEdit(stranger.id, id)), "NOT_FOUND");
  assert.equal(await code(svc.saveWords(stranger.id, id, rev, { intro: { en: "x" } })), "NOT_FOUND");
  assert.equal(await code(svc.softDeleteCelebration(stranger.id, id)), "NOT_FOUND");
  assert.equal(await code(pub.submitForReview(stranger.id, id, { accepted: true })), "NOT_FOUND");
  assert.equal(await code(svc.getForEdit(stranger.id, "not-a-uuid")), "NOT_FOUND");
  assert.equal((await svc.listCelebrations(stranger.id)).length, 0);
});

test("section saves use optimistic concurrency: a stale revision is a CONFLICT", async () => {
  const { id, rev } = await fullCelebration(owner.id);
  const r2 = await svc.saveWords(owner.id, id, rev, { intro: { mr: "नमस्कार", en: "Hello" } });
  assert.equal(r2, rev + 1);
  assert.equal(await code(svc.saveWords(owner.id, id, rev, { intro: { en: "stale" } })), "CONFLICT");
  const c = await svc.loadCelebration(id);
  assert.deepEqual((c.content as { intro: object }).intro, { mr: "नमस्कार", en: "Hello" });
});

test("validation: text only in the celebration's languages; map links on the allow-list; Hindi not offered to customers", async () => {
  const { id, rev } = await fullCelebration(owner.id);
  assert.equal(await code(svc.saveWords(owner.id, id, rev, { intro: { gu: "નમસ્તે" } })), "INVALID");
  assert.match(await code(svc.saveEvents(owner.id, id, rev, { venues: [{ id: "new-venue2", kind: "VENUE", name: { en: "X" }, precision: "EXACT", mapsUrl: "https://evil.example/maps" }], events: [] })), /Google Maps|Invalid|INVALID|maps/i);
  assert.equal(await code(svc.createCelebration(owner.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["hi"], primaryLocale: "hi", numerals: "native" })), "INVALID");
  // Text is NFC-normalised and control characters are stripped.
  await svc.saveWords(owner.id, id, rev, { intro: { en: "a\u0000b  c" } });
  assert.equal(((await svc.loadCelebration(id)).content as { intro: { en: string } }).intro.en, "ab c");
});

test("events: venues are created, linked and cleaned up; references stay inside the celebration", async () => {
  const { id } = await fullCelebration(owner.id);
  const c = await svc.loadCelebration(id);
  assert.equal(c.venues.length, 1);
  assert.equal(c.events[0].venueId, c.venues[0].id);
  const other = await fullCelebration(owner.id);
  const foreignVenue = (await svc.loadCelebration(other.id)).venues[0].id;
  assert.equal(await code(svc.saveEvents(owner.id, id, c.revision, { venues: [{ id: foreignVenue, kind: "VENUE", name: { mr: "x", en: "x" }, precision: "EXACT" }], events: [] })), "INVALID");
});

test("duplicate, soft delete and restore", async () => {
  const { id } = await fullCelebration(owner.id);
  const copy = await svc.duplicateCelebration(owner.id, id);
  const src = svc.toSource(await svc.loadCelebration(copy.id));
  assert.equal(src.principals[0].name.en, "Anushree");
  assert.equal(src.principals[0].parentName?.en, "Sudhir Kulkarni");
  assert.equal(src.events.length, 1);
  await svc.softDeleteCelebration(owner.id, copy.id);
  assert.equal(await code(svc.getForEdit(owner.id, copy.id)), "NOT_FOUND");
  await svc.restoreCelebration(owner.id, copy.id);
  assert.equal(await code(svc.getForEdit(owner.id, copy.id)), "ok");
});

test("local draft import is idempotent and never crosses accounts (D44)", async () => {
  const draft = { clientDraftId: crypto.randomUUID(), basics: { type: "ENGAGEMENT" as const, typeLabel: null, traditionPack: "mr-engagement@1", contentLocales: ["en" as const], primaryLocale: "en" as const, numerals: "latin" as const }, principals: [{ id: "new-a1b2c3", name: { en: "Aarav" } }], designKey: "utsav", palette: "patola", voice: "contemporary" as const };
  const a = await svc.importLocalDraft(owner.id, draft);
  const b = await svc.importLocalDraft(owner.id, draft);
  assert.equal(a.imported, true);
  assert.equal(b.imported, false);
  assert.equal(a.id, b.id);
  assert.equal(await code(svc.importLocalDraft(stranger.id, draft)), "CONFLICT");
});

test("publishing: incomplete drafts are refused; approval makes it live; guests see only approved content", async () => {
  const empty = await svc.createCelebration(owner.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", numerals: "native" });
  assert.equal(await code(pub.submitForReview(owner.id, empty.id, { accepted: true })), "PRECONDITION");

  const { id, rev } = await fullCelebration(owner.id);
  assert.equal(await code(pub.submitForReview(owner.id, id, { accepted: false })), "INVALID");
  const before = outbox().length;
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  assert.equal(sub.state, "PENDING");
  assert.ok(outbox().length > before, "admin notified through the dev outbox");
  assert.ok(outbox().every((m: { to: string }) => m.to.endsWith("@example.test")), "only synthetic recipients");

  const { slug } = await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  assert.match(slug, /^anushree-siddharth-[a-z2-9]{6}$/);
  const live = await pub.resolveGuest(slug);
  assert.equal(live.kind, "live");

  // Draft edits after approval are not visible to guests until approved again.
  await svc.saveWords(owner.id, id, rev, { intro: { mr: "नवीन मजकूर", en: "Draft-only text" } });
  const again = await pub.resolveGuest(slug);
  assert.ok(again.kind === "live" && JSON.stringify(again.idoc).indexOf("Draft-only text") === -1);

  // Address precision is applied in the stored snapshot itself (AREA hides the street).
  assert.ok(again.kind === "live" && JSON.stringify(again.idoc).indexOf("Gulmohar") === -1);

  // Link change redirects the old slug; unpublish and takedown change what guests see.
  const newSlug = await pub.changeSlug(owner.id, id, "our wedding");
  assert.match(newSlug, /^our-wedding-/);
  assert.deepEqual(await pub.resolveGuest(slug), { kind: "redirect", to: newSlug });
  await pub.unpublish(owner.id, id);
  assert.equal((await pub.resolveGuest(newSlug)).kind, "unpublished");
  await pub.republish(owner.id, id);
  assert.equal((await pub.resolveGuest(newSlug)).kind, "live");
  await pub.takeDown(adminU.id, sub.invitationId, "synthetic takedown test");
  assert.equal((await pub.resolveGuest(newSlug)).kind, "removed");
  assert.equal(await code(pub.submitForReview(owner.id, id, { accepted: true })), "FORBIDDEN");
  assert.equal((await pub.resolveGuest("never-existed-aaaaaa")).kind, "not-found");
  assert.equal((await pub.resolveGuest("../../etc/passwd")).kind, "not-found");
});

test("rejection records the reason and notifies the owner", async () => {
  const { id } = await fullCelebration(owner.id);
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  await pub.reject(adminU.id, sub.invitationId, sub.versionId, "Please add the venue name in English.");
  const c = await svc.loadCelebration(id);
  assert.equal(c.invitation?.reviewState, "REJECTED");
  assert.equal(c.invitation?.pendingVersionId, null);
  assert.ok(outbox().some((m: { tag: string; to: string }) => m.tag === "publish.rejected" && m.to === "creator@example.test"));
});

test("family review links verify, expire with revocation, and reveal nothing after revoke", async () => {
  const { id } = await fullCelebration(owner.id);
  const link = await pub.createReviewLink(owner.id, id);
  const token = link.split("/review/")[1];
  assert.equal(await pub.resolveReviewToken(token), id);
  assert.equal(await pub.resolveReviewToken(token.slice(0, -2) + "xx"), null);
  await pub.revokeReviewLinks(owner.id, id);
  assert.equal(await pub.resolveReviewToken(token), null);
});

test("guest statistics are aggregate counters only", async () => {
  const { id } = await fullCelebration(owner.id);
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  // The first guests of the day arriving together are all counted.
  await Promise.all(Array.from({ length: 12 }, () => pub.recordStat(sub.invitationId, "downloads")));
  await pub.recordStat(sub.invitationId, "views", true);
  await pub.recordStat(sub.invitationId, "views", false);
  await pub.recordStat(sub.invitationId, "shares");
  const { db } = await import("../../src/lib/db.ts");
  const rows = await db().dailyInvitationStats.findMany({ where: { invitationId: sub.invitationId } });
  assert.equal(rows.length, 1);
  assert.deepEqual({ v: rows[0].views, s: rows[0].sessions, sh: rows[0].shares, d: rows[0].downloads }, { v: 2, s: 1, sh: 1, d: 12 });
});

test("share URL: outside local development nothing embeds a URL until SHARE_BASE_URL is set (PO decision #1)", async () => {
  const { resetEnvForTests } = await import("../../src/lib/env.ts");
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { APP_ENV: "staging", EMAIL_TRANSPORT: "resend", EMAIL_REPLY_TO: "help@aamantra-test.net", RESEND_API_KEY: "test-not-used", STORAGE_DRIVER: "vercel-blob", BETA_ALLOWLIST_ENABLED: "true", PUBLICATION_REQUIRES_APPROVAL: "true", SHARE_BASE_URL: "", APP_URL: "https://staging.aamantra-test.net", EMAIL_FROM: "Aamantra <invites@aamantra-test.net>", BLOB_PRIVATE_READ_WRITE_TOKEN: "private-token", BLOB_PUBLIC_READ_WRITE_TOKEN: "public-token", PUBLIC_MEDIA_ORIGIN: "https://media.aamantra-test.net", RENDERER: "sparticuz", ADMIN_EMAILS: "admin@aamantra-test.net", BETA_ALLOWLIST_KEY: randomBytes(32).toString("base64url"), ...Object.fromEntries(["BETTER_AUTH_SECRET", "SLUG_PEPPER", "REVIEW_LINK_KEY", "RENDER_TOKEN_KEY", "ADMIN_STEPUP_KEY", "CRON_SECRET"].map((k) => [k, randomBytes(32).toString("base64url")])) });
    resetEnvForTests();
    assert.equal(pub.shareBase(), null);
    assert.equal(pub.shareUrlFor("x-aaaaaa"), null);
    process.env.PUBLICATION_REQUIRES_APPROVAL = "false"; resetEnvForTests();
    assert.throws(() => pub.shareBase(), /approval/);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
    resetEnvForTests();
  }
});

// ---- Media -----------------------------------------------------------------------------------------
async function jpegWithGps() {
  // A synthetic gradient JPEG carrying EXIF including GPS and an orientation tag.
  const withGps = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: { r: 180, g: 90, b: 120 } } })
    .jpeg().withExif({ IFD0: { Make: "SyntheticCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "18/1 31/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "73/1 51/1 0/1" } }).toBuffer();
  return sharp(withGps).withMetadata({ orientation: 6 }).jpeg().toBuffer(); // keeps the EXIF, sets orientation 6
}

test("photos: metadata (incl. GPS) is stripped, orientation applied, variants made; junk is rejected", async () => {
  const { id } = await fullCelebration(owner.id);
  const raw = await jpegWithGps();
  const fm = await sharp(raw).metadata();
  assert.equal(fm.orientation, 6, "fixture carries orientation 6");
  assert.ok(fm.exif!.toString("latin1").includes("SyntheticCam"), "fixture carries camera EXIF");
  const a = await media.uploadPhoto(owner.id, id, raw);
  assert.equal(a.status, "READY");
  for (const w of [480, 960, 1600] as const) {
    const v = await media.readVariant(a.id, w);
    const m = await sharp(v!.body).metadata();
    assert.equal(m.format, "webp");
    assert.equal(m.exif, undefined, "no EXIF in output");
    assert.equal(m.xmp, undefined);
    assert.ok(m.height! > m.width!, "EXIF orientation 6 applied (portrait)");
  }
  const bad = await media.uploadPhoto(owner.id, id, Buffer.from("<svg onload=alert(1)>"));
  assert.equal(bad.status, "REJECTED");
  const svg = await media.uploadPhoto(owner.id, id, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'));
  assert.equal(svg.status, "REJECTED");
  assert.equal(svg.failureCode, "UNSUPPORTED_TYPE");
  assert.equal(await code(media.uploadPhoto(stranger.id, id, raw)), "NOT_FOUND");
  assert.equal(await code(media.readVariantForUser(stranger.id, a.id, 480)), "NOT_FOUND");
});

test("photos: uploads are refused when the beta flag is off (PO decision #19)", async () => {
  const { resetEnvForTests } = await import("../../src/lib/env.ts");
  process.env.PHOTO_UPLOADS_ENABLED = "false"; resetEnvForTests();
  try {
    const { id } = await fullCelebration(owner.id);
    assert.equal(await code(media.uploadPhoto(owner.id, id, await jpegWithGps())), "DISABLED");
  } finally { process.env.PHOTO_UPLOADS_ENABLED = "true"; resetEnvForTests(); }
});

test("photos: public copies exist only after approval, under unguessable keys, and are withdrawn on takedown", async () => {
  const { id, rev } = await fullCelebration(owner.id);
  const a = await media.uploadPhoto(owner.id, id, await jpegWithGps());
  await media.setCover(owner.id, a.id, id);
  const { db } = await import("../../src/lib/db.ts");
  assert.equal((await db().mediaAsset.findUnique({ where: { id: a.id } }))!.publicVariants, null);
  void rev;
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  assert.equal((await db().mediaAsset.findUnique({ where: { id: a.id } }))!.publicVariants, null, "not public while pending");
  const { slug } = await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  const pv = (await db().mediaAsset.findUnique({ where: { id: a.id } }))!.publicVariants as Record<string, string>;
  assert.match(pv["960"], /^p\/[0-9a-f]{32}\/960\.webp$/);
  assert.ok(!pv["960"].includes(a.id) && !pv["960"].includes(id), "public key does not reveal IDs");
  const st = await pub.resolveGuest(slug);
  assert.ok(st.kind === "live" && st.media[a.id]);
  await pub.takeDown(adminU.id, sub.invitationId, "synthetic takedown test");
  assert.equal((await db().mediaAsset.findUnique({ where: { id: a.id } }))!.publicVariants, null);
  assert.equal(fs.existsSync(path.join(process.env.LOCAL_DATA_DIR!, "blob", "public", ...pv["960"].split("/"))), false);
});

test("jobs: purge retires slugs (never deletes them) and removes the data of long-deleted celebrations", async () => {
  const { id } = await fullCelebration(owner.id);
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  const { slug } = await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  const { db } = await import("../../src/lib/db.ts");
  await svc.softDeleteCelebration(owner.id, id);
  await db().celebration.update({ where: { id }, data: { deletedAt: new Date(Date.now() - 31 * 864e5) } });
  const { purge } = await import("../../src/modules/maintenance/jobs.ts");
  const r = await purge();
  assert.equal(r.status, "SUCCEEDED");
  assert.ok((r.result?.celebrations ?? 0) >= 1);
  assert.equal(await db().celebration.findUnique({ where: { id } }), null);
  const s = await db().slug.findUnique({ where: { slugHash: pub.slugHash(slug) } });
  assert.equal(s?.status, "RETIRED");
  assert.equal(s?.slug, null);
  assert.equal((await pub.resolveGuest(slug)).kind, "gone", "a purged link answers gone, and its hash blocks reuse");
});

test("rollback: an earlier version is resubmitted as a new version, reviewed, and then served to guests", async () => {
  const { db } = await import("../../src/lib/db.ts");
  const { id, rev } = await fullCelebration(owner.id);
  const sub1 = await pub.submitForReview(owner.id, id, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, sub1.invitationId, sub1.versionId);
  await svc.saveWords(owner.id, id, rev, { intro: { mr: "दुसरी आवृत्ती", en: "Second version" } });
  const sub2 = await pub.submitForReview(owner.id, id, { accepted: true });
  const { slug } = await pub.approve({ type: "ADMIN", id: adminU.id }, sub2.invitationId, sub2.versionId);
  const v1 = await db().invitationVersion.findFirstOrThrow({ where: { invitationId: sub1.invitationId, versionNo: 1 } });
  let live = await pub.resolveGuest(slug);
  assert.equal(live.kind === "live" && live.idoc.intro.en, "Second version");

  // Not someone else's, and not a version of another invitation.
  assert.equal(await code(pub.resubmitVersion(stranger.id, id, v1.id, { accepted: true })), "NOT_FOUND");
  const { id: other } = await fullCelebration(owner.id);
  const subO = await pub.submitForReview(owner.id, other, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, subO.invitationId, subO.versionId);
  assert.equal(await code(pub.resubmitVersion(owner.id, other, v1.id, { accepted: true })), "NOT_FOUND");

  const v3 = await pub.resubmitVersion(owner.id, id, v1.id, { accepted: true });
  const inv = await db().invitation.findUniqueOrThrow({ where: { id: sub1.invitationId } });
  assert.equal(inv.pendingVersionId, v3, "goes back through review");
  live = await pub.resolveGuest(slug);
  assert.equal(live.kind === "live" && live.idoc.intro.en, "Second version", "guests keep the approved version until review");
  await pub.approve({ type: "ADMIN", id: adminU.id }, sub1.invitationId, v3);
  live = await pub.resolveGuest(slug);
  assert.ok(live.kind === "live");
  assert.deepEqual(live.idoc, v1.idoc, "the earlier snapshot, unchanged");
  assert.equal((await db().invitationVersion.findUniqueOrThrow({ where: { id: v3 } })).versionNo, 3);
});

test("OG retry: a failed share image is re-rendered by the job; after the attempt limit it is left FAILED", async () => {
  const { db } = await import("../../src/lib/db.ts");
  const { retryOgImages } = await import("../../src/modules/maintenance/jobs.ts");
  const { OG_MAX_ATTEMPTS } = await import("../../src/modules/exports/service.ts");
  const { id } = await fullCelebration(owner.id);
  const sub = await pub.submitForReview(owner.id, id, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  const inv = await db().invitation.findUniqueOrThrow({ where: { id: sub.invitationId } });
  const ago = new Date(Date.now() - 10 * 60_000);

  // A first render that failed, five minutes or more ago: the job renders it.
  await db().exportArtifact.deleteMany({ where: { versionId: inv.liveVersionId!, kind: "OG" } });
  await db().exportArtifact.create({ data: { versionId: inv.liveVersionId!, kind: "OG", locale: "mr", rendererVersion: (await import("../../src/modules/rendering/idoc.ts")).RENDERER_VERSION, status: "FAILED", attempts: 1, error: "RENDER_FAILED" } });
  await db().invitation.update({ where: { id: inv.id }, data: { ogStatus: "FAILED", updatedAt: ago } });
  assert.ok((await retryOgImages()) >= 1);
  const ok = await db().exportArtifact.findFirstOrThrow({ where: { versionId: inv.liveVersionId!, kind: "OG" } });
  assert.equal(ok.status, "READY");
  assert.equal(ok.attempts, 2);
  assert.equal((await db().invitation.findUniqueOrThrow({ where: { id: inv.id } })).ogStatus, "READY");

  // At the attempt limit nothing more is tried; the static fallback image applies.
  await db().exportArtifact.update({ where: { id: ok.id }, data: { status: "FAILED", attempts: OG_MAX_ATTEMPTS } });
  await db().invitation.update({ where: { id: inv.id }, data: { ogStatus: "FAILED", updatedAt: ago } });
  await retryOgImages();
  assert.equal((await db().exportArtifact.findUniqueOrThrow({ where: { id: ok.id } })).attempts, OG_MAX_ATTEMPTS);
  assert.equal((await db().invitation.findUniqueOrThrow({ where: { id: inv.id } })).ogStatus, "FAILED");
});
