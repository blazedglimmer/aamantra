// QR codes for print surfaces (PoC only; not in the production application). Library: lean-qr 2.7.4
// (MIT, no dependencies, exact pin), approved by the PO 14 Dec 2026.
// Test defaults (to be confirmed by the designer and print shops): error correction Q, a symbol of at
// least 20 mm (modules only, so the quiet zone comes on top), and a 4-module quiet zone.
// The canonical share URL is NOT decided (ADR-014): fixtures use synthetic https://share.example URLs.
import { generate, correction } from 'lean-qr';

export const QR_POLICY = Object.freeze({ ecc: 'Q', minSymbolMm: 20, quietZoneModules: 4 });

// Returns a plain, framework-independent model of the symbol: the composition draws it with h().
export function qrModel(text) {
  const code = generate(String(text), { minCorrectionLevel: correction.Q, maxCorrectionLevel: correction.Q });
  const n = code.size;
  // One path: a horizontal run of dark modules per segment ("M x y h len v 1 h -len z").
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n;) {
      if (!code.get(x, y)) { x++; continue; }
      let e = x; while (e < n && code.get(e, y)) e++;
      d += `M${x} ${y}h${e - x}v1h${x - e}z`; x = e;
    }
  }
  const q = QR_POLICY.quietZoneModules;
  const totalModules = n + 2 * q;
  const totalMm = (QR_POLICY.minSymbolMm * totalModules) / n;
  // Rounded UP to 0.001 mm so the symbol itself is never below the minimum.
  return { text: String(text), version: (n - 17) / 4, size: n, quietZone: q, totalModules, totalMm: Math.ceil(totalMm * 1000) / 1000, path: d };
}
