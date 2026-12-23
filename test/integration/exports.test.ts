// Downloads: one render per file however many ask, a cap on repeated failures, held photos kept out of
// new files, and the two-phase keepsake archive. Uses a real Chromium. Synthetic data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

let svc: typeof import("../../src/modules/celebrations/service.ts");
let pub: typeof import("../../src/modules/publishing/service.ts");
let media: typeof import("../../src/modules/media/service.ts");
let admin: typeof import("../../src/modules/admin/service.ts");
let ex: typeof import("../../src/modules/exports/service.ts");
let ar: typeof import("../../src/modules/exports/archive.ts");
let renderer: typeof import("../../src/modules/rendering/renderer.ts");
let metrics: typeof import("../../src/lib/metrics.ts");
let envMod: typeof import("../../src/lib/env.ts");
let zip: typeof import("../../src/lib/zip.ts");
let db: typeof import("../../src/lib/db.ts").db;
let owner: { id: string }, stranger: { id: string }, adminU: { id: string };

before(async () => {
  await setupTestDb();
  svc = await import("../../src/modules/celebrations/service.ts");
  pub = await import("../../src/modules/publishing/service.ts");
  media = await import("../../src/modules/media/service.ts");
  admin = await import("../../src/modules/admin/service.ts");
  ex = await import("../../src/modules/exports/service.ts");
  ar = await import("../../src/modules/exports/archive.ts");
  renderer = await import("../../src/modules/rendering/renderer.ts");
  metrics = await import("../../src/lib/metrics.ts");
  envMod = await import("../../src/lib/env.ts");
  zip = await import("../../src/lib/zip.ts");
  db = (await import("../../src/lib/db.ts")).db;
  [owner, stranger, adminU] = [await makeUser("owner@example.test"), await makeUser("stranger@example.test"), await makeUser("admin@example.test")];
});
after(async () => { await renderer?.closeRenderer(); await teardown(); });

const code = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as { code?: string }).code ?? (e as Error).message; } };
const jpeg = (w = 1200, h = 900) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 30, b: 30 } } }).jpeg().toBuffer();
async function draft(photo = false) {
  await db().rateLimitBucket.deleteMany({});
  const c = await svc.createCelebration(owner.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", numerals: "native" });
  let rev = await svc.savePrincipals(owner.id, c.id, c.revision, { principals: [{ name: { en: "Anushree", mr: "अनुश्री" } }, { name: { en: "Siddharth", mr: "सिद्धार्थ" } }] });
  rev = await svc.saveEvents(owner.id, c.id, rev, { venues: [{ id: "new-venue1", kind: "VENUE", name: { en: "Test Hall", mr: "चाचणी सभागृह" }, city: { en: "Pune", mr: "पुणे" }, precision: "EXACT" }], events: [{ name: { en: "Wedding", mr: "विवाह" }, date: "2027-02-13", startTime: "11:35", venueId: "new-venue1" }] });
  await svc.saveDesign(owner.id, c.id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  let photoId: string | null = null;
  if (photo) { photoId = (await media.uploadPhoto(owner.id, c.id, await jpeg())).id; await media.setCover(owner.id, photoId, c.id); }
  return { id: c.id, photoId };
}
async function live(photo = false) {
  const d = await draft(photo);
  const sub = await pub.submitForReview(owner.id, d.id, { accepted: true });
  await pub.approve({ type: "ADMIN", id: adminU.id }, sub.invitationId, sub.versionId);
  return { ...d, ...sub };
}
async function unzip(entries: AsyncGenerator<import("../../src/lib/zip.ts").ZipEntry>) {
  const parts: Buffer[] = []; for await (const b of zip.zipStream(entries)) parts.push(b);
  const z = Buffer.concat(parts), out = new Map<string, Buffer>();
  let p = 0;
  while (z.readUInt32LE(p) === 0x04034b50) { const size = z.readUInt32LE(p + 18), n = z.readUInt16LE(p + 26); out.set(z.subarray(p + 30, p + 30 + n).toString(), z.subarray(p + 30 + n, p + 30 + n + size)); p += 30 + n + size; }
  return out;
}

test("four people asking for the same file at once cause one render and get the same bytes", async () => {
  const l = await live();
  let renders = 0;
  metrics.setMetricSink((m) => { if (m.name === "render") renders++; });
  try {
    const files = await Promise.all([1, 2, 3, 4].map(() => ex.publishedExport(owner.id, l.id, "PNG_PORTRAIT", "mr")));
    assert.equal(renders, 1);
    assert.ok(files.every((f) => f.body.equals(files[0].body)));
    const m = await sharp(files[0].body).metadata();
    assert.deepEqual([m.width, m.height], [1080, 1350]);
    await ex.publishedExport(owner.id, l.id, "PNG_PORTRAIT", "mr");
    assert.equal(renders, 1, "served from storage afterwards");
    // A stored file that has vanished is made again rather than failing for ever.
    const a = await db().exportArtifact.findFirstOrThrow({ where: { versionId: l.versionId, kind: "PNG_PORTRAIT" } });
    fs.rmSync(path.join(process.env.LOCAL_DATA_DIR!, "blob", "private", ...a.storageKey!.split("/")));
    await ex.publishedExport(owner.id, l.id, "PNG_PORTRAIT", "mr");
    assert.equal(renders, 2);
  } finally { metrics.setMetricSink(null); }
});

test("a render that keeps failing is given up after three tries and allowed again an hour later; an abandoned claim expires", async () => {
  const l = await live();
  await renderer.closeRenderer();
  const saved = process.env.CHROMIUM_PATH;
  process.env.CHROMIUM_PATH = path.join(process.env.LOCAL_DATA_DIR!, "no-such-browser.exe"); envMod.resetEnvForTests();
  try {
    for (let i = 0; i < 3; i++) assert.equal(await code(ex.publishedExport(owner.id, l.id, "PNG_STORY", "en")), "RENDER_FAILED");
    let tried = 0; metrics.setMetricSink(() => { tried++; });
    assert.equal(await code(ex.publishedExport(owner.id, l.id, "PNG_STORY", "en")), "RENDER_FAILED");
    assert.equal(tried, 0, "no fourth attempt");
  } finally { metrics.setMetricSink(null); if (saved === undefined) delete process.env.CHROMIUM_PATH; else process.env.CHROMIUM_PATH = saved; envMod.resetEnvForTests(); await renderer.closeRenderer(); }
  const back = (min: number, status: "FAILED" | "RENDERING") => db().$executeRaw`UPDATE "ExportArtifact" SET "status" = ${status}::"JobStatus", "updatedAt" = "updatedAt" - make_interval(mins => ${min}) WHERE "versionId" = ${l.versionId}::uuid AND "kind" = 'PNG_STORY'`;
  await back(61, "FAILED");
  assert.equal((await ex.publishedExport(owner.id, l.id, "PNG_STORY", "en")).contentType, "image/png");
  await back(5, "RENDERING"); // an instance died while rendering
  assert.equal((await ex.publishedExport(owner.id, l.id, "PNG_STORY", "en")).contentType, "image/png");
});

test("holding a photo removes the finished files that show it, and new files leave it out", async () => {
  const l = await live(true);
  const red = async (b: Buffer) => { const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let i = 0; i < data.length; i += info.channels) if (data[i] > 180 && data[i + 1] < 50 && data[i + 2] < 50) n++; return n / (data.length / info.channels); };
  await ex.renderOg(l.invitationId);
  await ex.publishedExport(owner.id, l.id, "PDF_A5", "en");
  const before = await db().exportArtifact.findMany({ where: { versionId: l.versionId } });
  const files = before.map((a) => path.join(process.env.LOCAL_DATA_DIR!, "blob", a.kind === "OG" ? "public" : "private", ...a.storageKey!.split("/")));
  assert.equal(files.length, 2);
  assert.ok(files.every((f) => fs.existsSync(f)));
  assert.deepEqual(await admin.holdMedia(adminU.id, l.photoId!, "test"), { filesRemoved: true });
  assert.ok(files.every((f) => !fs.existsSync(f)), "old files are gone");
  assert.equal(await db().exportArtifact.count({ where: { versionId: l.versionId } }), 0);
  assert.ok(await red((await ex.publishedExport(owner.id, l.id, "PNG_PORTRAIT", "en")).body) < 0.001);
  assert.equal((await ar.archivePlan(owner.id, l.id)).photos, 0, "nor is it in the archive");
});

test("archive: refuses until every file exists, then holds files, photos, QR codes and content; works offline too", async () => {
  const l = await live(true);
  assert.equal(await code(ar.archivePlan(stranger.id, l.id)), "NOT_FOUND");
  assert.equal(await code(ar.prepareArchiveFile(stranger.id, l.id, "PNG_STORY", "en")), "NOT_FOUND");
  const plan = await ar.archivePlan(owner.id, l.id);
  assert.equal(plan.files.length, 8);
  assert.ok(plan.files.every((f) => !f.ready));
  assert.equal(await code(ar.openArchive(owner.id, l.id)), "PRECONDITION");
  for (const f of plan.files) await ar.prepareArchiveFile(owner.id, l.id, f.kind, f.locale);
  assert.equal((await db().dailyInvitationStats.aggregate({ where: { invitationId: l.invitationId }, _sum: { downloads: true } }))._sum.downloads ?? 0, 0, "preparing is not counted as downloading");
  await pub.unpublish(owner.id, l.id);
  const z = await unzip((await ar.openArchive(owner.id, l.id)).entries);
  assert.deepEqual([...z.keys()].sort(), ["README.txt", "content.json", ...["en", "mr"].flatMap((x) => ["pdf-a4", "pdf-a5"].map((k) => `invitation/${k}-${x}.pdf`).concat(["png-portrait", "png-story"].map((k) => `invitation/${k}-${x}.png`))), "invitation/qr-code.png", "invitation/qr-code.svg", "photos/photo-01.webp"].sort());
  assert.equal(z.get("invitation/pdf-a5-mr.pdf")!.subarray(0, 5).toString(), "%PDF-");
  assert.equal((await sharp(z.get("photos/photo-01.webp")!).metadata()).width, 1200, "highest stored resolution");
  const c = JSON.parse(z.get("content.json")!.toString());
  assert.equal(c.celebration.principals[0].name.mr, "अनुश्री");
  assert.equal(c.photos[0].file, "photos/photo-01.webp");
  const inv = await db().invitation.findUniqueOrThrow({ where: { id: l.invitationId } });
  await pub.republish(owner.id, l.id);
  await pub.takeDown(adminU.id, inv.id, "test takedown");
  assert.equal(await code(ar.openArchive(owner.id, l.id)), "FORBIDDEN");
});

test("archive of a never-published celebration holds the content and photos only", async () => {
  const d = await draft(true);
  assert.deepEqual(await ar.archivePlan(owner.id, d.id), { files: [], photos: 1 });
  const z = await unzip((await ar.openArchive(owner.id, d.id)).entries);
  assert.deepEqual([...z.keys()].sort(), ["README.txt", "content.json", "photos/photo-01.webp"]);
  assert.match(z.get("README.txt")!.toString(), /not been published/);
});

test("renders are limited per celebration as well as per person", async () => {
  const d = await draft();
  const { POLICIES, limit } = await import("../../src/lib/rate-limit.ts");
  for (let i = 0; i < POLICIES.renderCelebration.max; i++) await limit(POLICIES.renderCelebration, d.id);
  assert.equal(await code(ex.draftExport(owner.id, d.id, "PNG_STORY", "en")), "RATE_LIMITED");
});
