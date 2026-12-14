// M1 option A: same simulated data layer and counters as guest-app/lib/data.mjs, but the
// composition is rendered by React Server Components (page.jsx), not by renderToStaticMarkup.
import { cacheLife, cacheTag } from 'next/cache';
import { FIXTURES } from './fixtures.mjs';
export const counters = (globalThis.__pocCounters ??= { dbQueries: 0, renders: 0, bySlug: {} });
export const SLUGS = Object.values(FIXTURES).flatMap((fx) => fx.locales.map((l) => `${fx.id.toLowerCase()}-${l}`));
export async function getIdoc(slug) {
  'use cache';
  cacheLife('max');
  cacheTag(`slug:${slug}`);
  counters.dbQueries++; (counters.bySlug[slug] ??= { db: 0, render: 0 }).db++;
  const [id, primary] = slug.split('-');
  const fx = FIXTURES[id?.toUpperCase()];
  if (!fx || !fx.locales.includes(primary)) return null;
  return { ...fx, locales: [primary, ...fx.locales.filter((l) => l !== primary)], primary };
}
