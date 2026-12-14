# Physical print validation log (Gate 1: group R, P3 physical evidence)

> Aamantra rendering PoC · opened 14 Dec 2026 · PO approval for physical validation: 14 Dec 2026, within the ₹60,000 budget, synthetic fixtures only
> **Status: NOT STARTED.** No shop has been contacted and nothing has been spent. Procedure: [PRINT-SHOP-CHECKLIST.md](PRINT-SHOP-CHECKLIST.md). Files sent: `evidence/print-shop-2026-12-14/` (check with `SHA256SUMS`).

## A. Digital page-box test (P3), recorded separately and unchanged

| Measurement | A5 | A4 | Tolerance | Result |
|---|---|---|---|---|
| MediaBox, all product PDFs (`scripts/pdf-checks.mjs`) | 420.00 × 594.96 pt | 594.96 × 841.92 pt | ±0.1 pt (PO, 14 Dec 2026) | **FAIL** |

The physical results below **do not change this row**. P3 stays FAIL until the PO formally decides how to resolve it, using both sections.

## B. Quotes (before any order)

| Date | Shop (business name, city) | Items quoted | Paper | Press/printer | Preflight report on page size | Trim tolerance | Price (₹) | Turnaround | Decision |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

Budget check: remaining budget confirmed by the PO on ____ as ₹____. Total of the accepted quotes: ₹____.

## C. Print runs (one block per shop or printer)

### Run R-__: <shop business name, city> or <home printer model>

| Field | Value |
|---|---|
| Date, measured by (role only) | |
| Printer or press (make, model) | |
| RIP or print software, and version | |
| Paper (type, gsm, finish) | |
| Print settings (colour mode, quality, duplex, **scaling**: 100% or other) | |
| Page recognition (size detected, warnings: exact text) | |
| Scaling or centring applied by the shop | |
| Cropping (anything cut off?) | |
| Trim method and the shop's stated tolerance | |
| Files printed (from the frozen set; SHA-256 checked: yes/no) | |

**Calibration page** (steel rule; mm, to 0.1 mm):

| File | H bar (100) | V bar (100) | Top-left corner line to edge (6.10) | Top-right (A5 5.93 / A4 5.99) | Bottom-left (A5 5.99 / A4 5.96) | Bottom-right | Hairlines intact | Pass |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

**Content pages:**

| File | Margins (top/bottom/left/right, mm) | Anything in the 6 mm safe zone cut? | Text and Marathi legible | Photo | Colour / grayscale | Pass |
|---|---|---|---|---|---|---|
| | | | | | | |

**QR scans** (built-in camera; expected text = the file's `https://share.example/i/f*-sample`):

| File | Phone (model, OS version) | Arm's length | ~15 cm | Text read | Pass |
|---|---|---|---|---|---|
| | | | | | |

Photos: `evidence/print-validation/R-__/` (EXIF location removed: yes/no).

## D. Summary for the PO (filled in after all runs)

| Check | Shop 1 | Shop 2 | Home printer |
|---|---|---|---|
| Accepted at 100% without scaling | | | |
| 100 mm bars within ±0.2 mm | | | |
| Corner lines within trim tolerance | | | |
| Nothing in safe zone cut | | | |
| QR read on ≥ 2 phones | | | |

**Possible P3 resolutions, to be listed with this evidence for a separate PO decision.** They are not adopted, and are not to be implemented before that decision.
