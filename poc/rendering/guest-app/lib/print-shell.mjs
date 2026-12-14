// Print shell for the host-A render route (mirrors src/shells.mjs printShell). Aamantra HTML builder
// (M1 Option B): no react-dom/server in the route graph.
import { renderComposition, INTERNAL_ASSET_ORIGIN, escapeHtml as esc } from './composition.mjs';
import { PRINT_CSS, PAGE_CSS } from './print-css.mjs';
export { INTERNAL_ASSET_ORIGIN };
export function printShell({ idoc, locale, surface }) {
  const body = renderComposition({ idoc, locales: [locale], surface, assetUrl: (id) => `${INTERNAL_ASSET_ORIGIN}/${id}` });
  return `<!DOCTYPE html><html lang="${esc(locale)}" dir="ltr"><head><meta charset="utf-8"><style>${PRINT_CSS}\n${PAGE_CSS[surface] ?? ''}\nhtml,body{margin:0}</style></head><body>${body}</body></html>`;
}
