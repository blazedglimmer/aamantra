// Environment configuration, validated once on first use (not at import, so `next build` can
// prerender static routes without secrets). Every environment has its own values (D54).
import { z } from "zod";
import { hostingPlatform, isLoopbackUrl } from "./loopback.ts";

const bool = (d: boolean) => z.enum(["true", "false"]).default(d ? "true" : "false").transform((v) => v === "true");
const list = z.string().default("").transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean));
const secret = z.string().min(32, "must be at least 32 characters");

const Schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_URL: z.url(),
  // No default: a deployment that forgets it must not start in local mode, which shows sign-in codes.
  APP_ENV: z.enum(["local", "staging", "production"], { error: "must be set to local, staging or production" }),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: secret,
  ADMIN_EMAILS: list,
  BETA_ALLOWLIST_ENABLED: bool(true),
  BETA_ALLOWLIST_KEY: z.string().default(""),
  BETA_ALLOWLIST_HMACS: list,
  SLUG_PEPPER: secret,
  REVIEW_LINK_KEY: secret,
  RENDER_TOKEN_KEY: secret,
  ADMIN_STEPUP_KEY: secret,
  CRON_SECRET: secret,
  EMAIL_TRANSPORT: z.enum(["outbox", "resend"]).default("outbox"),
  EMAIL_FROM: z.string().min(3),
  // A monitored address (the grievance contact ⚖️). Replies go there; without it no message invites one.
  EMAIL_REPLY_TO: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  STORAGE_DRIVER: z.enum(["local", "vercel-blob"]).default("local"),
  BLOB_PRIVATE_READ_WRITE_TOKEN: z.string().default(""),
  BLOB_PUBLIC_READ_WRITE_TOKEN: z.string().default(""),
  PUBLIC_MEDIA_ORIGIN: z.string().default(""),
  SHARE_BASE_URL: z.string().default(""),
  PUBLICATION_REQUIRES_APPROVAL: bool(true),
  PHOTO_UPLOADS_ENABLED: bool(false),
  // Offer the Gate 2 study candidates (Mudra, Patrika control) in the builder. Off by default.
  DESIGN_STUDY_ENABLED: bool(false),
  CUSTOMER_LOCALES: list,
  RENDERER: z.enum(["local", "sparticuz"]).default("local"),
  CHROMIUM_PATH: z.string().default(""),
  // Error tracking (optional): a Sentry-compatible DSN. Empty means events stay in the logs only.
  SENTRY_DSN: z.string().default(""),
  SENTRY_ENVIRONMENT: z.string().default(""),
});

export type Env = z.infer<typeof Schema>;

const SECRETS = ["BETTER_AUTH_SECRET", "SLUG_PEPPER", "REVIEW_LINK_KEY", "RENDER_TOKEN_KEY", "ADMIN_STEPUP_KEY", "CRON_SECRET"] as const;
const isOrigin = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" && u.origin === v; } catch { return false; } };

function deploymentProblems(e: Env): string[] {
  const p: string[] = [];
  const need = (ok: unknown, msg: string) => { if (!ok) p.push(msg); };
  need(isOrigin(e.APP_URL), "APP_URL must be an https origin without a path");
  need(!e.SHARE_BASE_URL || /^https:\/\/[^/]+(\/.*)?$/.test(e.SHARE_BASE_URL), "SHARE_BASE_URL must use https");
  need(e.EMAIL_TRANSPORT !== "outbox", "EMAIL_TRANSPORT=outbox is local-only");
  need(!/@(example\.|localhost)|\.(test|invalid|example)>?$/i.test(e.EMAIL_FROM), "EMAIL_FROM is a placeholder address");
  need(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.EMAIL_REPLY_TO), "EMAIL_REPLY_TO must be a monitored address: takedown messages tell people to reply");
  need(e.STORAGE_DRIVER !== "local", "STORAGE_DRIVER=local is local-only");
  if (e.STORAGE_DRIVER === "vercel-blob") {
    need(e.BLOB_PRIVATE_READ_WRITE_TOKEN && e.BLOB_PUBLIC_READ_WRITE_TOKEN, "BLOB_PRIVATE_READ_WRITE_TOKEN and BLOB_PUBLIC_READ_WRITE_TOKEN are required");
    need(!e.BLOB_PRIVATE_READ_WRITE_TOKEN || e.BLOB_PRIVATE_READ_WRITE_TOKEN !== e.BLOB_PUBLIC_READ_WRITE_TOKEN, "the private and public Blob stores must be different");
    need(isOrigin(e.PUBLIC_MEDIA_ORIGIN), "PUBLIC_MEDIA_ORIGIN must be the https origin of the public store");
  }
  need(e.RENDERER === "sparticuz" || e.CHROMIUM_PATH, "RENDERER=local needs CHROMIUM_PATH");
  need(e.PUBLICATION_REQUIRES_APPROVAL, "publication without admin approval is local-only (D52)");
  need(e.ADMIN_EMAILS.length, "ADMIN_EMAILS is empty, so nobody could approve an invitation");
  need(!e.ADMIN_EMAILS.some((a) => /@example\.|\.(test|invalid|example|localhost)$/i.test(a)), "ADMIN_EMAILS contains a synthetic address");
  need(!e.BETA_ALLOWLIST_ENABLED || e.BETA_ALLOWLIST_KEY.length >= 32, "BETA_ALLOWLIST_KEY must be at least 32 characters");
  need(new Set(SECRETS.map((k) => e[k])).size === SECRETS.length, "every secret must be different");
  for (const k of SECRETS) need(new Set(e[k]).size >= 12 && !/change.?me|placeholder|example|your.?secret/i.test(e[k]), `${k} looks like a placeholder`);
  if (e.APP_ENV === "production") {
    need(e.BETA_ALLOWLIST_ENABLED, "the closed beta requires BETA_ALLOWLIST_ENABLED=true");
    need(!e.DESIGN_STUDY_ENABLED, "DESIGN_STUDY_ENABLED is for the study only");
    need(e.CUSTOMER_LOCALES.every((l) => l === "en" || l === "mr"), "CUSTOMER_LOCALES may only contain en and mr at beta (D18)");
  }
  return p;
}

// APP_ENV=local switches the deployment checks off and shows emails at /dev/outbox, so it is accepted only
// on a developer's own computer.
function localProblems(e: Env): string[] {
  const p: string[] = [], platform = hostingPlatform(process.env);
  if (platform) p.push(`APP_ENV=local is refused on a hosting platform (${platform} is set)`);
  if (!isLoopbackUrl(e.APP_URL)) p.push("APP_ENV=local needs an APP_URL on this computer (localhost)");
  return p;
}
let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = Schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const e = parsed.data;
  // Safety rails for deployments, and for calling something local. All problems are listed at once, by
  // name: values are never printed.
  const problems = e.APP_ENV === "local" ? localProblems(e) : deploymentProblems(e);
  if (problems.length) throw new Error(`Invalid ${e.APP_ENV} configuration: ${problems.join("; ")}`);
  if (e.EMAIL_TRANSPORT === "resend" && !e.RESEND_API_KEY) throw new Error("RESEND_API_KEY is required for EMAIL_TRANSPORT=resend");
  cached = e;
  return e;
}

// Test hook: lets unit tests run with a controlled environment.
export function resetEnvForTests() { cached = undefined; }

export const isLocal = () => env().APP_ENV === "local";
