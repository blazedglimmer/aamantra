// Print shell for the host-A render route (mirrors src/shells.mjs printShell).
import { compositionElement } from './composition-core.mjs';
import { PRINT_CSS, PAGE_CSS } from './print-css.mjs';
import { getRenderer } from './render.mjs';
export const INTERNAL_ASSET_ORIGIN = 'https://assets.invalid';
export async function printShell({ idoc, locale, surface }) {
  const render = await getRenderer();
  const body = render(compositionElement({ idoc, locales: [locale], surface, assetUrl: (id) => `${INTERNAL_ASSET_ORIGIN}/${id}` }));
  return `<!DOCTYPE html><html lang="${locale}" dir="ltr"><head><meta charset="utf-8"><style>${PRINT_CSS}\n${PAGE_CSS[surface] ?? ''}\nhtml,body{margin:0}</style></head><body>${body}</body></html>`;
}
