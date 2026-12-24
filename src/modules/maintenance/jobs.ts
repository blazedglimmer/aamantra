// Scheduled jobs (DATABASE-DESIGN §4; D12: status rows and idempotent handlers, no workflow engine).
// Called by /api/cron/[job] with CRON_SECRET; the schedule is declared in vercel.json (not deployed:
// deployment is not authorised). Every run goes through runJob():
//   - a lease (JobLease) so overlapping invocations of one job never run concurrently;
//   - a JobRun record (status, timings, counts, scrubbed error) for health visibility;
//   - unexpected failures are reported through the observability layer.
// Each job is idempotent and bounded per run, so a retry (the next tick, or a manual call) is safe.
import "server-only";
import crypto from "node:crypto";
import { db } from "../../lib/db.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit, auditedTransaction } from "../../lib/audit.ts";
import { logInfo } from "../../lib/logger.ts";
import { captureError, scrubValue } from "../../lib/observability.ts";
import { timed } from "../../lib/metrics.ts";
import { pruneRateLimitBuckets } from "../../lib/rate-limit.ts";
import { pruneEmails, retryDueEmails } from "../../lib/email/send.ts";
import { store } from "../media/storage.ts";
import { finalizeUpload } from "../media/service.ts";
import { OG_MAX_ATTEMPTS, renderOg } from "../exports/service.ts";
import { findUnsettled, onHold, settlePublicState, withCelebrationLock } from "../publishing/lifecycle.ts";
import { RENDERER_VERSION } from "../rendering/idoc.ts";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5);
const keysOf = (v: unknown) => Object.values((v as Record<string, string> | null) ?? {}).filter((x): x is string => typeof x === "string");
const fail = (op: string) => (e: unknown) => { captureError(e, { area: "job", op }); };

// ---- Runner -------------------------------------------------------------------------------------------

export type JobResult = Record<string, number>;
export type JobRunOutcome = { job: string; status: "SUCCEEDED" | "FAILED" | "SKIPPED"; runId: string; result?: JobResult; error?: string };

async function acquireLease(job: string, holder: string, ttlMinutes: number) {
  const rows = await db().$queryRaw<{ holder: string }[]>`
    INSERT INTO "JobLease" ("job", "holder", "expiresAt") VALUES (${job}, ${holder}, timezone('utc', now()) + make_interval(mins => ${ttlMinutes}))
    ON CONFLICT ("job") DO UPDATE SET "holder" = EXCLUDED."holder", "expiresAt" = EXCLUDED."expiresAt"
      WHERE "JobLease"."expiresAt" < timezone('utc', now())
    RETURNING "holder"`;
  return rows[0]?.holder === holder;
}

export async function runJob(job: string, fn: () => Promise<JobResult>, opts: { leaseMinutes?: number } = {}): Promise<JobRunOutcome> {
  const holder = crypto.randomUUID();
  if (!(await acquireLease(job, holder, opts.leaseMinutes ?? 15))) {
    const r = await db().jobRun.create({ data: { job, status: "SKIPPED", finishedAt: new Date(), result: { reason: "another run holds the lease" } } });
    return { job, status: "SKIPPED", runId: r.id };
  }
  const run = await db().jobRun.create({ data: { job } });
  try {
    const result = await timed("job", { job }, fn);
    await db().jobRun.update({ where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), result } });
    logInfo(`job.${job}`, result);
    return { job, status: "SUCCEEDED", runId: run.id, result };
  } catch (e) {
    const error = scrubValue(e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 500);
    captureError(e, { area: "job", job });
    await db().jobRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), error } });
    return { job, status: "FAILED", runId: run.id, error };
  } finally {
    await db().jobLease.deleteMany({ where: { job, holder } }).catch(fail("lease-release"));
  }
}

// Expected cadence, for health. A job is unhealthy if its last run failed or it has not succeeded
// within twice its interval.
export const SCHEDULE = {
  sweeper: { cron: "*/10 * * * *", everyMinutes: 10 },
  purge: { cron: "30 21 * * *", everyMinutes: 1440 }, // 03:00 IST
  prune: { cron: "0 22 * * *", everyMinutes: 1440 }, // 03:30 IST
} as const;

export async function jobHealth() {
  return Promise.all(Object.entries(SCHEDULE).map(async ([job, s]) => {
    const [last, lastOk, failures24h] = await Promise.all([
      db().jobRun.findFirst({ where: { job, status: { not: "SKIPPED" } }, orderBy: { startedAt: "desc" } }),
      db().jobRun.findFirst({ where: { job, status: "SUCCEEDED" }, orderBy: { startedAt: "desc" }, select: { startedAt: true } }),
      db().jobRun.count({ where: { job, status: "FAILED", startedAt: { gt: daysAgo(1) } } }),
    ]);
    const stuck = last?.status === "RUNNING" && last.startedAt < minutesAgo(30);
    const healthy = !!lastOk && lastOk.startedAt > minutesAgo(s.everyMinutes * 2) && last?.status !== "FAILED" && !stuck;
    return { job, cron: s.cron, healthy, lastStatus: stuck ? "STUCK" : last?.status ?? "NEVER", lastStartedAt: last?.startedAt ?? null, lastSuccessAt: lastOk?.startedAt ?? null, lastError: last?.status === "FAILED" ? last.error : null, failures24h };
  }));
}

// ---- Sweeper (every 10 minutes) ---------------------------------------------------------------------

// Raw objects with no live upload row (abandoned uploads, rows already processed or deleted). Only
// objects older than the stale window are touched, so in-flight uploads are never removed.
export async function sweepOrphanRawObjects(maxPages = 4) {
  let deleted = 0, cursor: string | undefined, pages = 0;
  const cutoff = minutesAgo(LIMITS.rawUploadStaleMinutes);
  do {
    const page = await store("private").list("raw/", cursor);
    const old = page.items.filter((o) => o.uploadedAt < cutoff);
    if (old.length) {
      const live = new Set((await db().mediaAsset.findMany({ where: { uploadKey: { in: old.map((o) => o.key) }, status: { in: ["UPLOADING", "UPLOADED"] } }, select: { uploadKey: true } })).map((a) => a.uploadKey));
      const orphans = old.filter((o) => !live.has(o.key)).map((o) => o.key);
      if (orphans.length) { await store("private").del(orphans); deleted += orphans.length; }
    }
    cursor = page.cursor;
  } while (cursor && ++pages < maxPages);
  return deleted;
}

export async function retryOgImages() {
  let retried = 0;
  const due = await db().invitation.findMany({ where: { status: "PUBLISHED", celebration: { deletedAt: null }, ogStatus: { in: ["PENDING", "FAILED"] }, updatedAt: { lt: minutesAgo(5) }, liveVersionId: { not: null } }, take: 5, select: { id: true, liveVersionId: true } });
  for (const inv of due) {
    const art = await db().exportArtifact.findFirst({ where: { versionId: inv.liveVersionId!, kind: "OG", rendererVersion: RENDERER_VERSION }, select: { attempts: true } });
    if ((art?.attempts ?? 0) >= OG_MAX_ATTEMPTS) continue; // stays FAILED; the static fallback image applies
    await renderOg(inv.id);
    retried++;
  }
  return retried;
}

async function sweeperJob(): Promise<JobResult> {
  let finalized = 0, failed = 0, errors = 0;
  for (const a of await db().mediaAsset.findMany({ where: { status: "UPLOADED", updatedAt: { lt: minutesAgo(LIMITS.uploadedSweepMinutes) } }, take: 50, select: { id: true } })) {
    try { await finalizeUpload(a.id); finalized++; } catch (e) { errors++; fail("sweeper.finalize")(e); }
  }
  for (const a of await db().mediaAsset.findMany({ where: { status: "UPLOADING", updatedAt: { lt: minutesAgo(LIMITS.rawUploadStaleMinutes) } }, take: 200, select: { id: true, uploadKey: true } })) {
    try {
      if (a.uploadKey) await store("private").del([a.uploadKey]);
      await db().mediaAsset.updateMany({ where: { id: a.id, status: "UPLOADING" }, data: { status: "FAILED", failureCode: "STALE_UPLOAD", uploadKey: null } });
      failed++;
    } catch (e) { errors++; fail("sweeper.stale")(e); }
  }
  const orphanRaw = await sweepOrphanRawObjects().catch((e) => { errors++; fail("sweeper.orphans")(e); return 0; });
  // Public files left behind (or missing) after a crash or storage failure. Before the preview images,
  // so an offline page's preview is removed rather than rendered again.
  let publicFiles = 0;
  try { for (const id of await findUnsettled()) if (await settlePublicState(id)) publicFiles++; else errors++; } catch (e) { errors++; fail("sweeper.public")(e); }
  const og = await retryOgImages().catch((e) => { errors++; fail("sweeper.og")(e); return 0; });
  const email = await retryDueEmails().catch((e) => { errors++; fail("sweeper.email")(e); return { sent: 0, failed: 0, rescheduled: 0 }; });
  const buckets = (await pruneRateLimitBuckets().catch((e) => { errors++; fail("sweeper.buckets")(e); return { count: 0 }; })).count;
  return { finalized, failed, orphanRaw, publicFiles, ogRetried: og, emailSent: email.sent, emailFailed: email.failed, emailRescheduled: email.rescheduled, rateLimitBucketsPruned: buckets, errors };
}
export const sweeper = () => runJob("sweeper", sweeperJob);

async function deleteAssetFiles(a: { variants: unknown; publicVariants: unknown; uploadKey: string | null }) {
  await store("public").del(keysOf(a.publicVariants));
  await store("private").del([...keysOf(a.variants), ...(a.uploadKey ? [a.uploadKey] : [])]);
}

type PurgeOutcome = "purged" | "gone" | "kept";
// Everything runs under the celebration's lock, so a hold placed at the same moment either stops the
// purge or finds nothing left. Files go first: if a deletion fails the rows stay and the next run
// repeats it. Never touches content on legal hold, nor a celebration with a HELD photo.
// `record: false` is for the restore replay, which keeps the original entry instead of adding a new one.
export async function purgeCelebration(id: string, opts: { record?: boolean } = {}): Promise<PurgeOutcome> {
  if (!(await db().celebration.findUnique({ where: { id }, select: { id: true } }))) return "gone";
  return withCelebrationLock(id, async (tx, locked) => {
    if (onHold(locked)) return "kept";
    const c = await tx.celebration.findUniqueOrThrow({ where: { id }, include: { media: true, invitation: { include: { versions: { include: { exports: true } } } } } });
    if (c.media.some((m) => m.status === "HELD")) return "kept";
    for (const m of c.media) await deleteAssetFiles(m);
    for (const e of c.invitation?.versions.flatMap((v) => v.exports) ?? []) if (e.storageKey) await store(e.kind === "OG" ? "public" : "private").del([e.storageKey]);
    if (c.invitation) {
      // Slugs are retired, never deleted: the hash stays so the link answers "gone" forever.
      await tx.slug.updateMany({ where: { invitationId: c.invitation.id }, data: { status: "RETIRED", slug: null, invitationId: null, retiredAt: new Date() } });
      await tx.invitation.update({ where: { id: c.invitation.id }, data: { liveVersionId: null, pendingVersionId: null, status: "UNPUBLISHED", reviewState: "NONE" } });
      await tx.exportArtifact.deleteMany({ where: { version: { invitationId: c.invitation.id } } });
    }
    await tx.person.updateMany({ where: { celebrationId: id }, data: { photoId: null } });
    await tx.mediaAsset.deleteMany({ where: { celebrationId: id } });
    await tx.celebration.delete({ where: { id } }); // cascades: memberships, people, events, venues, invitation, versions, stats
    if (opts.record !== false) await audit({ type: "SYSTEM" }, { action: "purge.celebration", targetType: "Celebration", targetId: id }, tx);
    return "purged";
  }, { timeoutMs: 120_000 });
}

/** Removes an account and everything it owns. "kept" if something it owns is on hold: finished later. */
export async function purgeUser(id: string, opts: { record?: boolean } = {}): Promise<PurgeOutcome> {
  const u = await db().user.findUnique({ where: { id }, select: { email: true, memberships: { select: { celebrationId: true, role: true } } } });
  if (!u) return "gone";
  const outcomes: PurgeOutcome[] = [];
  for (const m of u.memberships) if (m.role === "OWNER") outcomes.push(await purgeCelebration(m.celebrationId, opts));
  if (outcomes.includes("kept")) return "kept";
  await auditedTransaction(async (tx) => {
    await tx.membership.deleteMany({ where: { userId: id } });
    await tx.verification.deleteMany({ where: { identifier: { endsWith: `-otp-${u.email}` } } });
    await tx.emailMessage.deleteMany({ where: { to: u.email } });
    await tx.user.delete({ where: { id } }); // sessions, accounts, 2FA cascade
    // ConsentRecord and AuditLog keep the pseudonymous user id for their retention periods ⚖️.
    if (opts.record !== false) await audit({ type: "SYSTEM" }, { action: "purge.user", targetType: "User", targetId: id }, tx);
  });
  return "purged";
}

// Deleted celebrations and accounts past the 30-day window, takedowns whose hold has ended, and removed
// photos. Anything on legal hold or with a HELD photo is left alone and counted.
async function purgeJob(): Promise<JobResult> {
  const now = new Date();
  let celebrations = 0, users = 0, photos = 0, kept = 0, errors = 0;
  const due = await db().celebration.findMany({
    where: {
      media: { none: { status: "HELD" } }, AND: [{ OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lt: now } }] }],
      OR: [
        { deletedAt: { lt: daysAgo(LIMITS.restoreWindowDays) } },
        { invitation: { status: "TAKEN_DOWN", takenDownAt: { lt: daysAgo(LIMITS.legalHoldDays) } } },
        { legalHoldUntil: { lt: now }, invitation: { status: "TAKEN_DOWN" } },
      ],
    },
    take: 20, select: { id: true },
  });
  for (const c of due) { try { if ((await purgeCelebration(c.id)) === "purged") celebrations++; else kept++; } catch (e) { errors++; fail("purge.celebration")(e); } }

  const gone = await db().user.findMany({ where: { deletionRequestedAt: { lt: daysAgo(LIMITS.restoreWindowDays) } }, orderBy: { deletionRequestedAt: "asc" }, take: 50, select: { id: true } });
  for (const u of gone) {
    try { if ((await purgeUser(u.id)) === "purged") users++; else kept++; } catch (e) { errors++; fail("purge.user")(e); }
  }

  const removed = await db().mediaAsset.findMany({ where: { status: { not: "HELD" }, celebration: { OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lt: now } }] }, OR: [{ removedAt: { lt: daysAgo(LIMITS.rejectedMediaPurgeDays) } }, { status: { in: ["REJECTED", "FAILED"] }, updatedAt: { lt: daysAgo(LIMITS.rejectedMediaPurgeDays) } }] }, take: 100 });
  for (const a of removed) {
    const referenced = await db().invitationVersion.count({ where: { mediaAssetIds: { has: a.id } } });
    if (referenced) continue; // kept while a retained version uses it; prune() releases it later
    try {
      await deleteAssetFiles(a);
      await db().$transaction([db().person.updateMany({ where: { photoId: a.id }, data: { photoId: null } }), db().mediaAsset.delete({ where: { id: a.id } })]);
      photos++;
    } catch (e) { errors++; fail("purge.photo")(e); }
  }
  return { celebrations, users, photos, kept, errors };
}
export const purge = () => runJob("purge", purgeJob, { leaseMinutes: 30 });

// Old versions beyond the retention policy, expired export files, old outbox rows and job records,
// and public objects no row refers to.
async function pruneJob(): Promise<JobResult> {
  let versions = 0, exportsDeleted = 0;
  const expired = await db().exportArtifact.findMany({ where: { expiresAt: { lt: new Date() } }, take: 200 });
  for (const e of expired) {
    if (e.storageKey) await (e.kind === "OG" ? store("public") : store("private")).del([e.storageKey]);
    await db().exportArtifact.delete({ where: { id: e.id } });
    exportsDeleted++;
  }
  // Content on legal hold or taken down is evidence: its history is not pruned.
  const invs = await db().invitation.findMany({ where: { status: { not: "TAKEN_DOWN" }, celebration: { OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lt: new Date() } }] } }, select: { id: true, liveVersionId: true, pendingVersionId: true } });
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
  const emails = (await pruneEmails()).pruned;
  const jobRuns = (await db().jobRun.deleteMany({ where: { startedAt: { lt: daysAgo(90) } } })).count;
  const orphanPublic = await sweepOrphanPublicObjects();
  return { versions, exports: exportsDeleted, emails, jobRuns, orphanPublic };
}
export const prune = () => runJob("prune", pruneJob, { leaseMinutes: 30 });

// Public photo copies (p/<token>/...) and preview images (og/...) that no row refers to, e.g. after a
// crash. Older than one hour only, to avoid racing an approval in progress.
export async function sweepOrphanPublicObjects(maxPages = 4) {
  let deleted = 0;
  const cutoff = minutesAgo(60);
  const referenced = new Set([
    ...(await db().$queryRaw<{ publicVariants: unknown }[]>`SELECT "publicVariants" FROM "MediaAsset" WHERE "publicVariants" IS NOT NULL`).flatMap((a) => keysOf(a.publicVariants)),
    ...(await db().exportArtifact.findMany({ where: { kind: "OG", storageKey: { not: null } }, select: { storageKey: true } })).map((e) => e.storageKey!),
  ]);
  for (const prefix of ["p/", "og/"]) {
    let cursor: string | undefined, pages = 0;
    do {
      const page = await store("public").list(prefix, cursor);
      const orphans = page.items.filter((o) => o.uploadedAt < cutoff && !referenced.has(o.key)).map((o) => o.key);
      if (orphans.length) { await store("public").del(orphans); deleted += orphans.length; }
      cursor = page.cursor;
    } while (cursor && ++pages < maxPages);
  }
  return deleted;
}
