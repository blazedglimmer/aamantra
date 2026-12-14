// M1 option A: the guest page as a Server Component. The shared composition (React elements) is
// rendered by RSC directly; no react-dom/server import anywhere.
import { cacheLife, cacheTag } from 'next/cache';
import { notFound } from 'next/navigation';
import { compositionElement } from '../../../lib/composition-core.mjs';
import { counters, getIdoc, SLUGS } from '../../../lib/data-a.mjs';
const BASE = process.env.POC_PUBLIC_BASE ?? 'http://localhost:3100';

export async function generateStaticParams() {
  return SLUGS.filter((s) => !s.startsWith('f3-')).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const idoc = await getIdoc(slug);
  if (!idoc) return { robots: { index: false, follow: false } };
  const t = idoc.title[idoc.primary] ?? idoc.title.en;
  const canonical = `${BASE}/i/${slug}`;
  return {
    title: `${t} · ${idoc.bride.en} & ${idoc.groom.en} · Sample`,
    description: idoc.sample.en,
    robots: { index: false, follow: false },
    alternates: { canonical },
    openGraph: { title: `${idoc.bride.en} & ${idoc.groom.en} — ${idoc.sample.en}`, description: idoc.events[0].date.en, url: canonical,
      images: [{ url: `${BASE}/media/og-${slug}-v1.jpg`, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image' },
  };
}

async function CachedComposition({ slug }) {
  'use cache';
  cacheLife('max');
  cacheTag(`slug:${slug}`);
  const idoc = await getIdoc(slug);
  counters.renders++; counters.bySlug[slug].render++;
  return (
    <>
      <nav className="langs" aria-label="Language">
        {idoc.locales.map((l) => <a key={l} href={`?lang=${l}`} data-lang={l} lang={l}>{l.toUpperCase()}</a>)}
      </nav>
      {compositionElement({ idoc, locales: idoc.locales, surface: 'web', active: idoc.primary, assetUrl: (id, w) => `/media/${id}-${w}.png` })}
    </>
  );
}

export default async function Page({ params }) {
  const { slug } = await params;
  if (!(await getIdoc(slug))) notFound();
  return <CachedComposition slug={slug} />;
}
