import { requireAdmin } from "@/src/modules/auth/session.ts";
import { readVariant } from "@/src/modules/media/service.ts";

export async function GET(_req: Request, ctx: RouteContext<"/admin/media/[assetId]/[width]">) {
  try { await requireAdmin(); } catch { return new Response("Not found", { status: 404 }); }
  const { assetId, width } = await ctx.params;
  const w = Number(width);
  if ((w !== 480 && w !== 960 && w !== 1600) || !/^[0-9a-f-]{36}$/i.test(assetId)) return new Response("Not found", { status: 404 });
  const v = await readVariant(assetId, w);
  if (!v) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(v.body), { headers: { "Content-Type": v.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
