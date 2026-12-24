// Restore replay (D50, DATABASE-DESIGN §7): a database restored from a backup must not bring back what
// was deleted, taken down, held or taken offline after the backup was made. Before the restored
// database goes live, the audit events written since are applied to it in their original order.
//
// Events come from the old database's AuditLog if it can still be read, otherwise from the "audit" lines
// in the log drain. An event whose ID is already in the restored AuditLog is older than the backup, or was
// replayed by an earlier run, so a run can be repeated. Replayed events are added to the restored
// AuditLog with their original ID, number, time and actor. The run stops at the first failure, because
// later events may depend on the one that failed; fix the cause and run it again.
//
// The rule: nothing that had ended may return, and doubt always counts as "ended".
// - The old database is the authority: every row in it was committed, and afterwards the restored database
//   is compared with it. Anything more open than there is reported (resurrected()).
// - The log is second best, because a line can be lost, and is written just before its change commits.
//   Numbers show lost lines (auditGaps()). An unconfirmed change that closes something is applied, but its
//   30 days start now, so nothing is erased on doubtful evidence; an unconfirmed purge only hides; and an
//   unconfirmed change that would bring something back is not applied.
import "server-only";
import { Prisma } from "../../generated/prisma/client.ts";
import { db, type Tx } from "../../lib/db.ts";
import { BRINGS_BACK } from "../../lib/audit.ts";
import { LIMITS } from "../../lib/limits.ts";
import { applyDeletionRequest } from "../auth/account.ts";
import { dropExportsWithPhoto } from "../exports/service.ts";
import { applyTakedown, liftTakedown, replaySlugChange } from "../publishing/service.ts";
import { NO_REVIEW, settlePublicState, withCelebrationLock, type LockedCelebration } from "../publishing/lifecycle.ts";
import { purgeCelebration, purgeUser } from "./jobs.ts";

export type AuditEvent = { id: string; seq: number; at: Date; actorType: string; actorId: string | null; action: string; targetType: string; targetId: string; meta: Record<string, unknown> | null };
export type ReplayResult = { events: number; known: number; applied: Record<string, number>; absent: number; recorded: number; kept: string[]; unconfirmed: string[]; doubtful: string[]; relinked: string[]; outdated: string[] };
/** What the source knows beyond the events. `committed`: IDs the log confirms; leave it out when the events
 *  come from the old database, where every row is committed. `links`: slugs by hash, from the old database. */
export type ReplaySource = { committed?: ReadonlySet<string>; links?: ReadonlyMap<string, string> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts AuditLog rows as JSON, or raw log lines (other lines are ignored). */
export function parseAuditEvent(v: unknown): AuditEvent | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if ("event" in o && o.event !== "audit") return null;
  // A timestamp without a zone (PostgreSQL's row_to_json) is UTC.
  const at = o.at instanceof Date ? o.at : new Date(/(Z|[+-]\d\d:?\d\d)$/.test(String(o.at)) ? String(o.at) : `${String(o.at).replace(" ", "T")}Z`);
  if (typeof o.id !== "string" || !UUID.test(o.id) || !Number.isSafeInteger(o.seq) || Number.isNaN(at.getTime()) || typeof o.action !== "string" || typeof o.targetType !== "string" || typeof o.targetId !== "string") {
    throw new Error("An audit event is incomplete; it cannot be replayed safely."); // never skipped silently
  }
  return { id: o.id, seq: o.seq as number, at, actorType: String(o.actorType ?? "SYSTEM"), actorId: typeof o.actorId === "string" ? o.actorId : null, action: o.action, targetType: o.targetType, targetId: o.targetId, meta: o.meta && typeof o.meta === "object" ? (o.meta as Record<string, unknown>) : null };
}

const record = (tx: Tx, e: AuditEvent) => tx.auditLog.createMany({ data: [{ ...e, meta: (e.meta as Prisma.InputJsonValue) ?? undefined }], skipDuplicates: true });

type Outcome = "applied" | "doubtful" | "absent" | "recorded" | "kept" | "unconfirmed" | "relinked";
type Change = (tx: Tx, c: LockedCelebration, e: AuditEvent, src: ReplaySource) => Promise<unknown>;

const holdFrom = (at: Date) => new Date(at.getTime() + LIMITS.legalHoldDays * 864e5);
const removePhoto = async (tx: Tx, id: string, data: Prisma.MediaAssetUpdateInput) => { await tx.person.updateMany({ where: { photoId: id }, data: { photoId: null } }); await tx.mediaAsset.update({ where: { id }, data }); };

// A submission made after the backup is lost, but it replaced whatever was waiting then.
const replaced: Change = async (tx, c) => { if (!c.invitation || c.invitation.reviewState === "NONE") return "recorded"; await tx.invitation.update({ where: { id: c.invitation.id }, data: { ...NO_REVIEW, reviewReason: null } }); };

// What each event does to the restored rows; a change that finds nothing to do answers "recorded".
// Everything else (sign-ins, exports, approvals) is only recorded: content written after the backup is
// gone and cannot be rebuilt from IDs, and an approval is not repeated without a person looking.
const CHANGES: Record<string, Change> = {
  "celebration.delete": async (tx, c, e) => {
    await tx.celebration.update({ where: { id: c.id }, data: { deletedAt: e.at } });
    if (c.invitation?.pendingVersionId) await tx.invitation.update({ where: { id: c.invitation.id }, data: NO_REVIEW });
  },
  "celebration.restore": (tx, c) => tx.celebration.update({ where: { id: c.id }, data: { deletedAt: null } }),
  "publish.submit": replaced,
  "publish.rollback_submit": replaced,
  "publish.withdraw": replaced,
  // The admin's words are not in the audit log; the owner has them by email. The state holds even if the
  // rejected version itself was submitted after the backup.
  "publish.reject": async (tx, c, e) => { await tx.invitation.update({ where: { id: c.invitation!.id }, data: { pendingVersionId: null, reviewState: "REJECTED", reviewReason: "This submission was not approved. The reason is in the email we sent you.", reviewedAt: e.at, reviewedById: e.actorId } }); },
  "slug.change": (tx, c, e, src) => {
    const slugHash = typeof e.meta?.slugHash === "string" ? e.meta.slugHash : null;
    return replaySlugChange(tx, c, { id: e.id, slugHash, known: (slugHash && src.links?.get(slugHash)) || null }).then((r) => (r === "none" ? "recorded" : r === "relinked" ? "relinked" : undefined));
  },
  "publish.unpublish": async (tx, c) => {
    const inv = c.invitation;
    if (inv?.status === "PUBLISHED") await tx.invitation.update({ where: { id: inv.id }, data: { status: "UNPUBLISHED" } });
    // Not online here: the approval came after the backup. Its version must not wait in the queue, where
    // approving it again would put online what the owner had taken offline.
    else if (inv?.pendingVersionId) await tx.invitation.update({ where: { id: inv.id }, data: NO_REVIEW });
    else return "recorded";
  },
  "publish.republish": async (tx, c) => { if (c.invitation?.status === "UNPUBLISHED" && c.invitation.liveVersionId) await tx.invitation.update({ where: { id: c.invitation.id }, data: { status: "PUBLISHED" } }); },
  "review_link.revoke": (tx, c) => tx.invitation.update({ where: { id: c.invitation!.id }, data: { reviewTokenVersion: { increment: 1 } } }),
  "admin.takedown": async (tx, c, e) => { if (c.invitation!.status !== "TAKEN_DOWN") await applyTakedown(tx, c, "Taken down before a database restore. The reason is in the earlier records.", e.at); },
  "admin.takedown_lift": async (tx, c) => { if (c.invitation!.status === "TAKEN_DOWN") await liftTakedown(tx, c); },
  "admin.legal_hold": (tx, c, e) => { const until = holdFrom(e.at); return tx.celebration.update({ where: { id: c.id }, data: { legalHoldUntil: c.legalHoldUntil && c.legalHoldUntil > until ? c.legalHoldUntil : until } }); },
  "admin.legal_hold_lift": (tx, c) => tx.celebration.update({ where: { id: c.id }, data: { legalHoldUntil: null } }),
  "admin.media_hold": (tx, _c, e) => tx.mediaAsset.update({ where: { id: e.targetId }, data: { status: "HELD", failureCode: "REPLAYED_HOLD" } }),
  "media.remove": (tx, _c, e) => removePhoto(tx, e.targetId, { removedAt: e.at, isCover: false, galleryOrder: null }),
};

async function celebrationOf(e: AuditEvent): Promise<string | null> {
  if (!UUID.test(e.targetId)) return null;
  if (e.targetType === "Celebration") return (await db().celebration.findUnique({ where: { id: e.targetId }, select: { id: true } }))?.id ?? null;
  if (e.targetType === "Invitation") return (await db().invitation.findUnique({ where: { id: e.targetId }, select: { celebrationId: true } }))?.celebrationId ?? null;
  if (e.targetType === "MediaAsset") return (await db().mediaAsset.findUnique({ where: { id: e.targetId }, select: { celebrationId: true } }))?.celebrationId ?? null;
  return null;
}

/** A purge that may not have happened: nothing is erased, but nothing is shown either. */
async function hide(e: AuditEvent, touched: Set<string>) {
  const now = new Date();
  if (e.action === "purge.user") {
    const u = await db().user.findUnique({ where: { id: e.targetId }, select: { deletionRequestedAt: true } });
    if (u && !u.deletionRequestedAt) { const owned = await ownedBy(e.targetId); await db().$transaction((tx) => applyDeletionRequest(tx, e.targetId, now, owned), { timeout: 30_000 }); owned.forEach((id) => touched.add(id)); }
    return;
  }
  const id = await celebrationOf(e);
  if (!id) return;
  await withCelebrationLock(id, async (tx, c) => {
    if (c.invitation?.pendingVersionId) await tx.invitation.update({ where: { id: c.invitation.id }, data: NO_REVIEW });
    if (!c.deletedAt && c.invitation?.status !== "TAKEN_DOWN") await tx.celebration.update({ where: { id }, data: { deletedAt: now } });
  });
  touched.add(id);
}

const ownedBy = async (userId: string) => (await db().membership.findMany({ where: { userId, role: "OWNER" }, select: { celebrationId: true }, orderBy: { celebrationId: "asc" } })).map((m) => m.celebrationId);

async function replayOne(event: AuditEvent, touched: Set<string>, src: ReplaySource): Promise<Outcome> {
  const sure = !src.committed || src.committed.has(event.id);
  if ((BRINGS_BACK as readonly string[]).includes(event.action)) {
    // Not recorded either, so that it is reported again until a person has settled it. The same for one that
    // turns up late (a second run with a better export): something newer may have closed the item for good.
    if (!sure || (await db().auditLog.findFirst({ where: { targetType: event.targetType, targetId: event.targetId, seq: { gt: event.seq } }, select: { id: true } }))) return "unconfirmed";
  }
  if (!sure && event.action.startsWith("purge.")) { await hide(event, touched); return "unconfirmed"; }
  // The history keeps the original time, and says that the change itself is in doubt.
  const original: AuditEvent = sure ? event : { ...event, meta: { ...event.meta, unconfirmed: true } };
  const e: AuditEvent = sure ? event : { ...event, at: new Date() };
  const done_ = (o: Outcome): Outcome => (o === "applied" && !sure ? "doubtful" : o);
  const only = async (o: Outcome) => { await db().$transaction((tx) => record(tx, original)); return o; };
  if (e.action === "purge.celebration") {
    const r = UUID.test(e.targetId) ? await purgeCelebration(e.targetId, { record: false }) : "gone";
    return r === "kept" ? "kept" : only(r === "purged" ? "applied" : "absent");
  }
  if (["purge.user", "account.delete_request", "account.restore"].includes(e.action)) {
    const u = await db().user.findUnique({ where: { id: e.targetId }, select: { id: true } });
    if (!u) return only("absent");
    if (e.action === "purge.user") return (await purgeUser(u.id, { record: false })) === "kept" ? "kept" : only("applied");
    const owned = await ownedBy(u.id);
    await db().$transaction(async (tx) => {
      if (e.action === "account.restore") await tx.user.update({ where: { id: u.id }, data: { deletionRequestedAt: null } });
      else await applyDeletionRequest(tx, u.id, e.at, owned);
      await record(tx, original);
    }, { timeout: 30_000 });
    owned.forEach((id) => touched.add(id));
    return done_("applied");
  }
  const change = CHANGES[e.action];
  if (!change) return only("recorded");
  const celebrationId = await celebrationOf(e);
  if (!celebrationId) return only("absent"); // created after the backup, or already purged
  const done = await withCelebrationLock(celebrationId, async (tx, c) => { const r = await change(tx, c, e, src); await record(tx, original); return r; });
  if (e.action === "admin.media_hold") await dropExportsWithPhoto(celebrationId, e.targetId);
  touched.add(celebrationId);
  return done === "recorded" || done === "relinked" ? done : done_("applied");
}

/** The events the restored database does not have yet, oldest first. */
async function missing(events: AuditEvent[]) {
  const unique = [...new Map(events.map((e) => [e.id, e])).values()].sort((a, b) => a.seq - b.seq);
  const known = new Set<string>();
  for (let i = 0; i < unique.length; i += 1000) for (const r of await db().auditLog.findMany({ where: { id: { in: unique.slice(i, i + 1000).map((e) => e.id) } }, select: { id: true } })) known.add(r.id);
  return { todo: unique.filter((e) => !known.has(e.id)), total: unique.length };
}

/** Log source: the numbers that are in neither the export nor the restored database. Each is a line that was
 *  lost, so something may have been closed that nobody can see. Changes under way at the moment of the
 *  backup are covered if the export starts a little earlier. */
export async function auditGaps(events: AuditEvent[]): Promise<string[]> {
  const max = (await db().auditLog.aggregate({ _max: { seq: true } }))._max.seq ?? 0;
  const lo = events.reduce((n, e) => Math.min(n, e.seq), max + 1), hi = events.reduce((n, e) => Math.max(n, e.seq), 0);
  const have = new Set([...events.map((e) => e.seq), ...(await db().auditLog.findMany({ where: { seq: { gte: lo, lte: hi } }, select: { seq: true } })).map((r) => r.seq)]);
  const out: string[] = [];
  for (let n = lo; n <= hi; n++) if (!have.has(n)) { const from = n; while (n < hi && !have.has(n + 1)) n++; out.push(from === n ? `${n}` : `${from}-${n}`); }
  return out;
}

// Everything that is open to somebody, one line each. What is in the restored database's list but not in the
// old one's has come back. A version that was approved after the backup may wait for review again.
export const OPEN_ITEMS = `
  SELECT 'celebration not deleted: ' || id AS item FROM "Celebration" WHERE "deletedAt" IS NULL
  UNION SELECT 'celebration without hold: ' || id FROM "Celebration" WHERE "legalHoldUntil" IS NULL OR "legalHoldUntil" < timezone('utc', now())
  UNION SELECT 'invitation online: ' || id FROM "Invitation" WHERE status = 'PUBLISHED'
  UNION SELECT 'invitation not taken down: ' || id FROM "Invitation" WHERE status <> 'TAKEN_DOWN'
  UNION SELECT 'waiting for review: ' || id || ' version ' || "pendingVersionId" FROM "Invitation" WHERE "pendingVersionId" IS NOT NULL
  UNION SELECT 'waiting for review: ' || "targetId" || ' version ' || (meta->>'versionId') FROM "AuditLog" WHERE action = 'publish.approve' AND meta ? 'versionId'
  UNION SELECT 'review links: ' || id || ' generation ' || "reviewTokenVersion" FROM "Invitation"
  UNION SELECT 'current link: ' || "slugHash" FROM "Slug" WHERE status = 'ACTIVE'
  UNION SELECT 'link in use: ' || "slugHash" FROM "Slug" WHERE status <> 'RETIRED'
  UNION SELECT 'photo: ' || id FROM "MediaAsset" WHERE status = 'READY' AND "removedAt" IS NULL
  UNION SELECT 'account not deleted: ' || id FROM "user" WHERE "deletionRequestedAt" IS NULL`;

/** What is more open in the restored database than it was in the old one. Must be empty. */
export async function resurrected(oldItems: ReadonlySet<string>): Promise<string[]> {
  return (await db().$queryRawUnsafe<{ item: string }[]>(OPEN_ITEMS)).map((r) => r.item).filter((i) => !oldItems.has(i)).sort();
}

/** New entries must continue after the replayed ones. The application may only take numbers, not set them. */
async function advanceSequence() {
  const max = (await db().auditLog.aggregate({ _max: { seq: true } }))._max.seq ?? 0;
  const [{ last }] = await db().$queryRaw<{ last: number }[]>`SELECT (CASE WHEN is_called THEN last_value ELSE last_value - 1 END)::int AS last FROM "AuditLog_seq_seq"`;
  if (max > last) await db().$executeRaw`SELECT nextval('"AuditLog_seq_seq"') FROM generate_series(1, ${max - last}::int)`;
}

/** Counts what a run would do, by action, without changing anything. */
export async function previewReplay(events: AuditEvent[]) {
  const { todo, total } = await missing(events);
  const actions: Record<string, number> = {};
  for (const e of todo) actions[e.action] = (actions[e.action] ?? 0) + 1;
  return { events: total, known: total - todo.length, first: todo[0]?.at ?? null, last: todo.at(-1)?.at ?? null, actions };
}

export async function replayAudit(events: AuditEvent[], src: ReplaySource = {}): Promise<ReplayResult> {
  const { todo, total } = await missing(events);
  const out: ReplayResult = { events: total, known: total - todo.length, applied: {}, absent: 0, recorded: 0, kept: [], unconfirmed: [], doubtful: [], relinked: [], outdated: [] };
  // Sessions and codes in a backup may have been signed out since; unsent email may have been sent since.
  // Everyone signs in again, and nothing old is mailed twice.
  if (todo.length) {
    await db().session.deleteMany({});
    await db().verification.deleteMany({});
    await db().emailMessage.updateMany({ where: { status: "PENDING" }, data: { status: "FAILED", lastError: "restored from backup", html: null, text: null, nextAttemptAt: null } });
  }
  const touched = new Set<string>();
  for (const e of todo) {
    let o: Outcome;
    try { o = await replayOne(e, touched, src); } catch (err) { throw new Error(`Replay stopped at event ${e.id} (${e.action}). Nothing after it was applied.`, { cause: err }); }
    if (o === "applied" || o === "doubtful" || o === "relinked") out.applied[e.action] = (out.applied[e.action] ?? 0) + 1;
    if (o === "relinked" && !out.relinked.includes(e.targetId)) out.relinked.push(e.targetId);
    if (o === "applied" || o === "relinked") continue;
    if (o === "kept" || o === "unconfirmed" || o === "doubtful") out[o].push(e.id);
    else out[o]++;
  }
  await advanceSequence();
  // Online, but with an older text than its owner last had approved: that text was written after the backup.
  const approved = new Map(todo.filter((e) => e.action === "publish.approve" && UUID.test(e.targetId)).map((e) => [e.targetId, e.meta?.versionId]));
  for (const i of await db().invitation.findMany({ where: { id: { in: [...approved.keys()] }, status: "PUBLISHED", celebration: { deletedAt: null } }, select: { id: true, liveVersionId: true } })) if (i.liveVersionId !== approved.get(i.id)) out.outdated.push(i.id);
  for (const id of touched) if (!(await settlePublicState(id))) throw new Error(`The public files of celebration ${id} could not be brought into line; run the replay's sweeper step again.`);
  return out;
}
