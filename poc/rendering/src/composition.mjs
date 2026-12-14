// The production binding of the composition: the Aamantra HTML builder (M1 Option B).
// No Node-only imports and no react-dom/server: safe to import from a Next.js Route Handler.
import * as html from './html.mjs';
import { createComposition } from './composition-core.mjs';
import { qrModel } from './qr.mjs';

// Private asset origin used by the print shell (images are fulfilled by request interception, D47).
export const INTERNAL_ASSET_ORIGIN = 'https://assets.invalid';
html.setAllowedUrlOrigins([INTERNAL_ASSET_ORIGIN]);

export const { Invitation, compositionElement } = createComposition({ h: html.h, Fragment: html.Fragment, qrModel });
export const renderComposition = (opts) => html.renderToStaticMarkup(compositionElement(opts));
export { escapeHtml } from './html.mjs';
