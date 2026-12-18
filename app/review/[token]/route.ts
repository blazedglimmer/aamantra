import { resolveReviewToken } from "@/src/modules/publishing/service.ts";
import { previewHtml, previewHeaders } from "@/src/modules/publishing/preview.ts";

// Family review link: read-only draft preview, revocable, expires after 30 days.
export async function GET(req: Request, ctx: RouteContext<"/review/[token]">) {
  const { token } = await ctx.params;
  const celebrationId = await resolveReviewToken(token);
  if (!celebrationId) return new Response("This review link has expired or was turned off.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });
  const html = await previewHtml(celebrationId, new URL(req.url).searchParams.get("lang"), `/review/${encodeURIComponent(token)}/media`);
  return new Response(html, { headers: { ...previewHeaders, "Content-Security-Policy": previewHeaders["Content-Security-Policy"].replace("frame-ancestors 'self'", "frame-ancestors 'none'") } });
}
