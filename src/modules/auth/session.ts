// Server-side session access and authorisation guards (SECURITY-AND-PRIVACY §2):
// every server function calls requireUser() and then requireRole(); admins additionally need TOTP
// 2FA enrolled, a session younger than 12 hours and a TOTP step-up bound to the session.
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth.ts";
import { isAdminEmail } from "./allowlist.ts";
import { hasCurrentConsents, requireConsent } from "./consent.ts";
import { adminReady } from "./setup.ts";
import { env } from "../../lib/env.ts";
import { AppError } from "../../lib/errors.ts";
import { signToken, verifyToken } from "../../lib/crypto.ts";

export type SessionUser = { id: string; email: string; name: string; isAdmin: boolean; twoFactorEnabled: boolean; deletionRequestedAt: Date | null };
export type Session = { user: SessionUser; sessionId: string; createdAt: Date };

export async function getSession(): Promise<Session | null> {
  const s = await auth().api.getSession({ headers: await headers() });
  if (!s) return null;
  const u = s.user as typeof s.user & { twoFactorEnabled?: boolean | null; deletionRequestedAt?: Date | null };
  return {
    user: { id: u.id, email: u.email, name: u.name, isAdmin: isAdminEmail(u.email), twoFactorEnabled: !!u.twoFactorEnabled, deletionRequestedAt: u.deletionRequestedAt ?? null },
    sessionId: s.session.id,
    createdAt: new Date(s.session.createdAt),
  };
}

// For pages: redirect to sign-in. For actions and routes: throw UNAUTHENTICATED.
// Both also need the current Terms, Privacy and age consents; only the consent step itself and the
// account pages (settings, deletion) pass consent: false. Route handlers use requireUser() too, never
// getSession(), which checks neither consent nor a pending deletion (test/unit/route-guards.test.ts).
export async function requireUserPage(next?: string, opts: { consent?: boolean } = {}): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (s.user.deletionRequestedAt) redirect("/settings/restore");
  if (opts.consent !== false && !(await adminReady())) redirect(s.user.isAdmin ? "/admin/verify" : "/sign-in"); // which says why
  if (opts.consent !== false && !(await hasCurrentConsents(s.user.id))) redirect(`/welcome${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return s;
}

export async function requireUser(opts: { consent?: boolean } = {}): Promise<Session> {
  const s = await getSession();
  if (!s) throw new AppError("UNAUTHENTICATED", "Please sign in again.");
  if (s.user.deletionRequestedAt) throw new AppError("FORBIDDEN", "This account is scheduled for deletion.");
  if (opts.consent !== false) await requireConsent(s.user.id);
  return s;
}

export { requireRole } from "./access.ts";

// ---- Admin ----------------------------------------------------------------------------------
const STEPUP_COOKIE = "aam_admin_2fa";
const ADMIN_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export async function setAdminStepUp(sessionId: string) {
  const exp = Date.now() + ADMIN_MAX_AGE_MS;
  (await cookies()).set(STEPUP_COOKIE, signToken(env().ADMIN_STEPUP_KEY, { sid: sessionId, exp }), { httpOnly: true, secure: env().APP_URL.startsWith("https://"), sameSite: "strict", path: "/admin", maxAge: ADMIN_MAX_AGE_MS / 1000 });
}

async function hasStepUp(sessionId: string) {
  const c = (await cookies()).get(STEPUP_COOKIE)?.value;
  const p = c ? verifyToken<{ sid: string; exp: number }>(env().ADMIN_STEPUP_KEY, c) : null;
  return !!p && p.sid === sessionId;
}

export type AdminState = "ok" | "not-admin" | "needs-enrolment" | "needs-stepup" | "session-too-old";

export async function adminState(s: Session | null): Promise<AdminState> {
  if (!s || !s.user.isAdmin || s.user.deletionRequestedAt) return "not-admin";
  if (Date.now() - s.createdAt.getTime() > ADMIN_MAX_AGE_MS) return "session-too-old";
  if (!s.user.twoFactorEnabled) return "needs-enrolment";
  if (!(await hasStepUp(s.sessionId))) return "needs-stepup";
  return "ok";
}

export async function requireAdmin(): Promise<Session> {
  const s = await getSession();
  const st = await adminState(s);
  if (st !== "ok") throw new AppError("FORBIDDEN", "Admin access requires a verified second factor.");
  return s!;
}

export async function requireAdminPage(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/sign-in?next=/admin");
  const st = await adminState(s);
  if (st === "not-admin") redirect("/dashboard");
  if (st !== "ok") redirect(`/admin/verify?state=${st}`);
  return s;
}
