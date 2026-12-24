// The notices a signed-in person must have accepted before using the product, and the one check for it.
// It runs twice: in session.ts for pages, actions and routes, and in access.ts for every service that
// touches a celebration, so a route that forgets the first check still cannot serve anything.
import "server-only";
import { db } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { requireAdminReady } from "./setup.ts";

export const NOTICE_VERSIONS = { TERMS: "2027-01-draft", PRIVACY_NOTICE: "2027-01-draft", AGE_ATTESTATION: "2027-01-draft" } as const; // ⚖️ drafts pending counsel review

export async function hasCurrentConsents(userId: string) {
  const rows = await db().consentRecord.findMany({ where: { userId, purpose: { in: ["TERMS", "PRIVACY_NOTICE", "AGE_ATTESTATION"] }, granted: true }, select: { purpose: true, noticeVersion: true } });
  return (Object.entries(NOTICE_VERSIONS) as [keyof typeof NOTICE_VERSIONS, string][]).every(([p, v]) => rows.some((r) => r.purpose === p && r.noticeVersion === v));
}

/** Every use of the product passes here, so the opening check (setup.ts) is made here too. */
export async function requireConsent(userId: string) {
  await requireAdminReady();
  if (!(await hasCurrentConsents(userId))) throw new AppError("PRECONDITION", "Please accept the current Terms and Privacy notice first: open your dashboard to continue.");
}
