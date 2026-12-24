// Admin and moderation (M). Every function is called after requireAdmin() (TOTP step-up) by the
// action layer; each mutation is audited. Admins see invitation content only through this module.
import "server-only";
import { db } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { audit, auditedTransaction } from "../../lib/audit.ts";
import { LIMITS } from "../../lib/limits.ts";
import { requireEnrolledAdmin } from "../auth/setup.ts";
import { slugHash, SLUG_RE } from "../publishing/service.ts";
import { dropExportsWithPhoto } from "../exports/service.ts";
import { captureError } from "../../lib/observability.ts";
import { settlePublicState, withCelebrationLock } from "../publishing/lifecycle.ts";
import type { IDoc } from "../rendering/idoc.ts";

export async function reviewQueue() {
  const rows = await db().invitation.findMany({
    where: { reviewState: "PENDING" },
    orderBy: { updatedAt: "asc" },
    select: { id: true, celebrationId: true, updatedAt: true, firstPublishedAt: true, pendingVersion: { select: { id: true, versionNo: true, createdAt: true, mediaAssetIds: true, designKey: true } } },
  });
  return rows;
}

export async function reviewItem(invitationId: string) {
  const inv = await db().invitation.findUnique({
    where: { id: invitationId },
    include: { pendingVersion: true, liveVersion: { select: { id: true, versionNo: true, idoc: true } }, slugs: { where: { status: "ACTIVE" } }, reports: { where: { status: "OPEN" }, select: { id: true } } },
  });
  if (!inv) throw new AppError("NOT_FOUND", "Not found");
  return { ...inv, pendingIdoc: (inv.pendingVersion?.idoc ?? null) as unknown as IDoc | null, liveIdoc: (inv.liveVersion?.idoc ?? null) as unknown as IDoc | null };
}

// Lookup by link or ID (never by guest data; there is none).
export async function lookup(q: string) {
  const s = q.trim().toLowerCase().replace(/^.*\/i\//, "").replace(/[/?#].*$/, "");
  if (/^[0-9a-f-]{36}$/.test(s)) {
    const inv = await db().invitation.findFirst({ where: { OR: [{ id: s }, { celebrationId: s }] }, select: { id: true } });
    return inv?.id ?? null;
  }
  if (!SLUG_RE.test(s)) return null;
  const slug = await db().slug.findUnique({ where: { slugHash: slugHash(s) }, select: { invitationId: true } });
  return slug?.invitationId ?? null;
}

export async function holdMedia(adminId: string, assetId: string, reason: string) {
  await requireEnrolledAdmin(adminId);
  const a = /^[0-9a-f-]{36}$/i.test(assetId) ? await db().mediaAsset.findUnique({ where: { id: assetId }, select: { celebrationId: true } }) : null;
  if (!a) throw new AppError("NOT_FOUND", "Not found");
  await auditedTransaction(async (tx) => {
    await tx.mediaAsset.update({ where: { id: assetId }, data: { status: "HELD", failureCode: reason.slice(0, 60) } });
    await audit({ type: "ADMIN", id: adminId }, { action: "admin.media_hold", targetType: "MediaAsset", targetId: assetId }, tx);
  });
  let exportsRemoved = true;
  try { await dropExportsWithPhoto(a.celebrationId, assetId); } catch (e) { exportsRemoved = false; captureError(e, { area: "storage", op: "media-hold" }); }
  return { filesRemoved: (await settlePublicState(a.celebrationId)) && exportsRemoved };
}

export async function setLegalHold(adminId: string, celebrationId: string, on: boolean) {
  await requireEnrolledAdmin(adminId);
  if (!/^[0-9a-f-]{36}$/i.test(celebrationId)) throw new AppError("NOT_FOUND", "Not found");
  await withCelebrationLock(celebrationId, async (tx, c) => {
    // Without its hold, taken-down content would be purged by the next nightly run.
    if (!on && c.invitation?.status === "TAKEN_DOWN") throw new AppError("PRECONDITION", "Taken-down content stays on hold. Lift the takedown instead.");
    const until = new Date(Date.now() + LIMITS.legalHoldDays * 864e5);
    await tx.celebration.update({ where: { id: celebrationId }, data: { legalHoldUntil: !on ? null : c.legalHoldUntil && c.legalHoldUntil > until ? c.legalHoldUntil : until } });
    await audit({ type: "ADMIN", id: adminId }, { action: on ? "admin.legal_hold" : "admin.legal_hold_lift", targetType: "Celebration", targetId: celebrationId }, tx);
  });
}

// ---- Abuse reports ------------------------------------------------------------------------------------
export const REPORT_CATEGORIES = ["impersonation", "private-information", "harassment", "spam-or-scam", "copyright", "other"] as const;

export async function createReport(rawSlug: string, input: { category: string; details?: string; email?: string }) {
  const slug = rawSlug.toLowerCase();
  if (!SLUG_RE.test(slug)) throw new AppError("NOT_FOUND", "Not found");
  if (!(REPORT_CATEGORIES as readonly string[]).includes(input.category)) throw new AppError("INVALID", "Choose a reason.");
  const details = input.details?.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, 1000) || null;
  const email = input.email?.trim().toLowerCase() || null;
  if (email && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) throw new AppError("INVALID", "Check the email address.");
  const h = slugHash(slug);
  const s = await db().slug.findUnique({ where: { slugHash: h }, select: { invitationId: true } });
  const r = await db().abuseReport.create({ data: { invitationId: s?.invitationId ?? null, slugHash: h, category: input.category, details, reporterEmail: email } });
  await audit({ type: "SYSTEM" }, { action: "report.create", targetType: "AbuseReport", targetId: r.id, meta: { category: input.category } });
  return r.id;
}

export async function listReports(status: "OPEN" | "ACTIONED" | "DISMISSED" = "OPEN") {
  return db().abuseReport.findMany({ where: { status }, orderBy: { createdAt: "asc" }, take: 200, select: { id: true, invitationId: true, category: true, details: true, reporterEmail: true, status: true, createdAt: true } });
}

export async function resolveReport(adminId: string, reportId: string, outcome: "ACTIONED" | "DISMISSED") {
  await requireEnrolledAdmin(adminId);
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) throw new AppError("NOT_FOUND", "Not found");
  await auditedTransaction(async (tx) => {
    const r = await tx.abuseReport.updateMany({ where: { id: reportId, status: "OPEN" }, data: { status: outcome, resolvedAt: new Date(), resolvedById: adminId } });
    if (r.count !== 1) throw new AppError("CONFLICT", "This report has already been handled.");
    await audit({ type: "ADMIN", id: adminId }, { action: `report.${outcome.toLowerCase()}`, targetType: "AbuseReport", targetId: reportId }, tx);
  });
}

export async function recentAudit(filter: { targetId?: string; action?: string } = {}) {
  return db().auditLog.findMany({ where: { ...(filter.targetId ? { targetId: filter.targetId } : {}), ...(filter.action ? { action: { startsWith: filter.action } } : {}) }, orderBy: { at: "desc" }, take: 200 });
}

export async function overview() {
  const [pending, openReports, live, users, held] = await Promise.all([
    db().invitation.count({ where: { reviewState: "PENDING" } }),
    db().abuseReport.count({ where: { status: "OPEN" } }),
    db().invitation.count({ where: { status: "PUBLISHED" } }),
    db().user.count(),
    db().mediaAsset.count({ where: { status: "HELD" } }),
  ]);
  return { pending, openReports, live, users, held };
}
