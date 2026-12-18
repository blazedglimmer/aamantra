import { guestRoute } from "../../guest";

export async function GET(_req: Request, ctx: RouteContext<"/i/[slug]/[lang]">) {
  const { slug, lang } = await ctx.params;
  return guestRoute(slug, lang);
}
