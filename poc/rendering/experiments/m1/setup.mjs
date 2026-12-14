// M1 experiments: copies the shared, generated inputs from guest-app into each experiment app,
// so all three variants use the same fixtures, composition, hashed CSS/JS, fonts and media.
// Run `node scripts/prepare-guest-app.mjs` first (it generates guest-app/lib and guest-app/public).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const HERE = import.meta.dirname; const G = path.resolve(HERE, '../../guest-app');
const SHARED = ['lib/fixtures.mjs', 'lib/manifest.mjs', 'lib/composition-core.mjs', 'lib/web-shell.mjs'];
for (const app of ['direct', 'option-a', 'option-b']) {
  const A = path.join(HERE, app);
  fs.mkdirSync(path.join(A, 'lib'), { recursive: true });
  // Option B gets its React-free composition and shell from make-composition.sh instead.
  for (const f of SHARED) if (!(app === 'option-b' && /composition-core|web-shell/.test(f))) fs.copyFileSync(path.join(G, f), path.join(A, f));
  if (app === 'option-b') execFileSync('sh', [path.join(A, 'make-composition.sh')], { stdio: 'inherit' });
  fs.rmSync(path.join(A, 'public'), { recursive: true, force: true });
  fs.cpSync(path.join(G, 'public'), path.join(A, 'public'), { recursive: true });
  // The counters endpoint is identical in every variant (token-gated, 404 otherwise).
  fs.mkdirSync(path.join(A, 'app/internal/counters'), { recursive: true });
  fs.copyFileSync(path.join(G, 'app/internal/counters/route.js'), path.join(A, 'app/internal/counters/route.js'));
  fs.copyFileSync(path.join(HERE, 'next.config.mjs'), path.join(A, 'next.config.mjs'));
  console.log('prepared', app);
}
