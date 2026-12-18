// Audit log writer (IDs and codes only; never content). AuditLog is append-only for the app role.
import type { Tx } from "./db.ts";
import { db } from "./db.ts";

export type Actor = { type: "USER" | "ADMIN" | "SYSTEM"; id?: string | null };
export type AuditEntry = { action: string; targetType: string; targetId: string; meta?: Record<string, string | number | boolean | null> };

export async function audit(actor: Actor, e: AuditEntry, tx?: Tx) {
  await (tx ?? db()).auditLog.create({
    data: { actorType: actor.type, actorId: actor.id ?? null, action: e.action, targetType: e.targetType, targetId: e.targetId, meta: e.meta ?? undefined },
  });
}
