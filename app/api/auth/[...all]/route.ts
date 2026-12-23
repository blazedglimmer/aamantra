import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/src/modules/auth/auth.ts";
import { recordFailure } from "@/src/lib/observability.ts";
import { clientIp, limit, POLICIES, tooManyRequests, type Policy } from "@/src/lib/rate-limit.ts";

const handler = () => toNextJsHandler(auth());

// Only these Better Auth endpoints are reachable over HTTP; everything else answers 404. Accounts have
// no password, so Better Auth would let any signed-in session read the TOTP secret (get-totp-uri),
// issue backup codes or switch two-step verification off: an email code alone would then be enough
// for admin access. Codes are checked in server actions, which are limited per user.
const OPEN_GET = new Set(["/api/auth/get-session"]);
const OPEN_POST = new Set(["/api/auth/email-otp/send-verification-otp", "/api/auth/sign-in/email-otp", "/api/auth/sign-out", "/api/auth/two-factor/enable"]);
const closed = () => (recordFailure("auth", "endpoint_closed"), Response.json({ message: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } }));
const pathOf = (req: Request) => new URL(req.url).pathname;

// Shared limits (all instances) in front of Better Auth's own per-instance limiter. Per address and
// per email for the sign-in code. Identifiers are only used inside HMAC keys. Fails closed if the
// limiter store is unavailable.
const RULES: Record<string, { ip: Policy; email?: Policy }> = {
  "/api/auth/email-otp/send-verification-otp": { ip: POLICIES.otpSendIp, email: POLICIES.otpSendEmail },
  "/api/auth/sign-in/email-otp": { ip: POLICIES.otpVerifyIp, email: POLICIES.otpVerifyEmail },
  "/api/auth/two-factor/enable": { ip: POLICIES.otpSendIp },
};

async function guard(req: Request): Promise<Response | null> {
  const rule = RULES[pathOf(req)];
  if (!rule) return null;
  const ipRes = await limit(rule.ip, clientIp(req.headers));
  if (!ipRes.ok) return tooManyRequests(ipRes.retryAfterSec);
  if (rule.email) {
    let email = "";
    try { const b = (await req.clone().json()) as { email?: unknown }; email = typeof b.email === "string" ? b.email.trim().toLowerCase() : ""; } catch { /* Better Auth rejects the body */ }
    if (email) {
      const r = await limit(rule.email, email);
      if (!r.ok) return tooManyRequests(r.retryAfterSec);
    }
  }
  return null;
}

export const GET = async (req: Request) => (OPEN_GET.has(pathOf(req)) ? handler().GET(req) : closed());
export const POST = async (req: Request) => (OPEN_POST.has(pathOf(req)) ? (await guard(req)) ?? handler().POST(req) : closed());
