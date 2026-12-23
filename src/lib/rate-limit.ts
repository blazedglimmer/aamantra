// Shared, atomic rate limiting (SECURITY-AND-PRIVACY §3; INFRASTRUCTURE §9).
//
// Store: PostgreSQL by default, the database every instance already shares (D13 keeps Redis out
// until its trigger fires; an Upstash adapter would implement the same RateLimitStore interface).
// One statement per hit: INSERT ... ON CONFLICT DO UPDATE runs under the row lock, so concurrent
// requests on any number of instances cannot exceed the limit. Fixed windows.
// Columns are UTC wall-clock (Prisma convention), so the SQL compares against timezone('utc', now()).
//
// Keys are HMACs of policy + identifier: no raw IP address or email address is stored.
// When the store is unavailable, each policy decides: sensitive policies fail CLOSED (refuse),
// low-risk telemetry fails OPEN. The in-memory store exists for unit tests only and is refused
// outside local development.
import "server-only";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { hmacHex } from "./crypto.ts";
import { AppError } from "./errors.ts";
import { captureError, recordFailure } from "./observability.ts";
import { count as countMetric } from "./metrics.ts";

export type Policy = { name: string; max: number; windowSec: number; onStoreError: "deny" | "allow" };

const p = (name: string, max: number, windowSec: number, onStoreError: Policy["onStoreError"] = "deny"): Policy => ({ name, max, windowSec, onStoreError });

// Limits are deliberately generous for real families and tight for scripts. Adjust here only.
// Per-address limits are loose on purpose: Indian mobile carriers put many subscribers behind one
// carrier-grade NAT address, so a tight per-IP limit would lock out unrelated families. The
// per-email limits are the real control against code guessing and mail flooding (Better Auth also
// allows only 5 attempts per code), with edge firewall rules in front once deployed.
export const POLICIES = {
  otpSendIp: p("otp-send-ip", 60, 15 * 60),
  otpSendEmail: p("otp-send-email", 5, 15 * 60),
  otpVerifyIp: p("otp-verify-ip", 120, 15 * 60),
  otpVerifyEmail: p("otp-verify-email", 10, 15 * 60),
  totpVerifyUser: p("totp-verify-user", 10, 5 * 60),
  adminActionUser: p("admin-action-user", 120, 60),
  uploadUser: p("upload-user", 60, 60 * 60),
  // Several people can edit one celebration: its renders are also counted together (INFRASTRUCTURE §12).
  renderCelebration: p("render-celebration", 30, 60 * 60),
  archiveCelebration: p("archive-celebration", 10, 60 * 60),
  renderUser: p("render-user", 40, 60 * 60),
  publishUser: p("publish-user", 20, 60 * 60),
  reviewLinkUser: p("review-link-user", 20, 60 * 60),
  reportIp: p("report-ip", 10, 60 * 60),
  beaconIp: p("beacon-ip", 240, 60, "allow"),
  cspReportIp: p("csp-report-ip", 60, 60, "allow"),
} as const satisfies Record<string, Policy>;

export interface RateLimitStore {
  /** Atomically counts one hit in the current window and returns the new count and window end. */
  incr(key: string, windowSec: number): Promise<{ count: number; resetAt: Date }>;
}

export const postgresStore: RateLimitStore = {
  async incr(key, windowSec) {
    const rows = await db().$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
      VALUES (${key}, 1, timezone('utc', now()) + make_interval(secs => ${windowSec}))
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimitBucket"."resetAt" <= timezone('utc', now()) THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= timezone('utc', now()) THEN EXCLUDED."resetAt" ELSE "RateLimitBucket"."resetAt" END
      RETURNING "count", "resetAt"`;
    return rows[0];
  },
};

export function memoryStore(): RateLimitStore {
  const m = new Map<string, { count: number; resetAt: Date }>();
  return {
    async incr(key, windowSec) {
      const now = Date.now();
      const b = m.get(key);
      const next = !b || b.resetAt.getTime() <= now ? { count: 1, resetAt: new Date(now + windowSec * 1000) } : { count: b.count + 1, resetAt: b.resetAt };
      m.set(key, next);
      return next;
    },
  };
}

let override: RateLimitStore | null = null;
/** Tests only: swap the store (e.g. a memory store, or one that throws to test fail-safe paths). */
export function setRateLimitStoreForTests(s: RateLimitStore | null) {
  if (env().APP_ENV !== "local") throw new Error("Rate-limit store overrides are for local tests only");
  override = s;
}
const activeStore = () => override ?? postgresStore;

export type LimitResult = { ok: boolean; remaining: number; retryAfterSec: number; degraded?: boolean };

export async function limit(policy: Policy, identifier: string): Promise<LimitResult> {
  const key = hmacHex(env().SLUG_PEPPER, `rl:${policy.name}:${identifier}`);
  try {
    const { count, resetAt } = await activeStore().incr(key, policy.windowSec);
    const retryAfterSec = Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000));
    if (count === policy.max + 1) recordFailure("rate-limit", "limited", { policy: policy.name }); // once per window
    if (count > policy.max) countMetric("rate_limit.denied", { policy: policy.name });
    return { ok: count <= policy.max, remaining: Math.max(0, policy.max - count), retryAfterSec };
  } catch (e) {
    captureError(e, { area: "rate-limit", policy: policy.name });
    return policy.onStoreError === "allow" ? { ok: true, remaining: 0, retryAfterSec: 0, degraded: true } : { ok: false, remaining: 0, retryAfterSec: 60, degraded: true };
  }
}

const minutes = (s: number) => Math.max(1, Math.ceil(s / 60));

/** Throws RATE_LIMITED (HTTP 429) with retryAfterSec in the details when the limit is exceeded. */
export async function enforce(policy: Policy, identifier: string, message?: string) {
  const r = await limit(policy, identifier);
  if (!r.ok) {
    const msg = r.degraded ? "This is temporarily unavailable. Please try again in a minute." : message ?? `Too many attempts. Please try again in ${minutes(r.retryAfterSec)} minute${minutes(r.retryAfterSec) === 1 ? "" : "s"}.`;
    throw new AppError("RATE_LIMITED", msg, { retryAfterSec: r.retryAfterSec });
  }
  return r;
}

/** A 429 response with Retry-After, for route handlers. */
export function tooManyRequests(retryAfterSec: number, message = "Too many requests. Please try again later.") {
  return Response.json({ message }, { status: 429, headers: { "Retry-After": String(retryAfterSec), "Cache-Control": "no-store" } });
}

/**
 * The client address for rate limiting. On the planned host (Vercel) the platform sets
 * x-vercel-forwarded-for / x-real-ip and overwrites client-supplied x-forwarded-for; behind another
 * proxy, configure it to do the same. Used only inside the HMAC key, never stored or logged.
 */
export function clientIp(h: Headers) {
  return (h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

/** Deletes expired buckets (run by the sweeper). */
export async function pruneRateLimitBuckets() {
  return db().rateLimitBucket.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 60_000) } } });
}
