// Audit log writer (IDs and codes only; never content). AuditLog is append-only for the app role.
import type { Tx } from "./db.ts";
import { db } from "./db.ts";
import { logAudit, logAuditCommitted } from "./logger.ts";

export type Actor = { type: "USER" | "ADMIN" | "SYSTEM"; id?: string | null };
export type AuditEntry = { action: string; targetType: string; targetId: string; meta?: Record<string, string | number | boolean | null> };

/** Changes that bring something back, or end its protection. The restore replay never repeats one of these
 *  on doubtful evidence. */
export const BRINGS_BACK = ["celebration.restore", "publish.republish", "admin.takedown_lift", "admin.legal_hold_lift", "account.restore"] as const;

const written = new WeakMap<object, string[]>();

/** A transaction that may call audit(). Its entries are confirmed in the log once it has committed: the
 *  entry's own line is written just before the commit, so a change that was rolled back also has one. */
export async function auditedTransaction<T>(fn: (tx: Tx) => Promise<T>, opts?: { timeout?: number; maxWait?: number }): Promise<T> {
  const ids: string[] = [];
  const r = await db().$transaction((tx) => { written.set(tx, ids); return fn(tx); }, opts);
  ids.forEach(logAuditCommitted);
  return r;
}

export async function audit(actor: Actor, e: AuditEntry, tx?: Tx) {
  const ids = tx && written.get(tx);
  if (tx && !ids) throw new Error("audit() needs auditedTransaction() or withCelebrationLock(), or the log would never confirm the entry");
  const row = await (tx ?? db()).auditLog.create({
    data: { actorType: actor.type, actorId: actor.id ?? null, action: e.action, targetType: e.targetType, targetId: e.targetId, meta: e.meta ?? undefined },
  });
  // The table is the record; the log is the copy that survives losing the database.
  logAudit(row);
  if (ids) ids.push(row.id); else logAuditCommitted(row.id);
}
