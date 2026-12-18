// Composition entry point: IDoc + surface + locale -> HTML string, via the Aamantra HTML builder.
// Pure and framework-independent (usable on the server and in the browser-only draft preview).
import { createHtml, Fragment, type H } from "./html.ts";
import type { IDoc } from "./idoc.ts";
import type { Locale } from "../content/locales.ts";
import { designOf } from "./designs/registry.ts";
import type { Surface } from "./designs/common.ts";

// Private asset origin used by the print shell: the renderer fulfils these requests from the
// private store by request interception (D47). Never reachable on the network.
export const INTERNAL_ASSET_ORIGIN = "https://assets.invalid";

// Link targets allowed inside compositions (map hosts per D15/D32, WhatsApp for sharing).
export const LINK_ORIGINS = [
  "https://maps.google.com", "https://www.google.com", "https://google.com", "https://maps.app.goo.gl", "https://goo.gl",
  "https://www.openstreetmap.org", "https://osm.org", "https://maps.apple.com", "https://wa.me", "https://api.whatsapp.com",
];

const builders = new Map<string, ReturnType<typeof createHtml>>();
export function builderFor(publicMediaOrigin?: string) {
  const k = publicMediaOrigin ?? "";
  let b = builders.get(k);
  if (!b) {
    const origins = new Set([INTERNAL_ASSET_ORIGIN, ...LINK_ORIGINS]);
    if (publicMediaOrigin) origins.add(new URL(publicMediaOrigin).origin);
    b = createHtml({ origins });
    builders.set(k, b);
  }
  return b;
}

export type ComposeOptions = {
  surface: Surface;
  locales: Locale[];
  active?: Locale;
  asset: (assetId: string, width: 480 | 960 | 1600) => string;
  calendarHref?: (eventId: string) => string;
  publicMediaOrigin?: string;
};

export function composeHtml(idoc: IDoc, o: ComposeOptions): string {
  const { h, render } = builderFor(o.publicMediaOrigin);
  const design = designOf(idoc.design.key);
  const parts = o.locales.map((l) => design.compose(idoc, { h: h as H, surface: o.surface, locale: l, hidden: o.active !== undefined && l !== o.active, asset: o.asset, calendarHref: o.calendarHref }));
  return render(h(Fragment, null, ...parts));
}
