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

export const logInfo = (event: string, fields?: Fields) => write("info", event, fields);
export const logWarn = (event: string, fields?: Fields) => write("warn", event, fields);
export function logError(event: string, err: unknown, fields?: Fields) {
  const e = err instanceof Error ? err : new Error(String(err));
  write("error", event, { ...fields, error: e.name, message: scrub(e.message).slice(0, 300) });
}
