import { requireRole, requireUser } from "@/src/modules/auth/session.ts";
import { previewHtml, previewHeaders } from "@/src/modules/publishing/preview.ts";
import { handle, hiddenError } from "@/src/lib/action.ts";

export const GET = (req: Request, ctx: RouteContext<"/c/[id]/frame">) => handle(req, "frame", async () => {
  const { id } = await ctx.params;
  const s = await requireUser();
  await requireRole(s.user.id, id, ["OWNER", "EDITOR", "VIEWER"]);
  const html = await previewHtml(id, new URL(req.url).searchParams.get("lang"), "/media");
  return new Response(html, { headers: previewHeaders });
}, hiddenError);
