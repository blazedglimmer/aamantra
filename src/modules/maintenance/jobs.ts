// Scheduled jobs (DATABASE-DESIGN §4), called by /api/cron/* with CRON_SECRET. Idempotent and
// bounded per run. Production scheduling (Vercel Cron) is NOT configured: deployment is not authorised.
import "server-only";
import { db } from "../../lib/db.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit } from "../../lib/audit.ts";
import { logError, logInfo } from "../../lib/logger.ts";
import { store } from "../media/storage.ts";
import { finalizeUpload, withdrawMediaCopies } from "../media/service.ts";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5);
const keysOf = (v: unknown) => Object.values((v as Record<string, string> | null) ?? {}).filter((x): x is string => typeof x === "string");

// Uploads stuck mid-pipeline.
export async function sweeper() {
  let finalized = 0, failed = 0;
  for (const a of await db().mediaAsset.findMany({ where: { status: "UPLOADED", updatedAt: { lt: minutesAgo(LIMITS.uploadedSweepMinutes) } }, take: 50, select: { id: true } })) {
    try { await finalizeUpload(a.id); finalized++; } catch (e) { logError("sweeper.finalize", e); }
  }
  for (const a of await db().mediaAsset.findMany({ where: { status: "UPLOADING", updatedAt: { lt: minutesAgo(LIMITS.rawUploadStaleMinutes) } }, take: 200, select: { id: true, uploadKey: true } })) {
    if (a.uploadKey) await store("private").del([a.uploadKey]);
    await db().mediaAsset.update({ where: { id: a.id }, data: { status: "FAILED", failureCode: "STALE_UPLOAD", uploadKey: null } });
    failed++;
  }
  logInfo("job.sweeper", { finalized, failed });
  return { finalized, failed };
}

async function deleteAssetFiles(a: { id: string; variants: unknown; publicVariants: unknown; uploadKey: string | null }) {
  await withdrawMediaCopies([a.id], { exceptLiveVersions: false });
  await store("private").del([...keysOf(a.variants), ...(a.uploadKey ? [a.uploadKey] : [])]);
}

async function purgeCelebration(id: string) {
  const c = await db().celebration.findUnique({ where: { id }, include: { media: true, invitation: { include: { versions: { include: { exports: true } }, slugs: true } } } });
  if (!c) return;
  for (const m of c.media) await deleteAssetFiles(m);
  for (const v of c.invitation?.versions ?? []) for (const e of v.exports) if (e.storageKey) await (e.kind === "OG" ? store("public") : store("private")).del([e.storageKey]);
  await db().$transaction(async (tx) => {
    if (c.invitation) {
      // Slugs are retired, never deleted: the hash stays so the link answers "gone" forever.
      await tx.slug.updateMany({ where: { invitationId: c.invitation.id }, data: { status: "RETIRED", slug: null, invitationId: null, retiredAt: new Date() } });
      await tx.invitation.update({ where: { id: c.invitation.id }, data: { liveVersionId: null, pendingVersionId: null, status: "UNPUBLISHED", reviewState: "NONE" } });
      await tx.exportArtifact.deleteMany({ where: { version: { invitationId: c.invitation.id } } });
    }
    await tx.person.updateMany({ where: { celebrationId: id }, data: { photoId: null } });
    await tx.mediaAsset.deleteMany({ where: { celebrationId: id } });
    await tx.celebration.delete({ where: { id } }); // cascades: memberships, people, events, venues, invitation, versions, stats
    await audit({ type: "SYSTEM" }, { action: "purge.celebration", targetType: "Celebration", targetId: id }, tx);
  });
}

// Deleted celebrations and accounts past the 30-day window (unless on legal hold); removed photos.
export async function purge() {
  const now = new Date();
  let celebrations = 0, users = 0, photos = 0;
  const due = await db().celebration.findMany({ where: { deletedAt: { lt: daysAgo(LIMITS.restoreWindowDays) }, OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lt: now } }] }, take: 20, select: { id: true } });
  for (const c of due) { try { await purgeCelebration(c.id); celebrations++; } catch (e) { logError("purge.celebration", e); } }

  const gone = await db().user.findMany({ where: { deletionRequestedAt: { lt: daysAgo(30) } }, take: 20, select: { id: true, memberships: { select: { celebrationId: true, role: true, celebration: { select: { legalHoldUntil: true } } } } } });
  for (const u of gone) {
    try {
      const held = u.memberships.some((m) => m.role === "OWNER" && m.celebration.legalHoldUntil && m.celebration.legalHoldUntil > now);
      if (held) continue;
      for (const m of u.memberships) if (m.role === "OWNER") await purgeCelebration(m.celebrationId);
      await db().$transaction(async (tx) => {
        await tx.membership.deleteMany({ where: { userId: u.id } });
        await tx.consentRecord.deleteMany({ where: { userId: u.id } });
        await tx.user.delete({ where: { id: u.id } }); // sessions, accounts, 2FA cascade
        await audit({ type: "SYSTEM" }, { action: "purge.user", targetType: "User", targetId: u.id }, tx);
      });
      users++;
    } catch (e) { logError("purge.user", e); }
  }

  const removed = await db().mediaAsset.findMany({ where: { OR: [{ removedAt: { lt: daysAgo(LIMITS.rejectedMediaPurgeDays) } }, { status: { in: ["REJECTED", "FAILED"] }, updatedAt: { lt: daysAgo(LIMITS.rejectedMediaPurgeDays) } }] }, take: 100 });
  for (const a of removed) {
    const referenced = await db().invitationVersion.count({ where: { mediaAssetIds: { has: a.id } } });
    if (referenced) continue; // kept while a retained version uses it; prune() releases it later
    await deleteAssetFiles(a);
    await db().mediaAsset.delete({ where: { id: a.id } });
    photos++;
  }
  logInfo("job.purge", { celebrations, users, photos });
  return { celebrations, users, photos };
}

// Old versions beyond the retention policy and expired export files.
export async function prune() {
  let versions = 0, exportsDeleted = 0;
  const expired = await db().exportArtifact.findMany({ where: { expiresAt: { lt: new Date() } }, take: 200 });
  for (const e of expired) {
    if (e.storageKey) await (e.kind === "OG" ? store("public") : store("private")).del([e.storageKey]);
    await db().exportArtifact.delete({ where: { id: e.id } });
    exportsDeleted++;
  }
  const invs = await db().invitation.findMany({ select: { id: true, liveVersionId: true, pendingVersionId: true } });
  for (const inv of invs) {
    const vs = await db().invitationVersion.findMany({ where: { invitationId: inv.id }, orderBy: { versionNo: "desc" }, select: { id: true, createdAt: true } });
    const old = vs.slice(LIMITS.versionsRetained).filter((v) => v.id !== inv.liveVersionId && v.id !== inv.pendingVersionId && v.createdAt < daysAgo(LIMITS.versionPruneAgeDays));
    for (const v of old) {
      const ex = await db().exportArtifact.findMany({ where: { versionId: v.id } });
      for (const e of ex) if (e.storageKey) await (e.kind === "OG" ? store("public") : store("private")).del([e.storageKey]);
      await db().$transaction([db().exportArtifact.deleteMany({ where: { versionId: v.id } }), db().invitationVersion.delete({ where: { id: v.id } })]);
      versions++;
    }
  }
  logInfo("job.prune", { versions, exports: exportsDeleted });
  return { versions, exports: exportsDeleted };
}
