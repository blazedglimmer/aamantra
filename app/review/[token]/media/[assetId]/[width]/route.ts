import { db } from "@/src/lib/db.ts";
import { resolveReviewToken } from "@/src/modules/publishing/service.ts";
import { readVariant } from "@/src/modules/media/service.ts";

export async function GET(_req: Request, ctx: RouteContext<"/review/[token]/media/[assetId]/[width]">) {
  const { token, assetId, width } = await ctx.params;
  const w = Number(width);
  const celebrationId = await resolveReviewToken(token);
  if (!celebrationId || (w !== 480 && w !== 960 && w !== 1600) || !/^[0-9a-f-]{36}$/i.test(assetId)) return new Response("Not found", { status: 404 });
  const a = await db().mediaAsset.findFirst({ where: { id: assetId, celebrationId, removedAt: null }, select: { id: true } });
  const v = a ? await readVariant(a.id, w) : null;
  if (!v) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(v.body), { headers: { "Content-Type": v.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" } });
}
