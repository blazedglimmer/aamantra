// Publishing (K; D52): submit -> admin approval -> live. A version is an immutable IDoc snapshot.
// Guests only ever see an approved version. Slugs are never deleted; their hash is kept forever so a
// retired link answers "gone" and is never reissued (DATABASE-DESIGN §3).
import "server-only";
import { db, type Tx } from "../../lib/db.ts";
import { env, isLocal } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit } from "../../lib/audit.ts";
import { hmacHex, randomSuffix, signToken, verifyToken } from "../../lib/crypto.ts";
import { invalidate, tags } from "../../lib/cache-tags.ts";
import { sendEmail } from "../../lib/email/send.ts";
import { adminReviewNeeded, invitationApproved, invitationRejected, invitationRestored, invitationTakenDown, submissionReceived } from "../../lib/email/templates.ts";
import { captureError } from "../../lib/observability.ts";
import { requireRole } from "../auth/access.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { assembleIdoc, blockingIssues, completenessIssues, IDOC_SCHEMA, RENDERER_VERSION, type IDoc } from "../rendering/idoc.ts";
import { publishMediaCopies, withdrawMediaCopies } from "../media/service.ts";
import { enforce, POLICIES } from "../../lib/rate-limit.ts";

export const NOTICE_VERSION = "2027-01-draft"; // ⚖️ attestation wording is a draft pending counsel review

// ---- Share URL (PO decision #1 open: production share domain not chosen) -------------------------
// SHARE_BASE_URL is deliberately empty until the PO decides. Locally the app URL stands in and every
// QR made from it is labelled a local test code. Outside local, nothing that embeds the URL is made.
export function shareBase(): string | null {
  const cfg = env();
  if (cfg.SHARE_BASE_URL) return cfg.SHARE_BASE_URL.replace(/\/+$/, "");
  return isLocal() ? cfg.APP_URL.replace(/\/+$/, "") : null;
}
export const shareUrlFor = (slug: string) => { const b = shareBase(); return b ? `${b}/i/${slug}` : null; };
export const shareUrlIsProvisional = () => !env().SHARE_BASE_URL;

// ---- Slugs -------------------------------------------------------------------------------------------
export const slugHash = (slug: string) => hmacHex(env().SLUG_PEPPER, slug.toLowerCase());
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;

export function slugPrefix(raw: string) {
  return raw.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/g, "");
}

function defaultPrefix(idoc: IDoc) {
  const en = idoc.principals.map((p) => p.name.en ?? "").filter(Boolean).map((n) => n.split(/\s+/)[0]);
  return slugPrefix(en.join("-")) || "invite";
}

async function createActiveSlug(tx: Tx, invitationId: string, prefix: string) {
  for (let i = 0; i < 8; i++) {
    const slug = `${prefix}-${randomSuffix(6)}`;
    const h = slugHash(slug);
    if (await tx.slug.findUnique({ where: { slugHash: h }, select: { id: true } })) continue;
    return tx.slug.create({ data: { slug, slugHash: h, invitationId, status: "ACTIVE" } });
  }
  throw new AppError("CONFLICT", "Could not create a link. Please try again.");
}

// ---- Submit for review ---------------------------------------------------------------------------------
export async function submitForReview(userId: string, celebrationId: string, attest: { accepted: boolean }) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.publishUser, userId, "You have submitted a lot of changes in the last hour. Please try again later.");
  if (!attest.accepted) throw new AppError("INVALID", "Please confirm the publishing statement.");
  const c = await loadCelebration(celebrationId);
  if (c.legalHoldUntil && c.legalHoldUntil > new Date()) throw new AppError("FORBIDDEN", "This invitation cannot be published at the moment.");
  if (c.invitation?.status === "TAKEN_DOWN") throw new AppError("FORBIDDEN", "This invitation was taken offline and cannot be republished.");
  if (!c.designKey) throw new AppError("PRECONDITION", "Choose a design before publishing.");
  const src = toSource(c);
  const blocking = blockingIssues(completenessIssues(src));
  if (blocking.length) throw new AppError("PRECONDITION", "Some required details are missing.", { issues: blocking.length });
  const pendingMedia = c.media.filter((m) => !m.removedAt && (m.status === "UPLOADING" || m.status === "UPLOADED"));
  if (pendingMedia.length) throw new AppError("PRECONDITION", "Wait for your photos to finish processing.");
  const idoc = assembleIdoc(src, { shareUrl: null });
  const needsApproval = env().PUBLICATION_REQUIRES_APPROVAL;

  const result = await db().$transaction(async (tx) => {
    await tx.consentRecord.create({ data: { userId, purpose: "PUBLISH_ATTESTATION", noticeVersion: NOTICE_VERSION, granted: true, celebrationId } });
    const inv = c.invitation ?? (await tx.invitation.create({ data: { celebrationId } }));
    const last = await tx.invitationVersion.aggregate({ where: { invitationId: inv.id }, _max: { versionNo: true } });
    const version = await tx.invitationVersion.create({
      data: { invitationId: inv.id, versionNo: (last._max.versionNo ?? 0) + 1, idocSchema: IDOC_SCHEMA, idoc: idoc as never, designKey: idoc.design.key, rendererVersion: RENDERER_VERSION, mediaAssetIds: idoc.mediaAssetIds, publishedById: userId },
    });
    await tx.invitation.update({ where: { id: inv.id }, data: { pendingVersionId: version.id, reviewState: "PENDING", reviewReason: null } });
    await audit({ type: "USER", id: userId }, { action: "publish.submit", targetType: "Invitation", targetId: inv.id, meta: { versionNo: version.versionNo } }, tx);
    return { invitationId: inv.id, versionId: version.id };
  });

  if (!needsApproval) {
    // Local development only (env() refuses this setting elsewhere): self-approve.
    await approve({ type: "SYSTEM" }, result.invitationId);
    return { ...result, state: "LIVE" as const };
  }
  const mailFail = (e: unknown) => { captureError(e, { area: "email", op: "publish.submit" }); return null; };
  for (const to of env().ADMIN_EMAILS) await sendEmail(adminReviewNeeded(to, env().APP_URL, celebrationId), { key: `${result.versionId}:${to}` }).catch(mailFail);
  const me = await db().user.findUnique({ where: { id: userId }, select: { email: true } });
  if (me) await sendEmail(submissionReceived(me.email, `${env().APP_URL}/c/${celebrationId}/share`), { key: `${result.versionId}:${userId}` }).catch(mailFail);
  return { ...result, state: "PENDING" as const };
}

export async function withdrawSubmission(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  const inv = await db().invitation.findUnique({ where: { celebrationId } });
  if (!inv?.pendingVersionId) return;
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: inv.id }, data: { pendingVersionId: null, reviewState: "NONE" } });
    await audit({ type: "USER", id: userId }, { action: "publish.withdraw", targetType: "Invitation", targetId: inv.id }, tx);
  });
}

// ---- Admin decisions ------------------------------------------------------------------------------------
function lastEventDate(idoc: IDoc) {
  const ds = idoc.events.map((e) => e.date).filter((d): d is string => !!d).sort();
  return ds.length ? new Date(`${ds[ds.length - 1]}T00:00:00Z`) : null;
}

export async function approve(actor: { type: "ADMIN" | "SYSTEM"; id?: string }, invitationId: string) {
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, include: { pendingVersion: true, liveVersion: { select: { mediaAssetIds: true } }, celebration: { select: { id: true, deletedAt: true, memberships: { where: { role: "OWNER" }, select: { user: { select: { email: true } } } } } } } });
  if (!inv?.pendingVersion) throw new AppError("PRECONDITION", "There is nothing waiting for approval.");
  if (inv.status === "TAKEN_DOWN") throw new AppError("PRECONDITION", "This invitation was taken down.");
  if (inv.celebration.deletedAt) throw new AppError("PRECONDITION", "This celebration was deleted.");
  const v = inv.pendingVersion;
  const idoc = v.idoc as unknown as IDoc;
  await publishMediaCopies(v.mediaAssetIds);
  const last = lastEventDate(idoc);
  const now = new Date();
  const slug = await db().$transaction(async (tx) => {
    const cur = await tx.invitation.findUniqueOrThrow({ where: { id: invitationId } });
    if (cur.pendingVersionId !== v.id) throw new AppError("CONFLICT", "The submission changed while you were reviewing it.");
    await tx.invitation.update({
      where: { id: invitationId },
      data: {
        status: "PUBLISHED", liveVersionId: v.id, pendingVersionId: null, reviewState: "NONE", reviewReason: null, reviewedAt: now, reviewedById: actor.id ?? null,
        firstPublishedAt: cur.firstPublishedAt ?? now,
        availableUntil: last ? new Date(last.getTime() + LIMITS.availabilityYearsAfterLastEvent * 365.25 * 864e5) : null,
        keepsakeAt: last ? new Date(last.getTime() + LIMITS.keepsakeDaysAfterLastEvent * 864e5) : null,
        ogStatus: "PENDING",
      },
    });
    const active = await tx.slug.findFirst({ where: { invitationId, status: "ACTIVE" } });
    const s = active ?? (await createActiveSlug(tx, invitationId, defaultPrefix(idoc)));
    await audit({ type: actor.type, id: actor.id }, { action: "publish.approve", targetType: "Invitation", targetId: invitationId, meta: { versionId: v.id, versionNo: v.versionNo } }, tx);
    return s.slug!;
  });
  // Photos only in the previous live version lose their public copies.
  const dropped = (inv.liveVersion?.mediaAssetIds ?? []).filter((id) => !v.mediaAssetIds.includes(id));
  if (dropped.length) await withdrawMediaCopies(dropped);
  await invalidate(tags.invitation(invitationId), tags.slug(slug));
  const url = shareUrlFor(slug);
  if (actor.type === "ADMIN") for (const m of inv.celebration.memberships) {
    await sendEmail(invitationApproved(m.user.email, url ?? `${env().APP_URL}/c/${inv.celebration.id}/share`, `${env().APP_URL}/c/${inv.celebration.id}/share`), { key: `${v.id}:${m.user.email}` }).catch((e) => captureError(e, { area: "email", op: "publish.approve" }));
  }
  return { slug, versionId: v.id };
}

export async function reject(adminId: string, invitationId: string, reason: string) {
  const r = reason.trim().slice(0, 500);
  if (r.length < 5) throw new AppError("INVALID", "Give the creator a short reason.");
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, include: { celebration: { select: { id: true, memberships: { where: { role: "OWNER" }, select: { user: { select: { email: true } } } } } } } });
  if (!inv?.pendingVersionId) throw new AppError("PRECONDITION", "There is nothing waiting for approval.");
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: invitationId }, data: { pendingVersionId: null, reviewState: "REJECTED", reviewReason: r, reviewedAt: new Date(), reviewedById: adminId } });
    await audit({ type: "ADMIN", id: adminId }, { action: "publish.reject", targetType: "Invitation", targetId: invitationId }, tx);
  });
  for (const m of inv.celebration.memberships) await sendEmail(invitationRejected(m.user.email, r, `${env().APP_URL}/c/${inv.celebration.id}/edit/review`), { key: `${inv.pendingVersionId}:${m.user.email}` }).catch((e) => captureError(e, { area: "email", op: "publish.reject" }));
}

// ---- Owner controls ------------------------------------------------------------------------------------
async function ownedInvitation(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  const inv = await db().invitation.findUnique({ where: { celebrationId }, include: { slugs: { where: { status: "ACTIVE" } } } });
  if (!inv) throw new AppError("PRECONDITION", "This invitation has not been published.");
  return inv;
}

export async function unpublish(userId: string, celebrationId: string) {
  const inv = await ownedInvitation(userId, celebrationId);
  if (inv.status !== "PUBLISHED") return;
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: inv.id }, data: { status: "UNPUBLISHED" } });
    await audit({ type: "USER", id: userId }, { action: "publish.unpublish", targetType: "Invitation", targetId: inv.id }, tx);
  });
  const live = inv.liveVersionId ? await db().invitationVersion.findUnique({ where: { id: inv.liveVersionId }, select: { mediaAssetIds: true } }) : null;
  if (live) await withdrawMediaCopies(live.mediaAssetIds);
  await invalidate(tags.invitation(inv.id), ...inv.slugs.map((s) => tags.slug(s.slug!)));
}

// Re-opens the already-approved live version (no new content, so no new review).
export async function republish(userId: string, celebrationId: string) {
  const inv = await ownedInvitation(userId, celebrationId);
  await enforce(POLICIES.publishUser, userId);
  if (inv.status !== "UNPUBLISHED" || !inv.liveVersionId) throw new AppError("PRECONDITION", "There is no approved version to bring back.");
  const c = await db().celebration.findUniqueOrThrow({ where: { id: celebrationId }, select: { legalHoldUntil: true } });
  if (c.legalHoldUntil && c.legalHoldUntil > new Date()) throw new AppError("FORBIDDEN", "This invitation cannot be published at the moment.");
  const live = await db().invitationVersion.findUniqueOrThrow({ where: { id: inv.liveVersionId }, select: { mediaAssetIds: true } });
  await publishMediaCopies(live.mediaAssetIds);
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: inv.id }, data: { status: "PUBLISHED" } });
    await audit({ type: "USER", id: userId }, { action: "publish.republish", targetType: "Invitation", targetId: inv.id }, tx);
  });
  await invalidate(tags.invitation(inv.id), ...inv.slugs.map((s) => tags.slug(s.slug!)));
}

// Rollback = submit an earlier version's snapshot again; it goes through review like any change.
export async function resubmitVersion(userId: string, celebrationId: string, versionId: string) {
  const inv = await ownedInvitation(userId, celebrationId);
  await enforce(POLICIES.publishUser, userId);
  if (inv.status === "TAKEN_DOWN") throw new AppError("FORBIDDEN", "This invitation was taken offline.");
  const old = await db().invitationVersion.findFirst({ where: { id: versionId, invitationId: inv.id } });
  if (!old) throw new AppError("NOT_FOUND", "Not found");
  const res = await db().$transaction(async (tx) => {
    const last = await tx.invitationVersion.aggregate({ where: { invitationId: inv.id }, _max: { versionNo: true } });
    const v = await tx.invitationVersion.create({ data: { invitationId: inv.id, versionNo: (last._max.versionNo ?? 0) + 1, idocSchema: old.idocSchema, idoc: old.idoc as never, designKey: old.designKey, rendererVersion: RENDERER_VERSION, mediaAssetIds: old.mediaAssetIds, publishedById: userId } });
    await tx.invitation.update({ where: { id: inv.id }, data: { pendingVersionId: v.id, reviewState: "PENDING", reviewReason: null } });
    await audit({ type: "USER", id: userId }, { action: "publish.rollback_submit", targetType: "Invitation", targetId: inv.id, meta: { fromVersionNo: old.versionNo, versionNo: v.versionNo } }, tx);
    return v;
  });
  if (!env().PUBLICATION_REQUIRES_APPROVAL) await approve({ type: "SYSTEM" }, inv.id);
  return res.id;
}

export async function listVersions(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  const inv = await db().invitation.findUnique({ where: { celebrationId }, select: { id: true, liveVersionId: true, pendingVersionId: true } });
  if (!inv) return [];
  const vs = await db().invitationVersion.findMany({ where: { invitationId: inv.id }, orderBy: { versionNo: "desc" }, select: { id: true, versionNo: true, createdAt: true, designKey: true } });
  return vs.map((v) => ({ ...v, live: v.id === inv.liveVersionId, pending: v.id === inv.pendingVersionId }));
}

// Changing the link: the old slug keeps redirecting to the new one (status REDIRECT).
export async function changeSlug(userId: string, celebrationId: string, wanted: string) {
  const inv = await ownedInvitation(userId, celebrationId);
  await enforce(POLICIES.publishUser, userId);
  const prefix = slugPrefix(wanted);
  if (!prefix || prefix.length < 2) throw new AppError("INVALID", "Use at least two letters or numbers.");
  const count = await db().slug.count({ where: { invitationId: inv.id } });
  if (count >= 5) throw new AppError("RATE_LIMITED", "This link has been changed too many times.");
  const s = await db().$transaction(async (tx) => {
    await tx.slug.updateMany({ where: { invitationId: inv.id, status: "ACTIVE" }, data: { status: "REDIRECT" } });
    const n = await createActiveSlug(tx, inv.id, prefix);
    await audit({ type: "USER", id: userId }, { action: "slug.change", targetType: "Invitation", targetId: inv.id }, tx);
    return n;
  });
  await invalidate(tags.invitation(inv.id), ...inv.slugs.map((x) => tags.slug(x.slug!)));
  return s.slug!;
}

// ---- Takedown (admin) ------------------------------------------------------------------------------------
export async function takeDown(adminId: string, invitationId: string, reason: string, opts: { legalHold?: boolean } = {}) {
  const r = reason.trim().slice(0, 500);
  if (r.length < 5) throw new AppError("INVALID", "Record a reason.");
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, include: { slugs: true, versions: { select: { mediaAssetIds: true } }, celebration: { select: { id: true, memberships: { where: { role: "OWNER" }, select: { user: { select: { email: true } } } } } } } });
  if (!inv) throw new AppError("NOT_FOUND", "Not found");
  const takenDownAt = new Date();
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: invitationId }, data: { status: "TAKEN_DOWN", takenDownAt, takedownReason: r, pendingVersionId: null, reviewState: "NONE" } });
    if (opts.legalHold) await tx.celebration.update({ where: { id: inv.celebration.id }, data: { legalHoldUntil: new Date(Date.now() + LIMITS.legalHoldDays * 864e5) } });
    await audit({ type: "ADMIN", id: adminId }, { action: opts.legalHold ? "admin.takedown_hold" : "admin.takedown", targetType: "Invitation", targetId: invitationId }, tx);
  });
  await withdrawMediaCopies([...new Set(inv.versions.flatMap((v) => v.mediaAssetIds))], { exceptLiveVersions: false });
  await invalidate(tags.invitation(invitationId), ...inv.slugs.filter((s) => s.slug).map((s) => tags.slug(s.slug!)));
  for (const m of inv.celebration.memberships) await sendEmail(invitationTakenDown(m.user.email, "It was reported and reviewed by our team."), { key: `${invitationId}:${takenDownAt.getTime()}:${m.user.email}` }).catch((e) => captureError(e, { area: "email", op: "admin.takedown" }));
}

export async function restoreFromTakedown(adminId: string, invitationId: string) {
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, include: { slugs: true, celebration: { select: { id: true, memberships: { where: { role: "OWNER" }, select: { user: { select: { email: true } } } } } } } });
  if (!inv || inv.status !== "TAKEN_DOWN") throw new AppError("PRECONDITION", "This invitation is not taken down.");
  await db().$transaction(async (tx) => {
    await tx.invitation.update({ where: { id: invitationId }, data: { status: "UNPUBLISHED", takenDownAt: null, takedownReason: null } });
    await audit({ type: "ADMIN", id: adminId }, { action: "admin.takedown_lift", targetType: "Invitation", targetId: invitationId }, tx);
  });
  await invalidate(tags.invitation(invitationId), ...inv.slugs.filter((s) => s.slug).map((s) => tags.slug(s.slug!)));
  for (const m of inv.celebration.memberships) await sendEmail(invitationRestored(m.user.email, `${env().APP_URL}/c/${inv.celebration.id}/share`), { key: `${invitationId}:${inv.takenDownAt?.getTime() ?? 0}:${m.user.email}` }).catch((e) => captureError(e, { area: "email", op: "admin.takedown_lift" }));
}

// ---- Guest resolution (uncached core; the route wraps it in `use cache`) ---------------------------------
export type GuestState =
  | { kind: "live"; invitationId: string; slug: string; idoc: IDoc; versionId: string; media: Record<string, Record<string, string>> }
  | { kind: "redirect"; to: string }
  | { kind: "not-found" } | { kind: "not-yet" } | { kind: "unpublished" } | { kind: "removed" } | { kind: "expired" } | { kind: "gone" };

export async function resolveGuest(rawSlug: string): Promise<GuestState> {
  const slug = rawSlug.toLowerCase();
  if (!SLUG_RE.test(slug)) return { kind: "not-found" };
  const s = await db().slug.findUnique({ where: { slugHash: slugHash(slug) }, include: { invitation: { include: { liveVersion: true, slugs: { where: { status: "ACTIVE" } }, celebration: { select: { deletedAt: true, legalHoldUntil: true } } } } } });
  if (!s) return { kind: "not-found" };
  if (s.status === "RETIRED" || !s.invitation) return { kind: "gone" };
  const inv = s.invitation;
  if (s.status === "REDIRECT") return inv.slugs[0]?.slug ? { kind: "redirect", to: inv.slugs[0].slug } : { kind: "gone" };
  if (inv.status === "TAKEN_DOWN") return { kind: "removed" };
  if (inv.celebration.deletedAt) return { kind: "gone" };
  if (inv.status === "DRAFT" || !inv.liveVersion) return { kind: "not-yet" };
  if (inv.status === "UNPUBLISHED") return { kind: "unpublished" };
  if (inv.availableUntil && inv.availableUntil < new Date()) return { kind: "expired" };
  const media = await db().mediaAsset.findMany({ where: { id: { in: inv.liveVersion.mediaAssetIds } }, select: { id: true, publicVariants: true } });
  return {
    kind: "live", invitationId: inv.id, slug, versionId: inv.liveVersion.id, idoc: inv.liveVersion.idoc as unknown as IDoc,
    media: Object.fromEntries(media.filter((m) => m.publicVariants).map((m) => [m.id, m.publicVariants as Record<string, string>])),
  };
}

// ---- Family review link (read-only draft preview; revocable) ---------------------------------------------
export async function createReviewLink(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.reviewLinkUser, userId);
  const inv = await db().invitation.upsert({ where: { celebrationId }, create: { celebrationId }, update: {} });
  await audit({ type: "USER", id: userId }, { action: "review_link.create", targetType: "Invitation", targetId: inv.id });
  const token = signToken(env().REVIEW_LINK_KEY, { c: celebrationId, v: inv.reviewTokenVersion, exp: Date.now() + LIMITS.reviewLinkDays * 864e5 });
  return `${env().APP_URL}/review/${token}`;
}

export async function revokeReviewLinks(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  const inv = await db().invitation.update({ where: { celebrationId }, data: { reviewTokenVersion: { increment: 1 } } });
  await audit({ type: "USER", id: userId }, { action: "review_link.revoke", targetType: "Invitation", targetId: inv.id });
}

export async function resolveReviewToken(token: string) {
  const p = verifyToken<{ c: string; v: number; exp: number }>(env().REVIEW_LINK_KEY, token);
  if (!p || typeof p.c !== "string") return null;
  const inv = await db().invitation.findUnique({ where: { celebrationId: p.c }, select: { reviewTokenVersion: true, celebration: { select: { deletedAt: true } } } });
  if (!inv || inv.reviewTokenVersion !== p.v || inv.celebration.deletedAt) return null;
  return p.c;
}

// ---- Guest statistics (aggregate counters only; no per-guest data) ----------------------------------------
export async function recordStat(invitationId: string, field: "views" | "sessions" | "shares" | "downloads", firstOfSession = false) {
  const day = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  const inc = { [field]: { increment: 1 }, ...(field === "views" && firstOfSession ? { sessions: { increment: 1 } } : {}) };
  await db().dailyInvitationStats.upsert({
    where: { invitationId_day: { invitationId, day } },
    create: { invitationId, day, [field]: 1, ...(field === "views" && firstOfSession ? { sessions: 1 } : {}) },
    update: inc,
  });
}
