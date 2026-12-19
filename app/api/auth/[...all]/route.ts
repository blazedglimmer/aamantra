import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/src/modules/auth/auth.ts";
import { clientIp, limit, POLICIES, tooManyRequests, type Policy } from "@/src/lib/rate-limit.ts";

const handler = () => toNextJsHandler(auth());

// Shared limits (all instances) in front of Better Auth's own per-instance limiter. Per address and
// per email for the sign-in code; per address for TOTP (the step-up action adds a per-user limit).
// Identifiers are only used inside HMAC keys. Fails closed if the limiter store is unavailable.
const RULES: Record<string, { ip: Policy; email?: Policy }> = {
  "/api/auth/email-otp/send-verification-otp": { ip: POLICIES.otpSendIp, email: POLICIES.otpSendEmail },
  "/api/auth/sign-in/email-otp": { ip: POLICIES.otpVerifyIp, email: POLICIES.otpVerifyEmail },
  "/api/auth/two-factor/verify-totp": { ip: POLICIES.otpVerifyIp },
  "/api/auth/two-factor/verify-backup-code": { ip: POLICIES.otpVerifyIp },
};

async function guard(req: Request): Promise<Response | null> {
  const rule = RULES[new URL(req.url).pathname];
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

export const GET = (req: Request) => handler().GET(req);
export const POST = async (req: Request) => (await guard(req)) ?? handler().POST(req);
