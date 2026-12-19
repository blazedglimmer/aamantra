// Draft preview HTML (builder iframe, full preview, family review link). Same composition as the
// guest page, mode "preview": no island script, no share or report chrome, noindex.
import "server-only";
import { isLocale, type Locale } from "../content/locales.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { assembleIdoc } from "../rendering/idoc.ts";
import { webShell } from "../rendering/shells.ts";
import { guestAssets } from "../rendering/guest-assets.ts";

export const PREVIEW_CSP = "default-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; object-src 'none'; report-uri /api/csp-report";

export async function previewHtml(celebrationId: string, lang: string | null, mediaBase: string) {
  const c = await loadCelebration(celebrationId);
  const idoc = assembleIdoc(toSource(c), { shareUrl: null });
  const active: Locale = lang && isLocale(lang) && idoc.locales.includes(lang) ? lang : idoc.primaryLocale;
  return webShell({ idoc, active, mode: "preview", cssHref: guestAssets().cssHref, asset: (id, w) => `${mediaBase}/${id}/${w}`, langHref: (l) => `?lang=${l}` });
}

export const previewHeaders = { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": PREVIEW_CSP, "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
