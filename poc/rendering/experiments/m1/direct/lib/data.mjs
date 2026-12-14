// Simulated data layer with instrumented counters (M3). "dbQueries" counts every call that
// would hit the database; "renders" counts every composition render.
import { cacheLife, cacheTag } from 'next/cache';
import { FIXTURES } from './fixtures.mjs';
import { webShell } from './web-shell.mjs';
import { ASSETS } from './manifest.mjs';
import { getRenderer } from './render.mjs';
export const counters = (globalThis.__pocCounters ??= { dbQueries: 0, renders: 0, bySlug: {} });

export const SLUGS = Object.values(FIXTURES).flatMap((fx) => fx.locales.map((l) => `${fx.id.toLowerCase()}-${l}`));

async function loadIdoc(slug) {
  counters.dbQueries++; (counters.bySlug[slug] ??= { db: 0, render: 0 }).db++;
  const [id, primary] = slug.split('-');
  const fx = FIXTURES[id?.toUpperCase()];
  if (!fx || !fx.locales.includes(primary)) return null;
  return { ...fx, locales: [primary, ...fx.locales.filter((l) => l !== primary)], primary };
}

export async function getGuestHtml(slug, base) {
  'use cache';
  cacheLife('max');
  cacheTag(`slug:${slug}`);
  const idoc = await loadIdoc(slug);
  if (!idoc) return null;
  counters.renders++; counters.bySlug[slug].render++;
  const renderToStaticMarkup = await getRenderer();
  return webShell({ renderToStaticMarkup, idoc, active: idoc.primary, cssHref: ASSETS.css, jsHref: ASSETS.js, mediaBase: '/media',
    canonical: `${base}/i/${slug}`, ogImage: `${base}/media/og-${slug}-v1.jpg` });
}
