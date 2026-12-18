import { getSession, requireRole } from "@/src/modules/auth/session.ts";
import { previewHtml, previewHeaders } from "@/src/modules/publishing/preview.ts";
import { AppError } from "@/src/lib/errors.ts";

export async function GET(req: Request, ctx: RouteContext<"/c/[id]/frame">) {
  const { id } = await ctx.params;
  const s = await getSession();
  if (!s) return new Response("Not found", { status: 404 });
  try {
    await requireRole(s.user.id, id, ["OWNER", "EDITOR", "VIEWER"]);
    const html = await previewHtml(id, new URL(req.url).searchParams.get("lang"), "/media");
    return new Response(html, { headers: previewHeaders });
  } catch (e) {
    if (e instanceof AppError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
