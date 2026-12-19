// Environment configuration, validated once on first use (not at import, so `next build` can
// prerender static routes without secrets). Every environment has its own values (D54).
import { z } from "zod";

const bool = (d: boolean) => z.enum(["true", "false"]).default(d ? "true" : "false").transform((v) => v === "true");
const list = z.string().default("").transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean));
const secret = z.string().min(32, "must be at least 32 characters");

const Schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_URL: z.url(),
  APP_ENV: z.enum(["local", "staging", "production"]).default("local"),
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
let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = Schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const e = parsed.data;
  // Safety rails that must hold outside local development.
  if (e.APP_ENV !== "local") {
    if (e.EMAIL_TRANSPORT === "outbox") throw new Error("EMAIL_TRANSPORT=outbox is local-only");
    if (e.STORAGE_DRIVER === "local") throw new Error("STORAGE_DRIVER=local is local-only");
    if (!e.BETA_ALLOWLIST_ENABLED && e.APP_ENV === "production") throw new Error("The closed beta requires BETA_ALLOWLIST_ENABLED=true");
    if (!e.PUBLICATION_REQUIRES_APPROVAL) throw new Error("Publication without admin approval is local-only (D52)");
  }
  if (e.EMAIL_TRANSPORT === "resend" && !e.RESEND_API_KEY) throw new Error("RESEND_API_KEY is required for EMAIL_TRANSPORT=resend");
  cached = e;
  return e;
}

// Test hook: lets unit tests run with a controlled environment.
export function resetEnvForTests() { cached = undefined; }

export const isLocal = () => env().APP_ENV === "local";
