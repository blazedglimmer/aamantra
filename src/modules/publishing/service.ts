// Publishing (K; D52): submit -> admin approval -> live. A version is an immutable IDoc snapshot.
// Guests only ever see an approved version. Slugs are never deleted; their hash is kept forever so a
// retired link answers "gone" and is never reissued (DATABASE-DESIGN §3).
import "server-only";
import { db, type Tx } from "../../lib/db.ts";
import { env, isLocal } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit, auditedTransaction } from "../../lib/audit.ts";
import { hmacHex, randomSuffix, signToken, verifyToken } from "../../lib/crypto.ts";
import { sendEmail } from "../../lib/email/send.ts";
import { adminReviewNeeded, invitationApproved, invitationRejected, invitationRestored, invitationTakenDown, submissionReceived } from "../../lib/email/templates.ts";
import { captureError } from "../../lib/observability.ts";
import { requireRole } from "../auth/access.ts";
import { requireEnrolledAdmin } from "../auth/setup.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { assembleIdoc, blockingIssues, completenessIssues, IDOC_SCHEMA, RENDERER_VERSION, type IDoc } from "../rendering/idoc.ts";
import { lockCelebration, NO_REVIEW, onHold, ownerEmails, preparePublicPhotos, settlePublicState, withCelebrationLock, type LockedCelebration } from "./lifecycle.ts";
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
const HELD_MSG = "This invitation cannot be published at the moment.";

function assertMayPublish(c: LockedCelebration) {
  if (c.deletedAt) throw new AppError("NOT_FOUND", "Not found");
  if (c.invitation?.status === "TAKEN_DOWN") throw new AppError("FORBIDDEN", "This invitation was taken offline and cannot be republished.");
  if (onHold(c)) throw new AppError("FORBIDDEN", HELD_MSG);
}

type Snapshot = { idocSchema: number; idoc: IDoc; mediaAssetIds: string[] };

// Stores an immutable snapshot and puts it in the review queue, replacing any submission still waiting.
async function queueVersion(tx: Tx, userId: string, c: LockedCelebration, snap: Snapshot, action: string, meta: Record<string, number> = {}) {
  await tx.consentRecord.create({ data: { userId, purpose: "PUBLISH_ATTESTATION", noticeVersion: NOTICE_VERSION, granted: true, celebrationId: c.id } });
  const inv = c.invitation ?? (await tx.invitation.create({ data: { celebrationId: c.id } }));
  const last = await tx.invitationVersion.aggregate({ where: { invitationId: inv.id }, _max: { versionNo: true } });
  const version = await tx.invitationVersion.create({
    data: { invitationId: inv.id, versionNo: (last._max.versionNo ?? 0) + 1, idocSchema: snap.idocSchema, idoc: snap.idoc as never, designKey: snap.idoc.design.key, rendererVersion: RENDERER_VERSION, mediaAssetIds: snap.mediaAssetIds, publishedById: userId },
  });
  await tx.invitation.update({ where: { id: inv.id }, data: { pendingVersionId: version.id, reviewState: "PENDING", reviewReason: null } });
  await audit({ type: "USER", id: userId }, { action, targetType: "Invitation", targetId: inv.id, meta: { ...meta, versionNo: version.versionNo } }, tx);
  return { invitationId: inv.id, versionId: version.id };
}

// Approves at once where review is switched off (local only; env() refuses that elsewhere), otherwise
// tells the reviewers and the creator.
async function afterSubmit(userId: string, celebrationId: string, r: { invitationId: string; versionId: string }) {
  if (!env().PUBLICATION_REQUIRES_APPROVAL) {
    await approve({ type: "SYSTEM" }, r.invitationId, r.versionId);
    return { ...r, state: "LIVE" as const };
  }
  const mailFail = (e: unknown) => { captureError(e, { area: "email", op: "publish.submit" }); return null; };
  for (const to of env().ADMIN_EMAILS) await sendEmail(adminReviewNeeded(to, env().APP_URL, celebrationId), { key: `${r.versionId}:${to}` }).catch(mailFail);
  const me = await db().user.findUnique({ where: { id: userId }, select: { email: true } });
  if (me) await sendEmail(submissionReceived(me.email, `${env().APP_URL}/c/${celebrationId}/share`), { key: `${r.versionId}:${userId}` }).catch(mailFail);
  return { ...r, state: "PENDING" as const };
}

const assertAttested = (a: { accepted: boolean }) => { if (!a?.accepted) throw new AppError("INVALID", "Please confirm the publishing statement."); };

export async function submitForReview(userId: string, celebrationId: string, attest: { accepted: boolean }) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.publishUser, userId, "You have submitted a lot of changes in the last hour. Please try again later.");
  assertAttested(attest);
  const result = await withCelebrationLock(celebrationId, async (tx, locked) => {
    assertMayPublish(locked);
    // Read under the lock: section saves update the same row, so the snapshot is one consistent draft.
    const c = await loadCelebration(celebrationId, tx);
    if (!c.designKey) throw new AppError("PRECONDITION", "Choose a design before publishing.");
    const src = toSource(c);
    const blocking = blockingIssues(completenessIssues(src));
    if (blocking.length) throw new AppError("PRECONDITION", "Some required details are missing.", { issues: blocking.length });
    if (c.media.some((m) => m.status === "UPLOADING" || m.status === "UPLOADED")) throw new AppError("PRECONDITION", "Wait for your photos to finish processing.");
    const idoc = assembleIdoc(src, { shareUrl: null });
    return queueVersion(tx, userId, locked, { idocSchema: IDOC_SCHEMA, idoc, mediaAssetIds: idoc.mediaAssetIds }, "publish.submit");
  });
  return afterSubmit(userId, celebrationId, result);
}

export async function withdrawSubmission(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await withCelebrationLock(celebrationId, async (tx, c) => {
    if (!c.invitation?.pendingVersionId) return;
    await tx.invitation.update({ where: { id: c.invitation.id }, data: NO_REVIEW });
    await audit({ type: "USER", id: userId }, { action: "publish.withdraw", targetType: "Invitation", targetId: c.invitation.id }, tx);
  });
}

// ---- Admin decisions ------------------------------------------------------------------------------------
function lastEventDate(idoc: IDoc) {
  const ds = idoc.events.map((e) => e.date).filter((d): d is string => !!d).sort();
  return ds.length ? new Date(`${ds[ds.length - 1]}T00:00:00Z`) : null;
}

const celebrationOf = async (invitationId: string) => {
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, select: { celebrationId: true } });
  if (!inv) throw new AppError("NOT_FOUND", "Not found");
  return inv.celebrationId;
};

// A decision applies to the version the reviewer looked at, never to a newer one that replaced it.
function assertReviewed(c: LockedCelebration, versionId: string) {
  const inv = c.invitation;
  if (inv?.status === "TAKEN_DOWN") throw new AppError("PRECONDITION", "This invitation was taken down.");
  if (c.deletedAt || c.memberships.some((m) => m.user.deletionRequestedAt)) throw new AppError("PRECONDITION", "The owner has deleted this invitation.");
  if (!inv?.pendingVersionId) throw new AppError("PRECONDITION", "There is nothing waiting for approval. Someone may have handled it already.");
  if (inv.pendingVersionId !== versionId) throw new AppError("CONFLICT", "The creator submitted a newer version while you were reviewing. Reload to see it.");
  return inv;
}

export async function approve(actor: { type: "ADMIN" | "SYSTEM"; id?: string }, invitationId: string, versionId: string) {
  // SYSTEM is afterSubmit() with review switched off, which env() refuses outside local development.
  if (actor.type === "ADMIN") await requireEnrolledAdmin(actor.id ?? "");
  else if (env().PUBLICATION_REQUIRES_APPROVAL) throw new AppError("FORBIDDEN", "An admin has to approve this.");
  const celebrationId = await celebrationOf(invitationId);
  const v = await db().invitationVersion.findFirst({ where: { id: versionId, invitationId } });
  if (!v) throw new AppError("NOT_FOUND", "Not found");
  const idoc = v.idoc as unknown as IDoc;
  await preparePublicPhotos(celebrationId, v.mediaAssetIds);
  const last = lastEventDate(idoc);
  const now = new Date();
  let done: { slug: string; emails: string[] };
  try {
    done = await withCelebrationLock(celebrationId, async (tx, c) => {
      const cur = assertReviewed(c, versionId);
      if (onHold(c)) throw new AppError("PRECONDITION", "This celebration is on legal hold.");
      await tx.invitation.update({
        where: { id: invitationId },
        data: {
          status: "PUBLISHED", liveVersionId: v.id, ...NO_REVIEW, reviewReason: null, reviewedAt: now, reviewedById: actor.id ?? null,
          firstPublishedAt: cur.firstPublishedAt ?? now,
          availableUntil: last ? new Date(last.getTime() + LIMITS.availabilityYearsAfterLastEvent * 365.25 * 864e5) : null,
          keepsakeAt: last ? new Date(last.getTime() + LIMITS.keepsakeDaysAfterLastEvent * 864e5) : null,
          ogStatus: "PENDING",
        },
      });
      const slug = cur.slugs[0]?.slug ?? (await createActiveSlug(tx, invitationId, defaultPrefix(idoc))).slug!;
      await expireSupersededDownloads(tx, invitationId, v.id);
      await audit({ type: actor.type, id: actor.id }, { action: "publish.approve", targetType: "Invitation", targetId: invitationId, meta: { versionId: v.id, versionNo: v.versionNo } }, tx);
      return { slug, emails: ownerEmails(c) };
    });
  } catch (e) {
    await settlePublicState(celebrationId); // photos copied for a version that did not go live
    throw e;
  }
  await settlePublicState(celebrationId);
  const url = shareUrlFor(done.slug);
  const sharePage = `${env().APP_URL}/c/${celebrationId}/share`;
  if (actor.type === "ADMIN") for (const to of done.emails) {
    await sendEmail(invitationApproved(to, url ?? sharePage, sharePage), { key: `${v.id}:${to}` }).catch((e) => captureError(e, { area: "email", op: "publish.approve" }));
  }
  return { slug: done.slug, versionId: v.id };
}

// Download files of versions that are no longer live expire 90 days after they are replaced.
async function expireSupersededDownloads(tx: Tx, invitationId: string, liveVersionId: string) {
  const until = new Date(Date.now() + LIMITS.downloadExportTtlDays * 864e5);
  await tx.exportArtifact.updateMany({ where: { kind: { not: "OG" }, versionId: { not: liveVersionId }, version: { invitationId }, OR: [{ expiresAt: null }, { expiresAt: { gt: until } }] }, data: { expiresAt: until } });
}

export async function reject(adminId: string, invitationId: string, versionId: string, reason: string) {
  await requireEnrolledAdmin(adminId);
  const r = reason.trim().slice(0, 500);
  if (r.length < 5) throw new AppError("INVALID", "Give the creator a short reason.");
  const celebrationId = await celebrationOf(invitationId);
  const emails = await withCelebrationLock(celebrationId, async (tx, c) => {
    assertReviewed(c, versionId);
    await tx.invitation.update({ where: { id: invitationId }, data: { pendingVersionId: null, reviewState: "REJECTED", reviewReason: r, reviewedAt: new Date(), reviewedById: adminId } });
    await audit({ type: "ADMIN", id: adminId }, { action: "publish.reject", targetType: "Invitation", targetId: invitationId, meta: { versionId } }, tx);
    return ownerEmails(c);
  });
  for (const to of emails) await sendEmail(invitationRejected(to, r, `${env().APP_URL}/c/${celebrationId}/edit/review`), { key: `${versionId}:${to}` }).catch((e) => captureError(e, { area: "email", op: "publish.reject" }));
}

// ---- Owner controls ------------------------------------------------------------------------------------
const published = (c: LockedCelebration) => {
  if (!c.invitation) throw new AppError("PRECONDITION", "This invitation has not been published.");
  return c.invitation;
};

export async function unpublish(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await withCelebrationLock(celebrationId, async (tx, c) => {
    const inv = published(c);
    if (inv.status !== "PUBLISHED") return;
    await tx.invitation.update({ where: { id: inv.id }, data: { status: "UNPUBLISHED" } });
    await audit({ type: "USER", id: userId }, { action: "publish.unpublish", targetType: "Invitation", targetId: inv.id }, tx);
  });
  await settlePublicState(celebrationId);
}

// Re-opens the already-approved live version (no new content, so no new review).
export async function republish(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.publishUser, userId);
  const check = (c: LockedCelebration) => {
    assertMayPublish(c);
    const inv = published(c);
    if (inv.status !== "UNPUBLISHED" || !inv.liveVersionId) throw new AppError("PRECONDITION", "There is no approved version to bring back.");
    return inv;
  };
  const live = await withCelebrationLock(celebrationId, async (tx, c) => tx.invitationVersion.findUniqueOrThrow({ where: { id: check(c).liveVersionId! }, select: { mediaAssetIds: true } }));
  await preparePublicPhotos(celebrationId, live.mediaAssetIds);
  let done: { invitationId: string };
  try {
    done = await withCelebrationLock(celebrationId, async (tx, c) => {
      const inv = check(c);
      await tx.invitation.update({ where: { id: inv.id }, data: { status: "PUBLISHED" } });
      await audit({ type: "USER", id: userId }, { action: "publish.republish", targetType: "Invitation", targetId: inv.id }, tx);
      return { invitationId: inv.id };
    });
  } catch (e) { await settlePublicState(celebrationId); throw e; }
  await settlePublicState(celebrationId);
  return done;
}

// Rollback = submit an earlier version's snapshot again; it goes through review like any change, with
// the same statement from the owner.
export async function resubmitVersion(userId: string, celebrationId: string, versionId: string, attest: { accepted: boolean }) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.publishUser, userId);
  assertAttested(attest);
  const r = await withCelebrationLock(celebrationId, async (tx, c) => {
    assertMayPublish(c);
    const inv = published(c);
    const old = /^[0-9a-f-]{36}$/i.test(versionId) ? await tx.invitationVersion.findFirst({ where: { id: versionId, invitationId: inv.id } }) : null;
    if (!old) throw new AppError("NOT_FOUND", "Not found");
    const ready = await tx.mediaAsset.count({ where: { id: { in: old.mediaAssetIds }, celebrationId, status: "READY" } });
    if (ready !== old.mediaAssetIds.length) throw new AppError("PRECONDITION", "A photo in that version is no longer available, so it can't be brought back.");
    return queueVersion(tx, userId, c, { idocSchema: old.idocSchema, idoc: old.idoc as unknown as IDoc, mediaAssetIds: old.mediaAssetIds }, "publish.rollback_submit", { fromVersionNo: old.versionNo });
  });
  await afterSubmit(userId, celebrationId, r);
  return r.versionId;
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
  await requireRole(userId, celebrationId, ["OWNER"]);
  await enforce(POLICIES.publishUser, userId);
  const prefix = slugPrefix(wanted);
  if (!prefix || prefix.length < 2) throw new AppError("INVALID", "Use at least two letters or numbers.");
  const s = await withCelebrationLock(celebrationId, async (tx, c) => {
    assertMayPublish(c);
    const inv = published(c);
    if (inv.status === "DRAFT") throw new AppError("PRECONDITION", "This invitation has not been published.");
    if ((await tx.slug.count({ where: { invitationId: inv.id } })) >= 5) throw new AppError("RATE_LIMITED", "This link has been changed too many times.");
    await tx.slug.updateMany({ where: { invitationId: inv.id, status: "ACTIVE" }, data: { status: "REDIRECT" } });
    const n = await createActiveSlug(tx, inv.id, prefix);
    // The hash, never the link (it contains names): enough for a restore replay to recognise the new link.
    await audit({ type: "USER", id: userId }, { action: "slug.change", targetType: "Invitation", targetId: inv.id, meta: { slugHash: n.slugHash } }, tx);
    return n;
  });
  await settlePublicState(celebrationId);
  return s.slug!;
}

/**
 * Restore replay of a link change: the old link may only redirect again, as it did before the loss.
 * `known` is the new link if the old database could still be read. Otherwise only its hash is known, so
 * the invitation gets a fresh link, and the lost one is kept as a redirect to it: links that the family
 * has already shared keep working. Returns "relinked" then, because the owner sees a new link.
 */
export async function replaySlugChange(tx: Tx, c: LockedCelebration, e: { id: string; slugHash: string | null; known: string | null }): Promise<"exact" | "relinked" | "none"> {
  const inv = c.invitation;
  if (!inv?.slugs.length) return "none"; // its first approval came after the backup, so there is no link to replace
  if (e.known && slugHash(e.known) !== e.slugHash) throw new Error("SLUG_PEPPER is not the one the links were made with");
  await tx.slug.updateMany({ where: { invitationId: inv.id, status: "ACTIVE" }, data: { status: "REDIRECT" } });
  if (e.known && e.slugHash) { await tx.slug.create({ data: { slug: e.known, slugHash: e.slugHash, invitationId: inv.id, status: "ACTIVE" } }); return "exact"; }
  await createActiveSlug(tx, inv.id, "invite"); // not the old prefix: it may hold the name the owner wanted gone
  // Guests are found by hash alone, so the placeholder text is never shown or matched.
  if (e.slugHash) await tx.slug.create({ data: { slug: `lost-in-restore-${e.id}`, slugHash: e.slugHash, invitationId: inv.id, status: "REDIRECT" } });
  return "relinked";
}

// ---- Takedown (admin) ------------------------------------------------------------------------------------
// The content is always preserved for 180 days (DATABASE-DESIGN §7 ⚖️). The audit entry keeps the hold
// that was in place before, so lifting the takedown restores that hold instead of dropping it.
/** The takedown itself, under the celebration's lock. Also used by the restore replay. */
export async function applyTakedown(tx: Tx, c: LockedCelebration, reason: string, takenDownAt: Date) {
  const hold = new Date(takenDownAt.getTime() + LIMITS.legalHoldDays * 864e5);
  const before = onHold(c) ? c.legalHoldUntil! : null;
  await tx.invitation.update({ where: { id: c.invitation!.id }, data: { status: "TAKEN_DOWN", takenDownAt, takedownReason: reason, ...NO_REVIEW } });
  if (!before || before < hold) await tx.celebration.update({ where: { id: c.id }, data: { legalHoldUntil: hold } });
  return { holdBefore: before?.toISOString() ?? null };
}

/** The takedown's own hold ends with it; one that was ordered separately stays. */
export async function liftTakedown(tx: Tx, c: LockedCelebration) {
  const inv = c.invitation!;
  const entry = await tx.auditLog.findFirst({ where: { targetType: "Invitation", targetId: inv.id, action: { in: ["admin.takedown", "admin.takedown_hold"] } }, orderBy: { at: "desc" }, select: { meta: true } });
  const before = (entry?.meta as { holdBefore?: string | null } | null)?.holdBefore;
  const ours = inv.takenDownAt ? inv.takenDownAt.getTime() + LIMITS.legalHoldDays * 864e5 : 0;
  if (c.legalHoldUntil && Math.abs(c.legalHoldUntil.getTime() - ours) < 1000) await tx.celebration.update({ where: { id: c.id }, data: { legalHoldUntil: before && new Date(before) > new Date() ? new Date(before) : null } });
  await tx.invitation.update({ where: { id: inv.id }, data: { status: inv.liveVersionId ? "UNPUBLISHED" : "DRAFT", takenDownAt: null, takedownReason: null } });
}

export async function takeDown(adminId: string, invitationId: string, reason: string) {
  await requireEnrolledAdmin(adminId);
  const r = reason.trim().slice(0, 500);
  if (r.length < 5) throw new AppError("INVALID", "Record a reason.");
  const celebrationId = await celebrationOf(invitationId);
  const takenDownAt = new Date();
  const emails = await withCelebrationLock(celebrationId, async (tx, c) => {
    if (c.invitation?.status === "TAKEN_DOWN") return null;
    const { holdBefore } = await applyTakedown(tx, c, r, takenDownAt);
    await audit({ type: "ADMIN", id: adminId }, { action: "admin.takedown", targetType: "Invitation", targetId: invitationId, meta: { celebrationId, holdBefore } }, tx);
    return ownerEmails(c);
  });
  const filesRemoved = await settlePublicState(celebrationId);
  for (const to of emails ?? []) await sendEmail(invitationTakenDown(to, "It was reported and reviewed by our team."), { key: `${invitationId}:${takenDownAt.getTime()}:${to}` }).catch((e) => captureError(e, { area: "email", op: "admin.takedown" }));
  return { filesRemoved };
}

export async function restoreFromTakedown(adminId: string, invitationId: string) {
  await requireEnrolledAdmin(adminId);
  const celebrationId = await celebrationOf(invitationId);
  const done = await withCelebrationLock(celebrationId, async (tx, c) => {
    const inv = c.invitation!;
    if (inv.status !== "TAKEN_DOWN") throw new AppError("PRECONDITION", "This invitation is not taken down.");
    await liftTakedown(tx, c);
    await audit({ type: "ADMIN", id: adminId }, { action: "admin.takedown_lift", targetType: "Invitation", targetId: invitationId, meta: { celebrationId } }, tx);
    return { emails: ownerEmails(c), at: inv.takenDownAt?.getTime() ?? 0 };
  });
  await settlePublicState(celebrationId);
  for (const to of done.emails) await sendEmail(invitationRestored(to, `${env().APP_URL}/c/${celebrationId}/share`), { key: `${invitationId}:${done.at}:${to}` }).catch((e) => captureError(e, { area: "email", op: "admin.takedown_lift" }));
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
  // Under the lock: a first submission at the same moment also creates this row.
  const inv = await auditedTransaction(async (tx) => {
    const row = (await lockCelebration(tx, celebrationId)).invitation ?? (await tx.invitation.create({ data: { celebrationId } }));
    await audit({ type: "USER", id: userId }, { action: "review_link.create", targetType: "Invitation", targetId: row.id }, tx);
    return row;
  });
  const token = signToken(env().REVIEW_LINK_KEY, { c: celebrationId, v: inv.reviewTokenVersion, exp: Date.now() + LIMITS.reviewLinkDays * 864e5 });
  return `${env().APP_URL}/review/${token}`;
}

export async function revokeReviewLinks(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  await withCelebrationLock(celebrationId, async (tx, c) => {
    if (!c.invitation) return; // no link was ever made
    await tx.invitation.update({ where: { id: c.invitation.id }, data: { reviewTokenVersion: { increment: 1 } } });
    await audit({ type: "USER", id: userId }, { action: "review_link.revoke", targetType: "Invitation", targetId: c.invitation.id }, tx);
  });
}

export async function resolveReviewToken(token: string) {
  const p = verifyToken<{ c: string; v: number; exp: number }>(env().REVIEW_LINK_KEY, token);
  if (!p || typeof p.c !== "string") return null;
  const inv = await db().invitation.findUnique({ where: { celebrationId: p.c }, select: { reviewTokenVersion: true, status: true, celebration: { select: { deletedAt: true, memberships: { where: { role: "OWNER", user: { deletionRequestedAt: { not: null } } }, select: { userId: true } } } } } });
  // Closed for guests means closed here too: taken down, deleted, or its owner has asked to be deleted.
  if (!inv || inv.reviewTokenVersion !== p.v || inv.status === "TAKEN_DOWN" || inv.celebration.deletedAt || inv.celebration.memberships.length) return null;
  return p.c;
}

// ---- Guest statistics (aggregate counters only; no per-guest data) ----------------------------------------
export async function recordStat(invitationId: string, field: "views" | "sessions" | "shares" | "downloads", firstOfSession = false) {
  const day = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  // Two plain statements instead of upsert, which can collide when the first guests of a day arrive together.
  await db().dailyInvitationStats.createMany({ data: [{ invitationId, day }], skipDuplicates: true });
  await db().dailyInvitationStats.update({ where: { invitationId_day: { invitationId, day } }, data: { [field]: { increment: 1 }, ...(field === "views" && firstOfSession ? { sessions: { increment: 1 } } : {}) } });
}
