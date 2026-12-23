import { handle } from "@/src/lib/action.ts";
import { env } from "@/src/lib/env.ts";
import { timingSafeEqualStr } from "@/src/lib/crypto.ts";
import { jobHealth, prune, purge, sweeper } from "@/src/modules/maintenance/jobs.ts";
import { emailHealth } from "@/src/lib/email/send.ts";

// Cron entry point. Vercel Cron sends GET with "Authorization: Bearer $CRON_SECRET" (schedule in
// vercel.json). /api/cron/health returns job and outbox health (counts only) for an external monitor:
// 200 when every job is healthy, 503 otherwise.
const JOBS = { sweeper, purge, prune } as const;
const NO_STORE = { "Cache-Control": "no-store" };

export const maxDuration = 300;

export const GET = (req: Request, ctx: RouteContext<"/api/cron/[job]">) => handle(req, "cron", async () => {
  const { job } = await ctx.params;
  const auth = req.headers.get("authorization") ?? "";
  if (!timingSafeEqualStr(auth, `Bearer ${env().CRON_SECRET}`)) return new Response("Unauthorized", { status: 401, headers: NO_STORE });
  if (job === "health") {
    const [jobs, email] = await Promise.all([jobHealth(), emailHealth()]);
    const ok = jobs.every((j) => j.healthy);
    return Response.json({ ok, jobs, email: { pending: email.pending, failed24h: email.failed24h, sent24h: email.sent24h, oldestPendingAt: email.oldestPendingAt } }, { status: ok ? 200 : 503, headers: NO_STORE });
  }
  const fn = JOBS[job as keyof typeof JOBS];
  if (!fn) return new Response("Not found", { status: 404, headers: NO_STORE });
  const out = await fn();
  return Response.json(out, { status: out.status === "FAILED" ? 500 : 200, headers: NO_STORE });
});
