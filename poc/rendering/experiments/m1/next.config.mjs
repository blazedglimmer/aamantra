// Shared config for the M1 experiment apps (copied into each app by setup.mjs).
// Same settings as guest-app/next.config.mjs; the workspace root is experiments/m1 (shared node_modules).
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const MEDIA_ORIGIN = process.env.POC_MEDIA_ORIGIN ?? 'http://localhost:3100';
// Exactly the SECURITY-AND-PRIVACY §2 policy (same string as src/web-shell.mjs CSP_TEMPLATE).
const CSP = `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' ${MEDIA_ORIGIN} data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests`;
export default {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: ROOT,
  turbopack: { root: ROOT },
  poweredByHeader: false,
  // Option A only: Next.js's experimental hash-based alternative to nonces (content-security-policy.md).
  ...(process.env.POC_SRI === '1' ? { experimental: { sri: { algorithm: 'sha256' } } } : {}),
  async headers() {
    const h = [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
    // Route handlers set their own CSP. A page.tsx cannot, so option A sets it here (static header).
    if (process.env.POC_PAGE_CSP === '1') h.push({ source: '/i/:slug', headers: [{ key: 'Content-Security-Policy', value: CSP }] });
    return h;
  },
};
