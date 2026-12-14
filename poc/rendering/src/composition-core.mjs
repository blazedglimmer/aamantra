// Composition elements only (no react-dom import). One server-safe composition (no hooks, no 'use client', no inline style) rendered to
// static HTML for every surface (SYSTEM-ARCHITECTURE §6.2, INVITATION-RENDERING-ENGINE §9).
import React from 'react';
const h = React.createElement;

// Which sections each surface supports (section registry, §9).
const SURFACE_SECTIONS = {
  web: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp', 'sample'],
  a5: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp'],
  a4: ['head', 'photo', 'couple', 'message', 'events', 'family', 'rsvp'],
  story: ['head', 'photo', 'couple', 'main-event', 'sample'],
  portrait: ['head', 'couple', 'main-event', 'sample'],
  og: ['og', 'sample'],
};

export function Invitation({ idoc, locale, surface, assetUrl, hidden = false }) {
  const t = (v) => v[locale];
  const has = (s) => SURFACE_SECTIONS[surface].includes(s);
  const main = idoc.events.find((e) => e.name.en.startsWith('Wedding')) ?? idoc.events[0];
  const event = (e, i) => h('li', { className: 'event', key: i, 'data-section': `event-${i}` },
    h('p', { className: 'event-name' }, t(e.name)), h('p', { className: 'event-when' }, `${t(e.date)} · ${t(e.time)}`), h('p', { className: 'event-venue' }, t(e.venue)));
  return h('article', { className: `inv surface-${surface} locale-${locale}`, lang: locale, dir: 'ltr', hidden: hidden || undefined, 'data-locale': locale },
    has('og') && h('section', { className: 'og', 'data-section': 'og' },
      h('p', { className: 'title' }, t(idoc.title)),
      h('p', { className: 'names' }, `${t(idoc.bride)} & ${t(idoc.groom)}`),
      h('p', { className: 'event-when' }, t(main.date))),
    has('head') && h('header', { className: 'inv-head', 'data-section': 'head' },
      h('p', { className: 'invocation' }, t(idoc.invocation)), h('h1', { className: 'title' }, t(idoc.title))),
    has('photo') && idoc.photo && h('figure', { className: 'photo', 'data-section': 'photo' },
      h('img', { className: `photo-img focal-${idoc.photo.focal}`, src: assetUrl(idoc.photo.assetId, 960), alt: t(idoc.photo.alt), width: 960, height: 640, decoding: 'sync' })),
    has('couple') && h('section', { className: 'couple', 'data-section': 'couple' },
      h('p', { className: 'name' }, t(idoc.bride)), h('p', { className: 'parents' }, t(idoc.brideParents)),
      h('p', { className: 'amp', 'aria-hidden': 'true' }, '&'),
      h('p', { className: 'name' }, t(idoc.groom)), h('p', { className: 'parents' }, t(idoc.groomParents))),
    has('message') && h('section', { className: 'message', 'data-section': 'message' }, h('p', null, t(idoc.message))),
    has('events') && h('section', { className: 'events', 'data-section': 'events' }, h('ul', null, idoc.events.map(event))),
    has('main-event') && h('section', { className: 'events', 'data-section': 'events' }, h('ul', null, event(main, 0))),
    has('family') && idoc.family.length > 0 && h('section', { className: 'family', 'data-section': 'family' },
      h('h2', null, t(idoc.familyTitle)), h('ul', null, idoc.family.map((f, i) => h('li', { key: i }, t(f))))),
    has('rsvp') && h('footer', { className: 'rsvp', 'data-section': 'rsvp' }, h('p', null, t(idoc.rsvp))),
    has('sample') && h('p', { className: 'sample-label', 'data-section': 'sample' }, t(idoc.sample)));
}

export const compositionElement = ({ idoc, locales, surface, assetUrl, active }) => (h(React.Fragment, null, ...locales.map((l) => h(Invitation, { key: l, idoc, locale: l, surface, assetUrl, hidden: active !== undefined && l !== active }))));
