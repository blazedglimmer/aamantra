// Web shell (guest page): external hashed CSS + one external island module, no inline code (M2).
// Imported by the Next.js guest app — keep this module free of Node-only imports.
import { compositionElement } from './composition-core.mjs';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const CSP_TEMPLATE = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' <public-media-origin> data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests";
export const csp = (mediaOrigin) => CSP_TEMPLATE.replace('<public-media-origin>', mediaOrigin);
// renderToStaticMarkup is injected: the Node scripts pass react-dom/server's; the guest app
// must obtain it in a way Next.js allows (see M1).
export function webShell({ idoc, active, cssHref, jsHref, mediaBase, canonical, ogImage, renderToStaticMarkup }) {
  const body = renderToStaticMarkup(compositionElement({ idoc, locales: idoc.locales, surface: 'web', active, assetUrl: (id, w) => `${mediaBase}/${id}-${w}.png` }));
  const t = idoc.title[active] ?? idoc.title.en;
  return `<!DOCTYPE html><html lang="${active}" dir="ltr"><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<title>${esc(`${t} · ${idoc.bride.en} & ${idoc.groom.en} · Sample`)}</title>`
    + `<meta name="description" content="${esc(idoc.sample.en)}">`
    + `<meta name="robots" content="noindex, nofollow">`
    + `<link rel="canonical" href="${esc(canonical)}">`
    + `<meta property="og:title" content="${esc(`${idoc.bride.en} & ${idoc.groom.en} — ${idoc.sample.en}`)}">`
    + `<meta property="og:description" content="${esc(idoc.events[0].date.en)}">`
    + `<meta property="og:url" content="${esc(canonical)}">`
    + `<meta property="og:image" content="${esc(ogImage)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`
    + `<meta name="twitter:card" content="summary_large_image">`
    + `<link rel="stylesheet" href="${esc(cssHref)}">`
    + `<script type="module" src="${esc(jsHref)}"></script>`
    + `</head><body><nav class="langs" aria-label="Language">${idoc.locales.map((l) => `<a href="?lang=${l}" data-lang="${l}" lang="${l}">${l.toUpperCase()}</a>`).join(' ')}</nav>${body}</body></html>`;
}

