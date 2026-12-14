// Raster comparison helpers for V1 (shaping) — the two inputs are rasterised by the
// same engine, so differences indicate shaping/positioning, not antialiasing.
import { PNG } from 'pngjs';

export function crop(png, x, y, w, h) {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  w = Math.min(png.width - x, Math.round(w)); h = Math.min(png.height - y, Math.round(h));
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(png, out, x, y, w, h, 0, 0);
  return out;
}

export function inkMask(png, cut = 160) {
  const { width: w, height: h, data } = png; const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const l = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]; m[i] = l < cut ? 1 : 0; }
  return { w, h, m };
}

export function bbox({ w, h, m }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function sub(mask, b) {
  const out = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) out[y * b.w + x] = mask.m[(y + b.y0) * mask.w + x + b.x0];
  return { w: b.w, h: b.h, m: out };
}

function dilate({ w, h, m }, r = 1) {
  const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x])
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) o[Y * w + X] = 1; }
  return { w, h, m: o };
}

// Returns { ok, reason, dw, dh, mismatch, inkA, inkB }.
export function compareInk(pngA, pngB, { sizeTol = 4, ratioTol = 0.02, r = 1 } = {}) {
  const A = inkMask(pngA), B = inkMask(pngB);
  const ba = bbox(A), bb = bbox(B);
  if (!ba || !bb) return { ok: false, reason: !ba && !bb ? 'no-ink-both' : !ba ? 'no-ink-chromium' : 'no-ink-reference' };
  const dw = ba.w - bb.w, dh = ba.h - bb.h;
  const a = sub(A, ba), b = sub(B, bb);
  const W = Math.max(a.w, b.w) + 4, H = Math.max(a.h, b.h) + 4;
  const place = (s, ox, oy) => { const m = new Uint8Array(W * H); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.m[y * s.w + x]) m[(y + oy) * W + x + ox] = 1; return { w: W, h: H, m }; };
  const pa = place(a, 2, 2); const da = dilate(pa, r);
  let best = null;
  for (let oy = 1; oy <= 3; oy++) for (let ox = 1; ox <= 3; ox++) {
    const pb = place(b, ox, oy); const db = dilate(pb, r);
    let mis = 0, ia = 0, ib = 0;
    for (let i = 0; i < W * H; i++) { if (pa.m[i]) { ia++; if (!db.m[i]) mis++; } if (pb.m[i]) { ib++; if (!da.m[i]) mis++; } }
    const ratio = mis / Math.max(1, ia + ib);
    if (!best || ratio < best.ratio) best = { ratio, mis, ia, ib };
  }
  const sizeBad = Math.abs(dw) > sizeTol || Math.abs(dh) > sizeTol;
  const ok = !sizeBad && best.ratio <= ratioTol;
  return { ok, reason: ok ? null : sizeBad ? 'size' : 'shape', dw, dh, mismatch: +best.ratio.toFixed(4), inkA: best.ia, inkB: best.ib };
}

export function sideBySide(a, b) {
  const W = a.width + b.width + 12, H = Math.max(a.height, b.height);
  const out = new PNG({ width: W, height: H }); out.data.fill(255);
  PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
  PNG.bitblt(b, out, 0, 0, b.width, b.height, a.width + 12, 0);
  for (let y = 0; y < H; y++) for (let x = a.width + 4; x < a.width + 8; x++) { const i = (y * W + x) * 4; out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 0; }
  return out;
}

// Word-wise comparison: split each ink image at blank column runs (>= gap px), and compare
// segment pairs independently, so sub-pixel advance drift across long lines is not flagged,
// while a wrong glyph/mark inside a word still is.
function segments(png, gap) {
  const M = inkMask(png); const b = bbox(M); if (!b) return [];
  const cols = []; for (let x = b.x0; x <= b.x1; x++) { let any = 0; for (let y = b.y0; y <= b.y1; y++) if (M.m[y * M.w + x]) { any = 1; break; } cols.push(any); }
  const segs = []; let start = null, blank = 0;
  cols.forEach((v, i) => { if (v) { if (start === null) start = i; blank = 0; } else if (start !== null) { blank++; if (blank >= gap) { segs.push([start, i - blank]); start = null; blank = 0; } } });
  if (start !== null) segs.push([start, cols.length - 1 - blank]);
  return segs.map(([s, e]) => crop(png, b.x0 + s - 2, 0, e - s + 5, png.height));
}
export function compareWords(pngA, pngB, opts = {}) {
  const whole = compareInk(pngA, pngB, opts);
  if (whole.ok) return { ...whole, mode: 'whole' };
  const gap = opts.gap ?? 10;
  const A = segments(pngA, gap), B = segments(pngB, gap);
  if (A.length !== B.length || A.length < 2) return { ...whole, mode: 'whole', segA: A.length, segB: B.length };
  const per = A.map((a, i) => compareInk(a, B[i], opts));
  const bad = per.map((p, i) => (p.ok ? -1 : i)).filter((i) => i >= 0);
  return { ok: bad.length === 0, reason: bad.length ? 'segment' : null, mode: 'words', segments: A.length, badSegments: bad, worst: Math.max(...per.map((p) => p.mismatch ?? 1)), dw: whole.dw, dh: whole.dh, mismatch: whole.mismatch };
}
