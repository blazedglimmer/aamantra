// Error tracking abstraction (PRD §5 Ops: Sentry; SECURITY-AND-PRIVACY §6: scrubbing on).
//
// captureError() always writes a scrubbed structured log line. When SENTRY_DSN is configured it also
// sends the event to a Sentry-compatible ingest endpoint using the public envelope protocol, over
// fetch, with no SDK dependency. No DSN means nothing leaves the process (the default; no account is
// connected). Sending never throws and never blocks the caller for more than 2 seconds.
//
// What is never sent or logged: passwords, sign-in codes, session tokens, cookies, secrets, email
// addresses, IP addresses, invitation content. Field names that look sensitive are dropped, and
// values are scrubbed for emails, long tokens and 6-digit codes.
import crypto from "node:crypto";
import { logError, logWarn, scrub } from "./logger.ts";

export type Area = "render" | "auth" | "upload" | "email" | "db" | "job" | "rate-limit" | "request" | "action" | "storage" | "app";
type Fields = Record<string, string | number | boolean | null | undefined>;
export type ErrorEvent = { eventId: string; level: "error" | "warning"; area: Area | string; type: string; message: string; fields: Fields; stack: string[] };

const SENSITIVE_KEY = /^(otp|code|to|ip|phone|name|address|body|html|text)$|pass|token|secret|session|cookie|authorization|email/i;
const SIX_DIGITS = /\b\d{6}\b/g;

export function scrubValue(v: string) { return scrub(v).replace(SIX_DIGITS, "[code]"); }

export function scrubFields(fields: Record<string, unknown> = {}): Fields {
  const out: Fields = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k !== "area" && SENSITIVE_KEY.test(k)) continue;
    if (v === null || v === undefined || typeof v === "number" || typeof v === "boolean") out[k] = v as Fields[string];
    else out[k] = scrubValue(String(v)).slice(0, 200);
  }
  return out;
}

// Stack frames: function names and file basenames only (no absolute paths, no source lines).
function frames(e: Error) {
  return (e.stack ?? "").split("\n").slice(1, 15).map((l) => l.trim().replace(/\(?(?:file:\/\/\/)?[A-Za-z]:?[^():]*[\\/]([^\\/():]+):(\d+):\d+\)?/, "($1:$2)")).map(scrubValue);
}

export function toEvent(err: unknown, ctx: { area: Area | string; level?: "error" | "warning" } & Record<string, unknown>): ErrorEvent {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : "Non-error thrown");
  const { area, level, ...rest } = ctx;
  return { eventId: crypto.randomUUID().replace(/-/g, ""), level: level ?? "error", area, type: e.name || "Error", message: scrubValue(e.message).slice(0, 500), fields: scrubFields(rest), stack: frames(e) };
}

type Transport = (ev: ErrorEvent) => Promise<void>;
let testTransport: Transport | null = null;
/** Tests only: observe events instead of sending them. */
export function setErrorTransportForTests(t: Transport | null) { testTransport = t; }

function parseDsn(dsn: string) {
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+/, "");
    if (!u.username || !project) return null;
    return { key: u.username, endpoint: `${u.protocol}//${u.host}/api/${project}/envelope/`, dsn };
  } catch { return null; }
}

async function sentryTransport(ev: ErrorEvent) {
  const d = parseDsn(process.env.SENTRY_DSN ?? "");
  if (!d) return;
  const event = {
    event_id: ev.eventId, timestamp: Date.now() / 1000, platform: "node", level: ev.level,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.APP_ENV || "local",
    release: process.env.SENTRY_RELEASE || undefined, server_name: undefined,
    tags: { area: ev.area }, extra: ev.fields,
    exception: { values: [{ type: ev.type, value: ev.message, stacktrace: { frames: ev.stack.reverse().map((f) => ({ function: f })) } }] },
  };
  const body = `${JSON.stringify({ event_id: ev.eventId, dsn: d.dsn, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}\n`;
  await fetch(d.endpoint, {
    method: "POST", body, signal: AbortSignal.timeout(2000),
    headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${d.key}, sentry_client=aamantra/1` },
  });
}

export const errorTrackingConfigured = () => !!parseDsn(process.env.SENTRY_DSN ?? "");

/** Records an unexpected error. Safe to call anywhere; never throws. Returns the event id. */
export function captureError(err: unknown, ctx: { area: Area | string; level?: "error" | "warning" } & Record<string, unknown>): string {
  try {
    const ev = toEvent(err, ctx);
    if (ev.level === "warning") logWarn(`${ev.area}.warning`, { ...ev.fields, error: ev.type, message: ev.message, ref: ev.eventId.slice(0, 12) });
    else logError(`${ev.area}.error`, err, { ...ev.fields, ref: ev.eventId.slice(0, 12) });
    const t = testTransport ?? (errorTrackingConfigured() ? sentryTransport : null);
    if (t) void t(ev).catch(() => {});
    return ev.eventId;
  } catch { return ""; }
}

/** Expected-but-notable failures (e.g. a failed sign-in attempt): a log line, never an error event. */
export function recordFailure(area: Area, event: string, fields: Record<string, unknown> = {}) {
  logWarn(`${area}.${event}`, scrubFields(fields));
}
