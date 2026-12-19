// CSP violation reports (SEC-3, beta). Accepts the legacy report-uri format (application/csp-report)
// and the Reporting API format (application/reports+json). Nothing is stored: each report becomes one
// structured log line with a reduced, scrubbed summary.
// Privacy: guest links (/i/<slug>), review links (/review/<token>) and media keys are capability URLs,
// so paths are reduced to their route shape and query strings and fragments are dropped. Only the
// origin of a blocked URL is kept. No IP, cookie or user agent is logged.
export const MAX_REPORT_BYTES = 8 * 1024;

export type CspSummary = { directive: string; blocked: string; page: string; disposition: string; sample: boolean };

const ROUTE_SHAPES: [RegExp, string][] = [
  [/^\/i\/[^/]+/, "/i/[slug]"],
  [/^\/review\/[^/]+/, "/review/[token]"],
  [/^\/c\/[^/]+/, "/c/[id]"],
  [/^\/m\/[^/]+/, "/m/[key]"],
  [/^\/media\/[^/]+/, "/media/[id]"],
  [/^\/g\/[^/]+/, "/g/[file]"],
];

export function pageShape(url: unknown): string {
  if (typeof url !== "string" || !url) return "";
  let p: string;
  try { p = new URL(url, "http://x.invalid").pathname; } catch { return "[invalid]"; }
  for (const [re, shape] of ROUTE_SHAPES) if (re.test(p)) return p.replace(re, shape).slice(0, 80);
  // Any other long path segment could be an identifier: keep short words only.
  return p.split("/").map((s) => (s.length > 24 || /\d{4,}/.test(s) ? "[id]" : s)).join("/").slice(0, 80);
}

export function blockedShape(v: unknown): string {
  if (typeof v !== "string" || !v) return "";
  if (/^(inline|eval|wasm-eval|trusted-types-sink|self|data|blob)$/.test(v)) return v;
  try { const u = new URL(v); return u.protocol === "data:" || u.protocol === "blob:" ? u.protocol.slice(0, -1) : u.origin; } catch { return "[other]"; }
}

const word = (v: unknown) => (typeof v === "string" ? v.replace(/[^a-z0-9-]/gi, "").slice(0, 40) : "");

// Parses either format; returns at most 20 summaries. Unknown shapes yield [].
export function parseCspReports(contentType: string, text: string): CspSummary[] {
  let body: unknown;
  try { body = JSON.parse(text); } catch { return []; }
  const out: CspSummary[] = [];
  const add = (r: Record<string, unknown>) => {
    out.push({
      directive: word(r["effective-directive"] ?? r.effectiveDirective ?? r["violated-directive"]),
      blocked: blockedShape(r["blocked-uri"] ?? r.blockedURL),
      page: pageShape(r["document-uri"] ?? r.documentURL),
      disposition: word(r.disposition ?? "enforce"),
      sample: typeof (r["script-sample"] ?? r.sample) === "string" && String(r["script-sample"] ?? r.sample).length > 0,
    });
  };
  if (contentType.includes("application/reports+json") && Array.isArray(body)) {
    for (const r of body.slice(0, 20)) if (r && typeof r === "object" && (r as { type?: unknown }).type === "csp-violation" && typeof (r as { body?: unknown }).body === "object") add((r as { body: Record<string, unknown> }).body);
  } else if (body && typeof body === "object" && typeof (body as { "csp-report"?: unknown })["csp-report"] === "object") {
    add((body as { "csp-report": Record<string, unknown> })["csp-report"]);
  }
  return out;
}
