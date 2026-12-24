// Object-level access control (no framework imports, so services stay testable under plain Node).
import "server-only";
import { db } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { requireConsent } from "./consent.ts";

// Object-level access control: the user must have accepted the current notices, hold a membership with one
// of the given roles, and the celebration must not be deleted (unless explicitly allowed for restore).
// Consent comes first, so that its answer is the same for every celebration ID.
export async function requireRole(userId: string, celebrationId: string, roles: ("OWNER" | "EDITOR" | "VIEWER")[] = ["OWNER"], opts: { allowDeleted?: boolean } = {}) {
  await requireConsent(userId);
  if (!/^[0-9a-f-]{36}$/i.test(celebrationId)) throw new AppError("NOT_FOUND", "Not found");
  const m = await db().membership.findUnique({ where: { celebrationId_userId: { celebrationId, userId } }, include: { celebration: { select: { deletedAt: true, legalHoldUntil: true } } } });
  // Same answer for "does not exist" and "not yours": never confirm another user's IDs.
  if (!m || !roles.includes(m.role)) throw new AppError("NOT_FOUND", "Not found");
  if (m.celebration.deletedAt && !opts.allowDeleted) throw new AppError("NOT_FOUND", "Not found");
  return m;
}
