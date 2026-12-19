// Account: consents, profile, deletion (30-day restore window) and restore.
import "server-only";
import { db } from "../../lib/db.ts";
import { audit } from "../../lib/audit.ts";
import { env } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { sendEmail } from "../../lib/email/send.ts";
import { accountDeletionScheduled } from "../../lib/email/templates.ts";
import { captureError } from "../../lib/observability.ts";
import { invalidate, tags } from "../../lib/cache-tags.ts";
import { withdrawMediaCopies } from "../media/service.ts";

export const NOTICE_VERSIONS = { TERMS: "2027-01-draft", PRIVACY_NOTICE: "2027-01-draft", AGE_ATTESTATION: "2027-01-draft" } as const; // ⚖️ drafts pending counsel review

export async function hasCurrentConsents(userId: string) {
  const rows = await db().consentRecord.findMany({ where: { userId, purpose: { in: ["TERMS", "PRIVACY_NOTICE", "AGE_ATTESTATION"] }, granted: true }, select: { purpose: true, noticeVersion: true } });
  return (Object.entries(NOTICE_VERSIONS) as [keyof typeof NOTICE_VERSIONS, string][]).every(([p, v]) => rows.some((r) => r.purpose === p && r.noticeVersion === v));
}

// Onboarding demand question (PRD §3): which languages beyond English and Marathi families want.
// Hindi and Gujarati are not offered at beta; the answer is optional and only measures demand.
export const LANGUAGE_INTEREST = ["hi", "gu", "other", "none"] as const;
export type LanguageInterest = (typeof LANGUAGE_INTEREST)[number];
export function normalizeLanguageInterest(v: unknown): LanguageInterest[] {
  if (!Array.isArray(v)) return [];
  const set = new Set(v.filter((x): x is LanguageInterest => (LANGUAGE_INTEREST as readonly unknown[]).includes(x)));
  if (set.has("none")) return ["none"];
  return LANGUAGE_INTEREST.filter((x) => set.has(x));
}

export async function recordConsents(userId: string, input: { terms: boolean; privacy: boolean; age: boolean; name?: string; languageInterest?: unknown }) {
  if (!input.terms || !input.privacy || !input.age) throw new AppError("INVALID", "Please accept all three to continue.");
  const interest = normalizeLanguageInterest(input.languageInterest);
  await db().$transaction(async (tx) => {
    for (const [purpose, v] of Object.entries(NOTICE_VERSIONS)) await tx.consentRecord.create({ data: { userId, purpose: purpose as keyof typeof NOTICE_VERSIONS, noticeVersion: v, granted: true } });
    if (input.name !== undefined) await tx.user.update({ where: { id: userId }, data: { name: input.name.normalize("NFC").trim().slice(0, 80) } });
    if (interest.length) await tx.user.update({ where: { id: userId }, data: { languageInterest: interest } });
    await audit({ type: "USER", id: userId }, { action: "account.consent", targetType: "User", targetId: userId });
  });
}

export async function updateName(userId: string, name: string) {
  await db().user.update({ where: { id: userId }, data: { name: name.normalize("NFC").trim().slice(0, 80) } });
}

// Deletion request: invitations go offline at once; data is purged after 30 days unless restored.
export async function requestDeletion(userId: string, email: string) {
  const requestedAt = new Date();
  const owned = await db().membership.findMany({ where: { userId, role: "OWNER" }, select: { celebrationId: true, celebration: { select: { invitation: { select: { id: true, status: true, liveVersion: { select: { mediaAssetIds: true } }, slugs: { where: { status: "ACTIVE" }, select: { slug: true } } } } } } } });
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { deletionRequestedAt: requestedAt } });
    for (const m of owned) {
      const inv = m.celebration.invitation;
      if (inv?.status === "PUBLISHED") await tx.invitation.update({ where: { id: inv.id }, data: { status: "UNPUBLISHED" } });
    }
    await tx.session.deleteMany({ where: { userId } });
    await audit({ type: "USER", id: userId }, { action: "account.delete_request", targetType: "User", targetId: userId }, tx);
  });
  for (const m of owned) {
    const inv = m.celebration.invitation;
    if (!inv) continue;
    if (inv.liveVersion) await withdrawMediaCopies(inv.liveVersion.mediaAssetIds);
    await invalidate(tags.invitation(inv.id), ...inv.slugs.map((s) => tags.slug(s.slug!)));
  }
  await sendEmail(accountDeletionScheduled(email, `${env().APP_URL}/sign-in`), { key: `${userId}:${requestedAt.getTime()}` }).catch((e) => captureError(e, { area: "email", op: "account.delete" }));
}

export async function restoreAccount(userId: string) {
  const u = await db().user.findUniqueOrThrow({ where: { id: userId }, select: { deletionRequestedAt: true } });
  if (!u.deletionRequestedAt) return;
  if (Date.now() - u.deletionRequestedAt.getTime() > 30 * 864e5) throw new AppError("PRECONDITION", "The restore window has passed.");
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { deletionRequestedAt: null } });
    await audit({ type: "USER", id: userId }, { action: "account.restore", targetType: "User", targetId: userId }, tx);
  });
}
