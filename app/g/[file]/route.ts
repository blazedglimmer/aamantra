import { guestAssets } from "@/src/modules/rendering/guest-assets.ts";

// Content-hashed guest CSS and island JS: immutable, cacheable for a year.
export async function GET(_req: Request, ctx: RouteContext<"/g/[file]">) {
  const { file } = await ctx.params;
  const a = guestAssets();
  const common = { "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" };
  if (file === a.cssName) return new Response(a.css, { headers: { ...common, "Content-Type": "text/css; charset=utf-8" } });
  if (file === a.fontsName) return new Response(a.fontsCss, { headers: { ...common, "Content-Type": "text/css; charset=utf-8" } });
  if (file === a.jsName) return new Response(a.js, { headers: { ...common, "Content-Type": "text/javascript; charset=utf-8" } });
  return new Response("Not found", { status: 404 });
}
