// QR codes (D23). Library: lean-qr 2.7.4, exact pin, approved by the PO (14 Dec 2026).
// Policy (PoC defaults, to be confirmed by the designer and print shops): ECC Q, symbol >= 20 mm
// (modules only; the quiet zone is extra), 4-module quiet zone. The decoder (zxing-wasm) is a
// test-only devDependency and never imported here.
import { generate, correction } from "lean-qr";

export const QR_POLICY = Object.freeze({ ecc: "Q", minSymbolMm: 20, quietZoneModules: 4 });

export type QrModel = { text: string; version: number; size: number; quietZone: number; totalModules: number; totalMm: number; path: string; get: (x: number, y: number) => boolean };

export function qrModel(text: string): QrModel {
  const code = generate(String(text), { minCorrectionLevel: correction.Q, maxCorrectionLevel: correction.Q });
  const n = code.size;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n;) {
      if (!code.get(x, y)) { x++; continue; }
      let e = x;
      while (e < n && code.get(e, y)) e++;
      d += `M${x} ${y}h${e - x}v1h${x - e}z`;
      x = e;
    }
  }
  const q = QR_POLICY.quietZoneModules;
  const totalModules = n + 2 * q;
  const totalMm = Math.ceil(((QR_POLICY.minSymbolMm * totalModules) / n) * 1000) / 1000;
  return { text: String(text), version: (n - 17) / 4, size: n, quietZone: q, totalModules, totalMm, path: d, get: (x, y) => code.get(x, y) };
}

// Standalone SVG file (download). Black on white, quiet zone included.
export function qrSvg(text: string) {
  const m = qrModel(text);
  const q = m.quietZone;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-q} ${-q} ${m.totalModules} ${m.totalModules}" width="${m.totalMm}mm" height="${m.totalMm}mm" shape-rendering="crispEdges"><rect x="${-q}" y="${-q}" width="${m.totalModules}" height="${m.totalModules}" fill="#ffffff"/><path d="${m.path}" fill="#000000"/></svg>\n`;
}

// Raw 8-bit grayscale pixels at `scale` px per module (PNG encoding happens server-side with sharp).
export function qrPixels(text: string, scale = 12) {
  const m = qrModel(text);
  const side = m.totalModules * scale;
  const px = new Uint8Array(side * side).fill(255);
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) {
    if (!m.get(x, y)) continue;
    const ox = (x + m.quietZone) * scale, oy = (y + m.quietZone) * scale;
    for (let dy = 0; dy < scale; dy++) px.fill(0, (oy + dy) * side + ox, (oy + dy) * side + ox + scale);
  }
  return { width: side, height: side, pixels: px };
}
