// Privacy-conscious logging (SECURITY-AND-PRIVACY §6): event names, IDs and codes only.
// Never log invitation content, names, emails, tokens or IP addresses. `scrub` removes values
// that look like emails or secrets from free-form messages before they are written.
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const LONG_TOKEN = /\b[A-Za-z0-9_-]{32,}\b/g;

export const scrub = (s: string) => s.replace(EMAIL, "[email]").replace(LONG_TOKEN, "[token]");

type Fields = Record<string, string | number | boolean | null | undefined>;

// Fields added to every line, such as the request ID (request-context.ts registers itself here, so this
// file stays free of Node-only imports).
let context: () => Fields = () => ({});
export function setLogContext(fn: () => Fields) { context = fn; }

function write(level: "info" | "warn" | "error", event: string, fields?: Fields) {
  const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...context(), ...fields });
  const out = scrub(line);
  if (level === "error") console.error(out);
  else if (level === "warn") console.warn(out);
  else console.info(out);
}

// Audit events also go to the log drain, which outlives a database restored from a backup (D50: the
// replay reads them from there). They need their full IDs, which scrub() would remove, so instead of
// scrubbing, every value must have the shape of an ID, a code, a time, a number or a flag.
const ID = /^[A-Za-z0-9-]{8,64}$/, CODE = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/, TIME = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;
const shaped = (v: unknown, re: RegExp) => (typeof v === "string" && re.test(v) ? v : null);
export function logAudit(e: { id: string; seq: number; at: Date; actorType: string; actorId: string | null; action: string; targetType: string; targetId: string; meta?: unknown }) {
  const meta = Object.fromEntries(Object.entries((e.meta as Record<string, unknown> | null) ?? {}).filter(([k, v]) => CODE.test(k) && (v === null || typeof v === "number" || typeof v === "boolean" || UUIDS.test(String(v)) || HASH.test(String(v)) || TIME.test(String(v)))));
  console.info(JSON.stringify({ t: new Date().toISOString(), level: "info", event: "audit", ...context(), id: shaped(e.id, ID), seq: e.seq, at: e.at.toISOString(), actorType: shaped(e.actorType, CODE), actorId: shaped(e.actorId, ID), action: shaped(e.action, CODE), targetType: shaped(e.targetType, CODE), targetId: shaped(e.targetId, ID), meta }));
}
export const logAuditCommitted = (id: string) => console.info(JSON.stringify({ t: new Date().toISOString(), level: "info", event: "audit.committed", ...context(), id: shaped(id, ID) }));
const UUIDS = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, HASH = /^[0-9a-f]{64}$/; // a link's keyed hash, never the link

export const logInfo = (event: string, fields?: Fields) => write("info", event, fields);
export const logWarn = (event: string, fields?: Fields) => write("warn", event, fields);
export function logError(event: string, err: unknown, fields?: Fields) {
  const e = err instanceof Error ? err : new Error(String(err));
  write("error", event, { ...fields, error: e.name, message: scrub(e.message).slice(0, 300) });
}
