// M1 option B: framework-independent renderer (no react-dom/server anywhere in the graph).
import { renderToStaticMarkup } from './html.mjs';
export const getRenderer = async () => renderToStaticMarkup;
