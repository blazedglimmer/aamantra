import path from 'node:path';
/** PoC guest app: Cache Components on (SYSTEM-ARCHITECTURE §6.2). */
export default {
  cacheComponents: true,
  partialPrefetching: true, // new project: enable with Cache Components (Next.js 16.5 notice)
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  turbopack: { root: path.resolve(import.meta.dirname) },
  poweredByHeader: false,
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  async headers() {
    // No indexing anywhere in the PoC (INVITATION-RENDERING-ENGINE §8.1).
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
  },
};
