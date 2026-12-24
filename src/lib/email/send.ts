// Transactional email (D11: Resend) through a database outbox (EmailMessage).
//
// - Idempotent: every send carries a deterministic key per business event; a second send with the
//   same key is a no-op (returns DUPLICATE). Retried server actions never email twice.
// - Retries: a failed delivery stays PENDING with exponential backoff (1 min, 5 min, 30 min, 2 h);
//   after 5 attempts it is FAILED and reported. The sweeper job runs retryDueEmails().
// - Sign-in codes (retry: false) are never stored: no body, no subject, no recipient address. They are
//   not retried (the user asks for a new code) and a failure is reported to the caller.
// - Bodies exist only to allow retries; they are cleared once SENT or FAILED. Rows are pruned after
//   30 days. Links must point at the app's own origin (or the configured share origin).
// - Transports: "outbox" (local only; writes .data/outbox for /dev/outbox, sends nothing) and
//   "resend" (refused without RESEND_API_KEY; production sending needs explicit authorisation).
import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { env, isLocal } from "../env.ts";
import { localDataDir } from "../local-data.ts";
import { db } from "../db.ts";
import { logInfo } from "../logger.ts";
import { captureError, scrubValue } from "../observability.ts";
import type { Email } from "./templates.ts";

const outboxDir = () => localDataDir("outbox");
export const BACKOFF_MINUTES = [1, 5, 30, 120];
export const MAX_ATTEMPTS = 5;
const RETENTION_DAYS = 30;

type Transport = (e: Email, idempotencyKey: string) => Promise<{ providerId?: string }>;

const outboxTransport: Transport = async (e) => {
  fs.mkdirSync(outboxDir(), { recursive: true });
  const id = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  fs.writeFileSync(path.join(outboxDir(), `${id}.json`), JSON.stringify({ id, at: new Date().toISOString(), from: env().EMAIL_FROM, replyTo: env().EMAIL_REPLY_TO || undefined, ...e }, null, 2));
  return { providerId: `outbox:${id}` };
};

const resendTransport: Transport = async (e, idempotencyKey) => {
  const cfg = env();
  const { Resend } = await import("resend");
  const res = await new Resend(cfg.RESEND_API_KEY).emails.send({ from: cfg.EMAIL_FROM, ...(cfg.EMAIL_REPLY_TO ? { replyTo: cfg.EMAIL_REPLY_TO } : {}), to: e.to, subject: e.subject, html: e.html, text: e.text, tags: [{ name: "kind", value: e.tag.replace(/[^a-zA-Z0-9_-]/g, "_") }] }, { idempotencyKey });
  if (res.error) throw new Error(`provider: ${res.error.message}`);
  return { providerId: res.data?.id };
};

let testTransport: Transport | null = null;
/** Tests only (local): replace delivery, e.g. with one that fails. */
export function setEmailTransportForTests(t: Transport | null) {
  if (env().APP_ENV !== "local") throw new Error("Email transport overrides are for local tests only");
  testTransport = t;
}
const transport = (): Transport => testTransport ?? (env().EMAIL_TRANSPORT === "outbox" ? outboxTransport : resendTransport);

/** Every link in a message must point at the app (or the configured share origin). */
export function assertSafeLinks(html: string, text: string) {
  const cfg = env();
  const allowed = new Set([new URL(cfg.APP_URL).origin, ...(cfg.SHARE_BASE_URL ? [new URL(cfg.SHARE_BASE_URL).origin] : [])]);
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  const bare = [...text.matchAll(/https?:\/\/[^\s]+/g)].map((m) => m[0]);
  for (const h of [...hrefs, ...bare]) {
    let u: URL;
    try { u = new URL(h); } catch { throw new Error("email link is not an absolute URL"); }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !allowed.has(u.origin)) throw new Error("email link points outside the app");
  }
}

const keyHash = (key: string) => crypto.createHash("sha256").update(key).digest("hex");
const errText = (e: unknown) => scrubValue(e instanceof Error ? e.message : String(e)).slice(0, 300);
const nextAttempt = (attempts: number) => new Date(Date.now() + BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] * 60_000);

export type SendResult = { status: "SENT" | "PENDING" | "FAILED" | "DUPLICATE"; id?: string };

export async function sendEmail(e: Email, opts: { key: string; retry?: boolean }): Promise<SendResult> {
  const retry = opts.retry !== false;
  assertSafeLinks(e.html, e.text);
  const idempotencyKey = `${e.tag}:${keyHash(opts.key)}`;
  let row: { id: string };
  try {
    row = await db().emailMessage.create({
      data: retry
        // nextAttemptAt from the start: if the process dies before the outcome is recorded, the sweeper
        // picks the message up. The provider's own idempotency key stops a second delivery.
        ? { idempotencyKey, tag: e.tag, to: e.to, subject: e.subject, html: e.html, text: e.text, nextAttemptAt: new Date(Date.now() + 10 * 60_000) }
        : { idempotencyKey, tag: e.tag, to: "[not stored]", subject: "[not stored]" },
      select: { id: true },
    });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") return { status: "DUPLICATE" };
    throw err;
  }
  try {
    const r = await transport()(e, idempotencyKey);
    await db().emailMessage.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date(), attempts: 1, providerId: r.providerId ?? null, html: null, text: null, nextAttemptAt: null } });
    logInfo("email.sent", { tag: e.tag });
    return { status: "SENT", id: row.id };
  } catch (err) {
    captureError(err, { area: "email", tag: e.tag, attempt: 1 });
    if (!retry) {
      await db().emailMessage.update({ where: { id: row.id }, data: { status: "FAILED", attempts: 1, lastError: errText(err) } });
      throw new Error("Email could not be sent");
    }
    await db().emailMessage.update({ where: { id: row.id }, data: { attempts: 1, lastError: errText(err), nextAttemptAt: nextAttempt(1) } });
    return { status: "PENDING", id: row.id };
  }
}

/** Retries due messages (sweeper). Each row is claimed with a conditional update, so overlapping runs never double-send. */
export async function retryDueEmails(limit = 50) {
  let sent = 0, failed = 0, rescheduled = 0;
  const due = await db().emailMessage.findMany({ where: { status: "PENDING", nextAttemptAt: { lte: new Date() }, html: { not: null } }, orderBy: { nextAttemptAt: "asc" }, take: limit });
  for (const m of due) {
    const claimed = await db().emailMessage.updateMany({ where: { id: m.id, status: "PENDING", attempts: m.attempts }, data: { attempts: m.attempts + 1, nextAttemptAt: new Date(Date.now() + 10 * 60_000) } });
    if (claimed.count !== 1) continue;
    const attempts = m.attempts + 1;
    try {
      const r = await transport()({ to: m.to, subject: m.subject, html: m.html!, text: m.text ?? "", tag: m.tag }, m.idempotencyKey);
      await db().emailMessage.update({ where: { id: m.id }, data: { status: "SENT", sentAt: new Date(), providerId: r.providerId ?? null, html: null, text: null, nextAttemptAt: null } });
      sent++;
    } catch (err) {
      captureError(err, { area: "email", tag: m.tag, attempt: attempts, level: attempts >= MAX_ATTEMPTS ? "error" : "warning" });
      if (attempts >= MAX_ATTEMPTS) {
        await db().emailMessage.update({ where: { id: m.id }, data: { status: "FAILED", lastError: errText(err), html: null, text: null, nextAttemptAt: null } });
        failed++;
      } else {
        await db().emailMessage.update({ where: { id: m.id }, data: { lastError: errText(err), nextAttemptAt: nextAttempt(attempts) } });
        rescheduled++;
      }
    }
  }
  return { sent, failed, rescheduled };
}

export async function pruneEmails() {
  const r = await db().emailMessage.deleteMany({ where: { status: { in: ["SENT", "FAILED"] }, createdAt: { lt: new Date(Date.now() - RETENTION_DAYS * 864e5) } } });
  return { pruned: r.count };
}

/** Outbox health for the admin page: counts only, no addresses or content. */
export async function emailHealth() {
  const since = new Date(Date.now() - 864e5);
  const [pending, failed24h, sent24h, oldestPending, recentFailures] = await Promise.all([
    db().emailMessage.count({ where: { status: "PENDING" } }),
    db().emailMessage.count({ where: { status: "FAILED", createdAt: { gt: since } } }),
    db().emailMessage.count({ where: { status: "SENT", sentAt: { gt: since } } }),
    db().emailMessage.findFirst({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    db().emailMessage.findMany({ where: { status: "FAILED" }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, tag: true, attempts: true, lastError: true, createdAt: true } }),
  ]);
  return { pending, failed24h, sent24h, oldestPendingAt: oldestPending?.createdAt ?? null, recentFailures };
}

/** Local development only: the messages contain sign-in codes. Throws anywhere else, whoever calls it. */
export function readOutbox(limit = 50) {
  if (!isLocal() || env().EMAIL_TRANSPORT !== "outbox") throw new Error("The outbox exists only in local development");
  if (!fs.existsSync(outboxDir())) return [];
  return fs.readdirSync(outboxDir()).filter((f) => f.endsWith(".json")).sort().reverse().slice(0, limit)
    .map((f) => JSON.parse(fs.readFileSync(path.join(outboxDir(), f), "utf8")) as Email & { id: string; at: string; from: string });
}
