import { getSession } from "@/src/modules/auth/session.ts";
import { readVariantForUser } from "@/src/modules/media/service.ts";
import { AppError } from "@/src/lib/errors.ts";

// Private photo variants for the signed-in family (builder and preview). Never cached publicly.
export async function GET(_req: Request, ctx: RouteContext<"/media/[assetId]/[width]">) {
  const { assetId, width } = await ctx.params;
  const w = Number(width);
  if (w !== 480 && w !== 960 && w !== 1600) return new Response("Not found", { status: 404 });
  const s = await getSession();
  if (!s) return new Response("Not found", { status: 404 });
  try {
    const v = await readVariantForUser(s.user.id, assetId, w);
    if (!v) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(v.body), { headers: { "Content-Type": v.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  } catch (e) {
    if (e instanceof AppError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
