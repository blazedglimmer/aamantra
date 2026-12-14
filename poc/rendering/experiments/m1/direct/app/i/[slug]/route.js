// Guest page: static HTML from a cached Route Handler (SYSTEM-ARCHITECTURE §6.2).
import { getGuestHtml, SLUGS } from '../../../lib/data.mjs';
import { csp } from '../../../lib/web-shell.mjs';

const BASE = process.env.POC_PUBLIC_BASE ?? 'http://localhost:3100';
const MEDIA_ORIGIN = process.env.POC_MEDIA_ORIGIN ?? BASE;
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': csp(MEDIA_ORIGIN),
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

// F1 and F2 are known at build time; F3 slugs are only known at runtime (like a new publication).
export async function generateStaticParams() {
  return SLUGS.filter((s) => !s.startsWith('f3-')).map((slug) => ({ slug }));
}

export async function GET(_req, { params }) {
  const { slug } = await params;
  const html = await getGuestHtml(slug, BASE);
  if (!html) return new Response('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found</title></head><body><p>Not found</p></body></html>', { status: 404, headers: HEADERS });
  return new Response(html, { headers: HEADERS });
}
