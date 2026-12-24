// Audit log writer (IDs and codes only; never content). AuditLog is append-only for the app role.
import type { Tx } from "./db.ts";
import { db } from "./db.ts";
import { logAudit } from "./logger.ts";

export type Actor = { type: "USER" | "ADMIN" | "SYSTEM"; id?: string | null };
export type AuditEntry = { action: string; targetType: string; targetId: string; meta?: Record<string, string | number | boolean | null> };

export async function audit(actor: Actor, e: AuditEntry, tx?: Tx) {
  const row = await (tx ?? db()).auditLog.create({
    data: { actorType: actor.type, actorId: actor.id ?? null, action: e.action, targetType: e.targetType, targetId: e.targetId, meta: e.meta ?? undefined },
  });
  // Written before the surrounding transaction commits, so a rolled-back change can leave a line in the
  // log. The table is the record; the log is the copy that survives losing the database.
  logAudit(row);
}
