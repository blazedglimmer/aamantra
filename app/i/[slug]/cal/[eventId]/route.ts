import { resolveGuest, shareUrlFor } from "@/src/modules/publishing/service.ts";
import { eventIcs } from "@/src/modules/publishing/ics.ts";
import { isLocale } from "@/src/modules/content/locales.ts";
import { env } from "@/src/lib/env.ts";

export async function GET(req: Request, ctx: RouteContext<"/i/[slug]/cal/[eventId]">) {
  const { slug, eventId } = await ctx.params;
  const st = await resolveGuest(slug);
  if (st.kind !== "live") return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  const l = new URL(req.url).searchParams.get("l");
  const locale = l && isLocale(l) && st.idoc.locales.includes(l) ? l : st.idoc.primaryLocale;
  const ics = eventIcs(st.idoc, eventId, locale, shareUrlFor(st.slug), new URL(env().APP_URL).hostname);
  if (!ics) return new Response("Not found", { status: 404 });
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="event.ics"`, "X-Robots-Tag": "noindex", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" } });
}
