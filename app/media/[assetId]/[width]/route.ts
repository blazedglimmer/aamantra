import { requireUser } from "@/src/modules/auth/session.ts";
import { readVariantForUser } from "@/src/modules/media/service.ts";
import { notFound } from "@/src/lib/errors.ts";
import { handle, hiddenError } from "@/src/lib/action.ts";

// Private photo variants for the signed-in family (builder and preview). Never cached publicly.
export const GET = (req: Request, ctx: RouteContext<"/media/[assetId]/[width]">) => handle(req, "media", async () => {
  const { assetId, width } = await ctx.params;
  const w = Number(width);
  if (w !== 480 && w !== 960 && w !== 1600) throw notFound();
  const s = await requireUser();
  const v = await readVariantForUser(s.user.id, assetId, w);
  if (!v) throw notFound();
  return new Response(new Uint8Array(v.body), { headers: { "Content-Type": v.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}, hiddenError);
