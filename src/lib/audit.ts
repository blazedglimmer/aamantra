// Audit log writer (IDs and codes only; never content). AuditLog is append-only for the app role.
import type { Tx } from "./db.ts";
import { db } from "./db.ts";
import { logAudit, logAuditCommitted } from "./logger.ts";

export type Actor = { type: "USER" | "ADMIN" | "SYSTEM"; id?: string | null };
export type AuditEntry = { action: string; targetType: string; targetId: string; meta?: Record<string, string | number | boolean | null> };

/** Changes that bring something back, or end its protection. The restore replay repeats them from the log
 *  only if the log also says that they were committed. */
export const BRINGS_BACK = ["celebration.restore", "publish.republish", "admin.takedown_lift", "admin.legal_hold_lift", "account.restore"] as const;

/** Returns the entry's ID. After committing one of BRINGS_BACK, pass it to auditCommitted(). */
export async function audit(actor: Actor, e: AuditEntry, tx?: Tx) {
  const row = await (tx ?? db()).auditLog.create({
    data: { actorType: actor.type, actorId: actor.id ?? null, action: e.action, targetType: e.targetType, targetId: e.targetId, meta: e.meta ?? undefined },
  });
  // Written before the surrounding transaction commits, so a rolled-back change can leave a line in the
  // log. That is the safe order for a deletion or takedown (it can never be missing); for the opposite,
  // see auditCommitted(). The table is the record; the log is the copy that survives losing the database.
  logAudit(row);
  return row.id;
}

/** Call after the transaction, never inside it. Without an ID (nothing was changed) it does nothing. */
export function auditCommitted(id: string | undefined) { if (id) logAuditCommitted(id); }
