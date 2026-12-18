import { cacheLife, cacheTag } from "next/cache";
import { guestResponseData, guestHeaders, type GuestResponse } from "@/src/modules/publishing/guest-page.ts";
import { tags } from "@/src/lib/cache-tags.ts";

async function cached(slug: string, lang: string | null): Promise<GuestResponse> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.slug(slug.toLowerCase()));
  const r = await guestResponseData(slug, lang);
  if (r.invitationId) cacheTag(tags.invitation(r.invitationId));
  return r;
}

export async function guestRoute(slug: string, lang: string | null) {
  const r = await cached(slug, lang);
  if (r.location) return new Response(null, { status: r.status, headers: { Location: r.location, "Cache-Control": "no-store" } });
  // Browsers revalidate every time: a takedown must reach guests on their next load.
  return new Response(r.html, { status: r.status, headers: guestHeaders({ "Cache-Control": "no-cache" }) });
}
