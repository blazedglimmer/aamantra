// Node-side render of the composition (print shell, scripts).
import { renderToStaticMarkup } from 'react-dom/server';
import { compositionElement } from './composition-core.mjs';
export { Invitation, compositionElement } from './composition-core.mjs';
export const renderComposition = (opts) => renderToStaticMarkup(compositionElement(opts));
