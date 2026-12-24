// Restore replay (D50, DATABASE-DESIGN §7): a database restored from a backup must not bring back what
// was deleted, taken down, held or taken offline after the backup was made. Before the restored
// database goes live, the audit events written since are applied to it in their original order.
//
// Events come from the old database's AuditLog if it can still be read, otherwise from the "audit" lines
// in the log drain. An event whose ID is already in the restored AuditLog is older than the backup, or was
// replayed by an earlier run, so a run can be repeated. Replayed events are added to the restored
// AuditLog with their original ID, time and actor. The run stops at the first failure, because later
// events may depend on the one that failed; fix the cause and run it again.
import "server-only";
import { Prisma } from "../../generated/prisma/client.ts";
import { db, type Tx } from "../../lib/db.ts";
import { LIMITS } from "../../lib/limits.ts";
import { applyDeletionRequest } from "../auth/account.ts";
import { dropExportsWithPhoto } from "../exports/service.ts";
import { applyTakedown, liftTakedown } from "../publishing/service.ts";
import { NO_REVIEW, settlePublicState, withCelebrationLock, type LockedCelebration } from "../publishing/lifecycle.ts";
import { purgeCelebration, purgeUser } from "./jobs.ts";

export type AuditEvent = { id: string; at: Date; actorType: string; actorId: string | null; action: string; targetType: string; targetId: string; meta: Record<string, unknown> | null };
export type ReplayResult = { events: number; known: number; applied: Record<string, number>; absent: number; recorded: number; kept: string[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts AuditLog rows as JSON, or raw log lines (other lines are ignored). */
export function parseAuditEvent(v: unknown): AuditEvent | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if ("event" in o && o.event !== "audit") return null;
  // A timestamp without a zone (PostgreSQL's row_to_json) is UTC.
  const at = o.at instanceof Date ? o.at : new Date(/(Z|[+-]\d\d:?\d\d)$/.test(String(o.at)) ? String(o.at) : `${String(o.at).replace(" ", "T")}Z`);
  if (typeof o.id !== "string" || !UUID.test(o.id) || Number.isNaN(at.getTime()) || typeof o.action !== "string" || typeof o.targetType !== "string" || typeof o.targetId !== "string") {
    throw new Error("An audit event is incomplete; it cannot be replayed safely."); // never skipped silently
  }
  return { id: o.id, at, actorType: String(o.actorType ?? "SYSTEM"), actorId: typeof o.actorId === "string" ? o.actorId : null, action: o.action, targetType: o.targetType, targetId: o.targetId, meta: o.meta && typeof o.meta === "object" ? (o.meta as Record<string, unknown>) : null };
}

const record = (tx: Tx, e: AuditEvent) => tx.auditLog.createMany({ data: [{ ...e, meta: (e.meta as Prisma.InputJsonValue) ?? undefined }], skipDuplicates: true });

type Outcome = "applied" | "absent" | "recorded" | "kept";
type Change = (tx: Tx, c: LockedCelebration, e: AuditEvent) => Promise<unknown>;

const holdFrom = (at: Date) => new Date(at.getTime() + LIMITS.legalHoldDays * 864e5);
const removePhoto = async (tx: Tx, id: string, data: Prisma.MediaAssetUpdateInput) => { await tx.person.updateMany({ where: { photoId: id }, data: { photoId: null } }); await tx.mediaAsset.update({ where: { id }, data }); };

// What each event does to the restored rows. Everything else (sign-ins, exports, submissions, approvals)
// is only recorded: content written after the backup is gone and cannot be rebuilt from IDs.
const CHANGES: Record<string, Change> = {
  "celebration.delete": async (tx, c, e) => {
    await tx.celebration.update({ where: { id: c.id }, data: { deletedAt: e.at } });
    if (c.invitation?.pendingVersionId) await tx.invitation.update({ where: { id: c.invitation.id }, data: NO_REVIEW });
  },
  "celebration.restore": (tx, c) => tx.celebration.update({ where: { id: c.id }, data: { deletedAt: null } }),
  "publish.unpublish": async (tx, c) => { if (c.invitation?.status === "PUBLISHED") await tx.invitation.update({ where: { id: c.invitation.id }, data: { status: "UNPUBLISHED" } }); },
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

async function replayOne(e: AuditEvent, touched: Set<string>): Promise<Outcome> {
  const only = async (o: Outcome) => { await db().$transaction((tx) => record(tx, e)); return o; };
  if (e.action === "purge.celebration") {
    const r = UUID.test(e.targetId) ? await purgeCelebration(e.targetId) : "gone";
    return r === "kept" ? "kept" : only(r === "purged" ? "applied" : "absent");
  }
  if (["purge.user", "account.delete_request", "account.restore"].includes(e.action)) {
    const u = await db().user.findUnique({ where: { id: e.targetId }, select: { id: true } });
    if (!u) return only("absent");
    if (e.action === "purge.user") return (await purgeUser(u.id)) === "kept" ? "kept" : only("applied");
    const owned = (await db().membership.findMany({ where: { userId: u.id, role: "OWNER" }, select: { celebrationId: true }, orderBy: { celebrationId: "asc" } })).map((m) => m.celebrationId);
    await db().$transaction(async (tx) => {
      if (e.action === "account.restore") await tx.user.update({ where: { id: u.id }, data: { deletionRequestedAt: null } });
      else await applyDeletionRequest(tx, u.id, e.at, owned);
      await record(tx, e);
    }, { timeout: 30_000 });
    owned.forEach((id) => touched.add(id));
    return "applied";
  }
  const change = CHANGES[e.action];
  if (!change) return only("recorded");
  const celebrationId = await celebrationOf(e);
  if (!celebrationId) return only("absent"); // created after the backup, or already purged
  await withCelebrationLock(celebrationId, async (tx, c) => { await change(tx, c, e); await record(tx, e); });
  if (e.action === "admin.media_hold") await dropExportsWithPhoto(celebrationId, e.targetId);
  touched.add(celebrationId);
  return "applied";
}

/** The events the restored database does not have yet, oldest first. */
async function missing(events: AuditEvent[]) {
  const unique = [...new Map(events.map((e) => [e.id, e])).values()].sort((a, b) => a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1));
  const known = new Set<string>();
  for (let i = 0; i < unique.length; i += 1000) for (const r of await db().auditLog.findMany({ where: { id: { in: unique.slice(i, i + 1000).map((e) => e.id) } }, select: { id: true } })) known.add(r.id);
  return { todo: unique.filter((e) => !known.has(e.id)), total: unique.length };
}

/** Counts what a run would do, by action, without changing anything. */
export async function previewReplay(events: AuditEvent[]) {
  const { todo, total } = await missing(events);
  const actions: Record<string, number> = {};
  for (const e of todo) actions[e.action] = (actions[e.action] ?? 0) + 1;
  return { events: total, known: total - todo.length, first: todo[0]?.at ?? null, last: todo.at(-1)?.at ?? null, actions };
}

export async function replayAudit(events: AuditEvent[]): Promise<ReplayResult> {
  const { todo, total } = await missing(events);
  const out: ReplayResult = { events: total, known: total - todo.length, applied: {}, absent: 0, recorded: 0, kept: [] };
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
    try { o = await replayOne(e, touched); } catch (err) { throw new Error(`Replay stopped at event ${e.id} (${e.action}). Nothing after it was applied.`, { cause: err }); }
    if (o === "applied") out.applied[e.action] = (out.applied[e.action] ?? 0) + 1;
    else if (o === "kept") out.kept.push(e.id);
    else out[o]++;
  }
  for (const id of touched) if (!(await settlePublicState(id))) throw new Error(`The public files of celebration ${id} could not be brought into line; run the replay's sweeper step again.`);
  return out;
}
