import { connection } from "next/server";
import { readiness } from "@/src/modules/maintenance/health.ts";
import { handle } from "@/src/lib/action.ts";

// Readiness for an uptime monitor or load balancer: 200 when the app can serve, 503 otherwise.
export async function GET(req: Request) {
  await connection();
  return handle(req, "ready", async () => {
    const r = await readiness();
    return Response.json(r, { status: r.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  });
}
