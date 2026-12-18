import { assembleIdoc, type Source } from "@/src/modules/rendering/idoc.ts";
import { webShell } from "@/src/modules/rendering/shells.ts";
import { guestAssets } from "@/src/modules/rendering/guest-assets.ts";
import type { Locale } from "@/src/modules/content/locales.ts";

// Renders a synthetic fixture through the real engine into a sandboxed, script-less iframe.
// allow-same-origin (never with allow-scripts) lets it load the same-origin /g/ stylesheet and
// fonts, which are served with Cross-Origin-Resource-Policy: same-origin.
export function SampleInvitation({ source, locale, title, className = "" }: { source: Source; locale: Locale; title: string; className?: string }) {
  const idoc = assembleIdoc(source, { shareUrl: null });
  const html = webShell({ idoc, active: locale, mode: "preview", cssHref: guestAssets().cssHref, asset: () => "/" });
  return <iframe title={title} srcDoc={html} sandbox="allow-same-origin" loading="lazy" className={`h-full w-full border-0 bg-white ${className}`} />;
}
