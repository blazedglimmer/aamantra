import { env } from "@/src/lib/env.ts";
import { timingSafeEqualStr } from "@/src/lib/crypto.ts";
import { prune, purge, sweeper } from "@/src/modules/maintenance/jobs.ts";

const JOBS = { sweeper, purge, prune } as const;

export async function GET(req: Request, ctx: RouteContext<"/api/cron/[job]">) {
  const { job } = await ctx.params;
  const auth = req.headers.get("authorization") ?? "";
  if (!timingSafeEqualStr(auth, `Bearer ${env().CRON_SECRET}`)) return new Response("Unauthorized", { status: 401 });
  const fn = JOBS[job as keyof typeof JOBS];
  if (!fn) return new Response("Not found", { status: 404 });
  return Response.json(await fn());
}
