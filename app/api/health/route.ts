import { connection } from "next/server";

// Liveness: the process answers. Touches nothing else, so a database outage does not restart the app.
export async function GET() {
  await connection();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
