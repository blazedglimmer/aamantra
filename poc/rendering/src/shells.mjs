// Two shells, one composition (SYSTEM-ARCHITECTURE §6.2).
// Web shell: external hashed CSS + one external island module, no inline code (M2).
// Print shell: inlined CSS, fonts as data URIs, no scripts, images by asset ID through an
// intercepted internal origin (D47).
import { renderComposition } from './composition.mjs';
export { webShell } from './web-shell.mjs';
import { DESIGN_CSS, PAGE_CSS, fontCss } from './styles.mjs';

export const INTERNAL_ASSET_ORIGIN = 'https://assets.invalid';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function printShell({ idoc, locale, surface }) {
  const body = renderComposition({ idoc, locales: [locale], surface, assetUrl: (id) => `${INTERNAL_ASSET_ORIGIN}/${id}` });
  return `<!DOCTYPE html><html lang="${locale}" dir="ltr"><head><meta charset="utf-8">`
    + `<style>${fontCss('data')}\n${DESIGN_CSS}\n${PAGE_CSS[surface] ?? ''}\nhtml,body{margin:0}</style>`
    + `</head><body>${body}</body></html>`;
}

// Web-shell CSS file (fonts by URL) used by the guest app and by M4's web side.
export const webCss = (fontBase) => `${fontCss('url', fontBase)}\n${DESIGN_CSS}\n.langs{text-align:center;padding:8px;font:13px sans-serif}.langs a{margin:0 6px;color:#8a2b1a}`;
