# P3 (PDF page box): continued investigation, 19 Dec 2026

**P3 remains FAIL.**
- The tolerance stays ±0.1 pt; it is not relaxed.
- No PDF is post-processed.
- **Gate 1 remains OPEN.**

## What was new this time

Gate 1 (revision 3) swept every CSS and `page.pdf()` way of specifying size on Chromium 158. Its
model "round to whole points, then floor to 1/300 inch" fitted 340 of 340 measurements
(`poc/rendering/report/GATE-1-REVISION-3-REPORT.md` §5). This round adds:
1. **A newer engine:** Chrome for Testing **160.0.8195.19**.
2. **A second print pipeline:** `chrome-headless-shell` 160.0.8195.19, the separate old-headless
   binary, alongside full Chromium in new-headless mode.
3. **The production stylesheet path re-measured:** all four design candidates, through the product
   print shell (`npm run test:pdf`).

Reproduce: `node scripts/p3-probe.ts` (writes `.data/p3-probe.json`). It renders a blank test page
and touches no product code.

## Results

| Method | A5 (ISO 419.528 × 595.276 pt) | A4 (ISO 595.276 × 841.890 pt) |
|---|---|---|
| CSS `@page` in mm, in exact pt, or named (`A5`/`A4`): both engines | 420.00 × 594.96 (+0.472 / −0.316) | 594.96 × 841.92 (−0.316 / +0.030) |
| `page.pdf()` width/height in mm or in, or `format`: both engines | 420.00 × 595.92 (+0.472 / +0.644) | 595.92 × 841.92 (+0.644 / +0.030) |
| **Within ±0.1 pt** | **0 of 12** | **0 of 12** |

- Every box is a whole multiple of **0.24 pt (1/300 inch)**.
- The Gate 1 model predicts every value exactly:
  1. Chromium rounds the requested size to whole points.
  2. It then floors to 1/300 inch.

## Why no input can pass on this engine

Applying the model to each whole-point input near the target:

| Dimension | Target | Nearest results |
|---|---|---|
| A5 width | 419.528 | 419 → 418.80 (−0.728); **420 → 420.00 (+0.472)** |
| A5 height / A4 width | 595.276 | **595 → 594.96 (−0.316)**; 596 → 595.92 (+0.644) |
| A4 height | 841.890 | 842 → 841.92 (+0.030) ✔ |

The A5 width and the 595.276 dimension can never land within ±0.1 pt. The step between reachable
values is about 1 pt, and neither neighbour is close enough. A4 height is the only dimension that
passes.

## What this means (decisions, not engineering)

These are the only ways P3 can change. Each is a **product owner decision**, and none was taken.
1. **Physical validation:** approved 14 Dec 2026, **not started**. It shows whether a 0.3–0.5 pt box
   difference matters at print shops (page recognition, scaling, trim). The frozen files and
   checklist are ready in `poc/rendering/report/evidence/print-shop-2026-12-14/`.
2. **Different PDF engine** for print, not Chromium. This conflicts with accepted decision **D2** ("Chromium renders all Indic PDF/PNG/OG"). The alternatives tested in the PoC (react-pdf, Satori) mis-shape Marathi, so changing engines would need a new decision and new shaping evidence.
3. **Post-processing the MediaBox:** ruled out by the standing decision ("never post-processed").
4. **Changing the tolerance:** ruled out unless the PO decides it, on the physical evidence.

## Unchanged facts that matter for print

- **Content position:** the content stays exactly where the CSS puts it.
- **Safe zone:** the 6 mm safe zone is clean on every product PDF.
- **Scale:** the Gate 1 calibration bars measured 99.99 mm for 100 mm.
- **What the error is:** a page-box rounding difference, not a scaling error in the artwork.
