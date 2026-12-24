// Better Auth configuration (D11): email OTP sign-in, TOTP 2FA for admins, 30-day rolling sessions.
// Privacy: IP address and user-agent tracking are disabled (IPs stay in platform logs only, §3).
import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP, twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "../../lib/db.ts";
import { env } from "../../lib/env.ts";
import { sendEmail } from "../../lib/email/send.ts";
import { signInCode } from "../../lib/email/templates.ts";
import { logInfo } from "../../lib/logger.ts";
import { isAllowlisted } from "./allowlist.ts";
import { mayEnter } from "./setup.ts";

const notOpen = () => new APIError("FORBIDDEN", { message: "Aamantra is not open yet." });

function create() {
  const cfg = env();
  return betterAuth({
    appName: "Aamantra",
    baseURL: cfg.APP_URL,
    secret: cfg.BETTER_AUTH_SECRET,
    database: prismaAdapter(db(), { provider: "postgresql" }),
    telemetry: { enabled: false },
    trustedOrigins: [cfg.APP_URL],
    // Second line of defence behind the route's allow-list (app/api/auth/[...all]/route.ts).
    disabledPaths: ["/two-factor/disable", "/two-factor/generate-backup-codes", "/two-factor/get-totp-uri", "/two-factor/verify-totp", "/two-factor/verify-backup-code"],
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    advanced: {
      ipAddress: { disableIpTracking: true },
      useSecureCookies: cfg.APP_URL.startsWith("https://"),
      cookiePrefix: "aam",
    },
    rateLimit: { enabled: true, window: 60, max: 30, customRules: { "/email-otp/send-verification-otp": { window: 300, max: 5 }, "/sign-in/email-otp": { window: 300, max: 10 } } },
    user: { additionalFields: { deletionRequestedAt: { type: "date", required: false, input: false } } },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isAllowlisted(user.email)) throw new APIError("FORBIDDEN", { message: "Aamantra is invite-only during the closed beta." });
            if (!(await mayEnter(user.email))) throw notOpen();
            return { data: { ...user, name: user.name || "" } };
          },
        },
      },
      session: {
        create: {
          // Also stops a code that was sent before the product closed again.
          before: async (session) => {
            const u = await db().user.findUnique({ where: { id: session.userId }, select: { email: true } });
            if (!u || !(await mayEnter(u.email))) throw notOpen();
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        storeOTP: "hashed",
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") return;
          // Not allowlisted: send nothing, but answer like a success (no enumeration of invitees).
          if (!isAllowlisted(email)) { logInfo("auth.otp_not_allowlisted"); return; }
          if (!(await mayEnter(email))) { logInfo("auth.otp_not_open"); return; } // the sign-in page says so to everyone
          await sendEmail(signInCode(email, otp), { key: crypto.randomUUID(), retry: false });
        },
      }),
      twoFactor({ issuer: "Aamantra", allowPasswordless: true, skipVerificationOnEnable: false }),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof create>;
const g = globalThis as unknown as { __aamAuth?: Auth };
export const auth = (): Auth => (g.__aamAuth ??= create());
