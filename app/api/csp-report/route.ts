import { clientIp, limit, POLICIES } from "@/src/lib/rate-limit.ts";
import { logWarn } from "@/src/lib/logger.ts";
import { MAX_REPORT_BYTES, parseCspReports } from "@/src/modules/security/csp-report.ts";

// CSP violation reports (SEC-3). Always answers 204 for well-formed requests so browsers do not
// retry; nothing is stored, nothing is echoed. See src/modules/security/csp-report.ts for privacy.
export async function POST(req: Request) {
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!type.includes("application/csp-report") && !type.includes("application/reports+json") && !type.includes("application/json")) return new Response(null, { status: 415 });
  if (Number(req.headers.get("content-length") ?? "0") > MAX_REPORT_BYTES) return new Response(null, { status: 413 });
  // Fails open if the limiter store is down: reports are telemetry, not a security boundary.
  if (!(await limit(POLICIES.cspReportIp, clientIp(req.headers))).ok) return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  const text = (await req.text()).slice(0, MAX_REPORT_BYTES);
  for (const r of parseCspReports(type, text)) logWarn("csp.violation", r);
  return new Response(null, { status: 204 });
}
