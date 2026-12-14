// Synthetic test image (no photo, no licence question): a generated gradient with shapes.
// "Private store" = a local folder standing in for the private Blob store (D2).
import fs from 'node:fs'; import path from 'node:path'; import { PNG } from 'pngjs';
export const STORE = path.resolve(import.meta.dirname, '../out/private-store');
export function makeImage(w, h) {
  const p = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, u = x / w, v = y / h;
    const d1 = Math.hypot(u - 0.35, v - 0.5), d2 = Math.hypot(u - 0.65, v - 0.5);
    const ring = Math.abs(d1 - 0.22) < 0.012 || Math.abs(d2 - 0.22) < 0.012;
    p.data[i] = ring ? 138 : 255 - 60 * v; p.data[i + 1] = ring ? 43 : 214 - 90 * u * v; p.data[i + 2] = ring ? 26 : 160 + 60 * u; p.data[i + 3] = 255;
  }
  return PNG.sync.write(p);
}
export function ensureAssets() {
  fs.mkdirSync(STORE, { recursive: true });
  for (const w of [480, 960, 1600]) { const f = path.join(STORE, `asset-couple-01-${w}.png`); if (!fs.existsSync(f)) fs.writeFileSync(f, makeImage(w, Math.round(w * 2 / 3))); }
}
export async function getAsset(id) {
  const f = path.join(STORE, `${id}-960.png`);
  return fs.existsSync(f) ? { body: fs.readFileSync(f), contentType: 'image/png' } : null;
}
