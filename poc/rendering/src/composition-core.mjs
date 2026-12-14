// Composition (SYSTEM-ARCHITECTURE §6.2, INVITATION-RENDERING-ENGINE §9): one server-safe composition
// (no hooks, no 'use client', no inline style) for every surface. Framework-independent: it imports
// nothing and is bound to an element builder by createComposition({ h, Fragment, qrModel }).
//   - src/composition.mjs binds it to the Aamantra HTML builder (src/html.mjs): production path.
//   - src/react-oracle.mjs binds it to React: test oracle only.

// Which sections each surface supports (section registry, §9).
export const SURFACE_SECTIONS = {
  web: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp', 'sample'],
  a5: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp', 'qr'],
  a4: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp', 'qr'],
  story: ['head', 'photo', 'couple', 'main-event', 'sample'],
  portrait: ['head', 'couple', 'main-event', 'sample'],
  og: ['og', 'sample'],
};

export function createComposition({ h, Fragment, qrModel }) {
  // QR (print surfaces only): vector path, white quiet zone, sized in mm by attributes (no style=, M2).
  const Qr = ({ url }) => {
    const m = qrModel(url); const q = m.quietZone;
    return h('figure', { className: 'qr', 'data-section': 'qr' },
      h('svg', { className: 'qr-code', viewBox: `${-q} ${-q} ${m.totalModules} ${m.totalModules}`, width: `${m.totalMm}mm`, height: `${m.totalMm}mm`, role: 'img', 'aria-label': url, 'data-qr-version': m.version },
        h('rect', { x: -q, y: -q, width: m.totalModules, height: m.totalModules, fill: '#ffffff' }),
        h('path', { d: m.path, fill: '#000000' })));
  };
  // Language rule (PO decision 14 Dec 2026): every text container declares its language explicitly.
  // The article carries lang/dir and every element that holds text carries lang as well, so no
  // surface depends on inheritance from a shell's <html lang> (Marathi must always resolve to "mr").
  function Invitation({ idoc, locale, surface, assetUrl, hidden = false }) {
    const t = (v) => v[locale];
    const L = { lang: locale };
    const has = (s) => SURFACE_SECTIONS[surface].includes(s);
    const main = idoc.events.find((e) => e.name.en.startsWith('Wedding')) ?? idoc.events[0];
    const event = (e, i) => h('li', { className: 'event', key: i, 'data-section': `event-${i}` },
      h('p', { className: 'event-name', ...L }, t(e.name)), h('p', { className: 'event-when', ...L }, `${t(e.date)} · ${t(e.time)}`), h('p', { className: 'event-venue', ...L }, t(e.venue)));
    return h('article', { className: `inv surface-${surface} locale-${locale}`, lang: locale, dir: 'ltr', hidden: hidden || undefined, 'data-locale': locale },
      has('og') && h('section', { className: 'og', 'data-section': 'og' },
        h('p', { className: 'title', ...L }, t(idoc.title)),
        h('p', { className: 'names', ...L }, `${t(idoc.bride)} & ${t(idoc.groom)}`),
        h('p', { className: 'event-when', ...L }, t(main.date))),
      has('head') && h('header', { className: 'inv-head', 'data-section': 'head' },
        h('p', { className: 'invocation', ...L }, t(idoc.invocation)), h('h1', { className: 'title', ...L }, t(idoc.title))),
      has('photo') && idoc.photo && h('figure', { className: 'photo', 'data-section': 'photo' },
        h('img', { className: `photo-img focal-${idoc.photo.focal}`, src: assetUrl(idoc.photo.assetId, 960), alt: t(idoc.photo.alt), ...L, width: 960, height: 640, decoding: 'sync' })),
      has('couple') && h('section', { className: 'couple', 'data-section': 'couple' },
        h('p', { className: 'name', ...L }, t(idoc.bride)), h('p', { className: 'parents', ...L }, t(idoc.brideParents)),
        h('p', { className: 'amp', 'aria-hidden': 'true', ...L }, '&'),
        h('p', { className: 'name', ...L }, t(idoc.groom)), h('p', { className: 'parents', ...L }, t(idoc.groomParents))),
      has('message') && h('section', { className: 'message', 'data-section': 'message' }, h('p', L, t(idoc.message))),
      has('events') && h('section', { className: 'events', 'data-section': 'events' }, h('ul', null, idoc.events.map(event))),
      has('main-event') && h('section', { className: 'events', 'data-section': 'events' }, h('ul', null, event(main, 0))),
      has('family') && idoc.family.length > 0 && h('section', { className: 'family', 'data-section': 'family' },
        h('h2', L, t(idoc.familyTitle)), h('ul', null, idoc.family.map((f, i) => h('li', { key: i, ...L }, t(f))))),
      has('rsvp') && h('footer', { className: 'rsvp', 'data-section': 'rsvp' }, h('p', L, t(idoc.rsvp))),
      has('qr') && idoc.shareUrl && h(Qr, { url: idoc.shareUrl }),
      has('sample') && h('p', { className: 'sample-label', 'data-section': 'sample', ...L }, t(idoc.sample)));
  }
  const compositionElement = ({ idoc, locales, surface, assetUrl, active }) =>
    h(Fragment, null, ...locales.map((l) => h(Invitation, { key: l, idoc, locale: l, surface, assetUrl, hidden: active !== undefined && l !== active })));
  return { Invitation, compositionElement };
}
