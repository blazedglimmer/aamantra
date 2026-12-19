import { env } from "@/src/lib/env.ts";
import { store } from "@/src/modules/media/storage.ts";

// Local stand-in for the public Blob store (STORAGE_DRIVER=local only).
export async function GET(_req: Request, ctx: RouteContext<"/m/[...key]">) {
  if (env().STORAGE_DRIVER !== "local") return new Response("Not found", { status: 404 });
  const { key } = await ctx.params;
  let obj;
  try { obj = await store("public").get(key.join("/")); } catch { obj = null; }
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(obj.body), { headers: { "Content-Type": obj.contentType, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "cross-origin", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
