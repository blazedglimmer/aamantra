import { resolveGuest, recordStat } from "@/src/modules/publishing/service.ts";
import { clientIp, limit, POLICIES } from "@/src/lib/rate-limit.ts";

// Aggregate counters only: no IP, no cookie, no user agent stored (SECURITY-AND-PRIVACY §3).
export async function POST(req: Request) {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > 512) return new Response(null, { status: 413 });
  // Fails open if the limiter store is down: counters are telemetry, not a security boundary.
  if (!(await limit(POLICIES.beaconIp, clientIp(req.headers))).ok) return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  let body: { s?: unknown; k?: unknown; f?: unknown };
  try { body = JSON.parse((await req.text()).slice(0, 512)); } catch { return new Response(null, { status: 400 }); }
  if (typeof body.s !== "string" || (body.k !== "view" && body.k !== "share")) return new Response(null, { status: 400 });
  const st = await resolveGuest(body.s);
  if (st.kind === "live") await recordStat(st.invitationId, body.k === "view" ? "views" : "shares", body.f === true).catch(() => {});
  return new Response(null, { status: 204 });
}
