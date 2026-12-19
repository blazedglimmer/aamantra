// Guest page assembly (G). The Route Handler wraps guestResponseData() in `use cache` with tags, so
// a published invitation is served from cache and is invalidated by publish/unpublish/takedown.
import "server-only";
import { env } from "../../lib/env.ts";
import { isLocale, type Locale } from "../content/locales.ts";
import { webShell, statePage, shareTitle } from "../rendering/shells.ts";
import { guestAssets } from "../rendering/guest-assets.ts";
import { resolveGuest, shareUrlFor } from "./service.ts";
import { ogImageUrl } from "../exports/service.ts";
import { store } from "../media/storage.ts";

export type GuestResponse = { status: number; html?: string; location?: string; invitationId?: string };

// The guest page CSP: no inline code at all; one same-origin module script; images from self and
// the public media origin; no framing.
export function guestCsp() {
  const media = env().PUBLIC_MEDIA_ORIGIN;
  return [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", `img-src 'self' data:${media ? ` ${media}` : ""}`, "font-src 'self'",
    "connect-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'",
    ...(env().APP_URL.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
    "report-uri /api/csp-report",
  ].join("; ");
}

export function guestHeaders(extra: Record<string, string> = {}) {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": guestCsp(),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    ...extra,
  };
}

export async function guestResponseData(slug: string, lang: string | null): Promise<GuestResponse> {
  const a = guestAssets();
  const st = await resolveGuest(slug);
  switch (st.kind) {
    case "redirect": return { status: 308, location: `/i/${st.to}${lang ? `/${lang}` : ""}` };
    case "not-found": return { status: 404, html: statePage("not-found", a.cssHref) };
    case "not-yet": return { status: 404, html: statePage("not-yet", a.cssHref) };
    case "removed": return { status: 410, html: statePage("removed", a.cssHref) };
    case "unpublished": case "expired": case "gone": return { status: 410, html: statePage("gone", a.cssHref) };
  }
  const { slug: s } = st;
  // Photos without public copies (held by moderation, or withdrawn) are left out, never placeholdered.
  const ok = (id: string | null | undefined) => !!id && !!st.media[id];
  const idoc = { ...st.idoc, photos: { cover: ok(st.idoc.photos.cover?.assetId) ? st.idoc.photos.cover : null, gallery: st.idoc.photos.gallery.filter((g) => ok(g.assetId)) }, principals: st.idoc.principals.map((p) => ({ ...p, photoAssetId: ok(p.photoAssetId) ? p.photoAssetId : null })) };
  if (lang !== null && (!isLocale(lang) || !idoc.locales.includes(lang))) return { status: 308, location: `/i/${s}` };
  const active: Locale = (lang as Locale | null) ?? idoc.primaryLocale;
  const pub = store("public");
  const share = shareUrlFor(s) ?? `/i/${s}`;
  const html = webShell({
    idoc: { ...idoc, shareUrl: null }, active, mode: "guest", cssHref: a.cssHref, jsHref: a.jsHref, slug: s,
    asset: (id, w) => pub.publicUrl(st.media[id][`${w}`]),
    publicMediaOrigin: env().PUBLIC_MEDIA_ORIGIN || undefined,
    canonical: share, ogImage: await ogImageUrl(st.versionId, idoc.primaryLocale).then((u) => (u && !u.startsWith("http") ? `${env().APP_URL}${u}` : u)),
    langHref: (l) => `/i/${s}/${l}`, calendarHref: (eventId) => `/i/${s}/cal/${eventId}`,
    reportHref: `/report/${s}`, privacyHref: "/privacy",
    shareText: Object.fromEntries(idoc.locales.map((l) => [l, `${shareTitle(idoc, l)}\n${share}`])),
  });
  return { status: 200, html, invitationId: st.invitationId };
}
