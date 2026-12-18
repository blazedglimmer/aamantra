import { guestRoute } from "../guest";

export async function GET(_req: Request, ctx: RouteContext<"/i/[slug]">) {
  const { slug } = await ctx.params;
  return guestRoute(slug, null);
}
