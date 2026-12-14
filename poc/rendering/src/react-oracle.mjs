// TEST ORACLE ONLY. The same composition bound to React and rendered by react-dom/server, so tests can
// compare the Aamantra HTML builder with React's escaping. Never import this from the guest app,
// the print shell or any render route.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createComposition } from './composition-core.mjs';
import { qrModel } from './qr.mjs';
export const { compositionElement: reactCompositionElement } = createComposition({ h: React.createElement, Fragment: React.Fragment, qrModel });
export const renderCompositionReact = (opts) => renderToStaticMarkup(reactCompositionElement(opts));
