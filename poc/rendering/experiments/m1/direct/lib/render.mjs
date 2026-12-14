// M1 as specified: static import of react-dom/server in the route-handler graph.
import { renderToStaticMarkup } from 'react-dom/server';
export const getRenderer = async () => renderToStaticMarkup;
