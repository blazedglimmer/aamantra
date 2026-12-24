// F-5: nothing opens before the first admin is protected. Until one of the admins in ADMIN_EMAILS has
// finished two-step verification, only admins can sign in, nobody can create, change, submit or download an
// invitation, and no admin decision is accepted. So whoever can read an admin's email in that time finds
// nothing. The check is made on every request: if the only enrolment is ever removed, it closes again.
// Guest pages and family review links stay up, because they need neither an account nor an admin.
import "server-only";
import { db } from "../../lib/db.ts";
import { env } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { isAdminEmail, normaliseEmail } from "./allowlist.ts";

// `verified` turns true with the first correct code; starting the enrolment is not enough.
const ENROLLED = { twoFactorEnabled: true, deletionRequestedAt: null, twoFactors: { some: { verified: true } } };

export async function adminReady() {
  const emails = env().ADMIN_EMAILS.map(normaliseEmail);
  return !!emails.length && !!(await db().user.findFirst({ where: { email: { in: emails }, ...ENROLLED }, select: { id: true } }));
}

export async function requireAdminReady() {
  if (!(await adminReady())) throw new AppError("PRECONDITION", "Aamantra is not open yet. Please try again later.");
}

/** May this address sign in now? Admins always may: that is how the first one enrols. */
export const mayEnter = async (email: string) => isAdminEmail(email) || adminReady();

/** Service-level twin of requireAdmin(): the person deciding is a listed admin with a second factor. */
export async function requireEnrolledAdmin(userId: string) {
  const u = await db().user.findFirst({ where: { id: userId, ...ENROLLED }, select: { email: true } });
  if (!u || !isAdminEmail(u.email)) throw new AppError("FORBIDDEN", "Admin access requires a verified second factor.");
}
