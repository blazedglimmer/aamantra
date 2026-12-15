# Print-shop validation checklist (Gate 1, groups R and P3)

> Aamantra rendering PoC · prepared 14 Dec 2026 · synthetic test content only (made-up names, venue and phone number)
> **P3 remains FAIL** until this physical validation is done and the PO decides. The files are raw Chromium output: no post-processing, no page-box correction (PO decision 14 Dec 2026).

## 1. Files to send

**Send the frozen copies in `report/evidence/print-shop-2026-12-14/`.** They are committed with a `SHA256SUMS` file, and their hashes equal those in `report/data/print-shop-files.json`.
- Check them before sending: run `sha256sum -c SHA256SUMS` in that folder.
- Never send a fresh render. `node scripts/print-shop-files.mjs` writes new files to `out/print-shop/`. Chromium stamps a creation date, so their bytes differ from the frozen set, though their pages are the same.
- If the files ever have to change, freeze a new dated folder. Never overwrite the old one.

| File | Size | Language | Pages (content + calibration) |
|---|---|---|---|
| `aamantra-poc-F1-mr-a5-print-shop-test.pdf` | A5 | Marathi | 2 + 1 |
| `aamantra-poc-F1-en-a5-print-shop-test.pdf` | A5 | English | 2 + 1 |
| `aamantra-poc-F2-mr-a5-print-shop-test.pdf` | A5 | Marathi (long family list) | 2 + 1 |
| `aamantra-poc-F2-en-a5-print-shop-test.pdf` | A5 | English (long family list) | 2 + 1 |
| `aamantra-poc-F3-mr-a5-print-shop-test.pdf` | A5 | Marathi (8 events) | 3 + 1 |
| `aamantra-poc-F3-en-a5-print-shop-test.pdf` | A5 | English (8 events) | 3 + 1 |
| `aamantra-poc-F1-mr-a4-print-shop-test.pdf` | A4 | Marathi | 1 + 1 |
| `aamantra-poc-F1-en-a4-print-shop-test.pdf` | A4 | English | 1 + 1 |
| `aamantra-poc-F2-mr-a4-print-shop-test.pdf` | A4 | Marathi | 2 + 1 |
| `aamantra-poc-F2-en-a4-print-shop-test.pdf` | A4 | English | 2 + 1 |
| `aamantra-poc-F3-mr-a4-print-shop-test.pdf` | A4 | Marathi | 2 + 1 |
| `aamantra-poc-F3-en-a4-print-shop-test.pdf` | A4 | English | 2 + 1 |

**Contents of each file:**
- **Content pages** are exactly the product print output. The script checks they are pixel-identical to a product render.
- **The last page is a calibration page.** It holds a 100 mm horizontal bar with 10 mm ticks, a 100 mm vertical bar, and two short lines at each corner.
  - **Test files only.** The marks exist only in `scripts/print-shop-files.mjs`, never in `src/`, so they cannot reach a product design or a customer export. The script refuses to run if calibration markup ever appears in the product print shell.
- **The QR code** is printed on the last content page of each file.
  - **Size:** a 20 mm symbol with a 4-module quiet zone, 24.85 mm in all.
  - **Error correction:** Q.
  - **Encoded address:** a synthetic `https://share.example/i/…` address. It is **not** the real share domain, so scanning it opens nothing. A successful test is that the phone **reads** the address.

## 2. What to tell the print shop (can be sent as is)

> These are test files for a print-quality check, not an order for distribution.
>
> **Page size.** The A5 page box (MediaBox) is **420.00 × 594.96 pt = 148.17 × 209.89 mm**, not exactly 148 × 210 mm. A4 is **594.96 × 841.92 pt = 209.89 × 297.01 mm**.
> - The files contain no TrimBox, BleedBox or CropBox, so your tools will read the MediaBox as the trim size.
> - The artwork is at 100% scale and anchored to the top-left corner.
> - On A5, the extra 0.17 mm is blank paper on the right edge. The missing 0.11 mm is cut from the bottom edge, inside a 16 mm margin.
>
> **Bleed.** There is none. All text and artwork are at least 6 mm inside the page.
>
> **Printing.** Please print at **100% (actual size), with no "fit to page"**, then trim to 148 × 210 mm (A5) or 210 × 297 mm (A4).

## 3. Checks per shop (2 local presses + 1 home printer)

Record each check for each file and each printer. "Mark" means the calibration page.

| # | Check | How | Pass |
|---|---|---|---|
| 1 | **Page recognition** | Does the preflight or RIP accept the file as A5 or A4? Does it warn about a non-standard size, then scale, centre or reject the file? | Accepted at 100% without scaling. Record any warning text exactly |
| 2 | **Scaling** | Measure the 100 mm horizontal bar and the 100 mm vertical bar with a steel rule. On the home printer, also print once with "Fit to page" | 100.0 ± 0.2 mm both ways at 100%. Record the "Fit to page" result separately |
| 3 | **Trim and margins** | After trimming, measure each corner line's distance from the nearest trimmed edge (expected values below). Also measure the content-page margins | Corner lines 6.0 mm ± the shop's trim tolerance. Content-page margins: A5 16 mm top and bottom, 14 mm left and right; A4 20 mm top and bottom, 18 mm left and right. Nothing inside the 6 mm safe zone is cut |
| 4 | **Imposition** | If the shop centres the page on the sheet, the artwork moves by half the size difference: about 0.08 mm across and 0.06 mm down on A5 | Within the shop's registration tolerance. Record the tolerance |
| 5 | **Text** | 9–10 pt body text, Marathi conjuncts and matras, honorific abbreviations | Legible; no broken or missing characters. Marathi text is also checked by the native reviewers (N1) |
| 6 | **Hairlines** | The 0.25 mm corner lines and the 10 mm ticks | All visible, none broken |
| 7 | **Colour and grayscale** | Print one file in colour and one in grayscale (home printer) | Colours acceptable to the designer; grayscale legible |
| 8 | **QR scan** | Scan with at least two phones (Android and iPhone) using the built-in camera, at arm's length and at about 15 cm | The phone shows `https://share.example/i/f1-sample` (or f2, f3). Record the phone model and OS version |
| 9 | **Photo** | The test photo on page 1 | Sharp, with no banding |

**Where the corner lines are.** The positions below are measured in each PDF from the page's top-left corner. Chromium snaps each line's edges to whole screen pixels, which moves them by up to about 0.1 mm.

| Size | Corner lines, from the top-left corner | Distance to a trimmed edge, if the shop trims from the top-left |
|---|---|---|
| A5 | Top and left lines at 6.10 mm. Right lines end at 142.07 mm from the left. Bottom lines end at 204.01 mm from the top | 6.10 mm top and left; 5.93 mm right (to 148 mm); 5.99 mm bottom (to 210 mm) |
| A4 | Top and left lines at 6.10 mm. Right lines end at 204.01 mm from the left. Bottom lines end at 291.04 mm from the top | 6.10 mm top and left; 5.99 mm right (to 210 mm); 5.96 mm bottom (to 297 mm) |

**If the shop centres the artwork instead:** add about 0.08 mm on the left and subtract it on the right on A5; the other offsets are below 0.06 mm.

## 4. What is recorded (in [PRINT-VALIDATION-LOG.md](PRINT-VALIDATION-LOG.md))

For each shop and printer, record:
- the shop or printer name and model, the paper, the date and who measured;
- the measurements and pass/fail result for each check above;
- photos of the calibration page next to a steel rule.

Results go into the Gate 1 report under group R and P3. **P3 cannot close on these files alone.** The PO decides how to resolve the ±0.1 pt page-box failure, using this evidence.

## 5. Quote request (ready for the PO to send; not sent)

**Status:** **not sent**, and no shop has been contacted.
- The PO sends it, or approves the next step, **after confirming the city**.
- It commits to nothing and costs nothing.
- Attach nothing with the first message. The files are sent only after a quote is accepted (§6).

> Hello. We would like a quote for a small **print-quality test**. It is not an order, and nothing will be distributed.
>
> **Files:** 12 PDF files, one copy of each, single-sided. In total:
> - **A5:** 6 files, 20 pages. Four files have 3 pages and two have 4.
> - **A4:** 6 files, 16 pages. Two files have 2 pages and four have 3.
>
> They contain sample invitation text in Marathi and English, a sample photo, a QR code, and a **calibration page** as the last page of each file.
>
> **Paper:** your standard invitation card; please name the type, gsm and finish. If cheap, add one extra set on plain 80–100 gsm paper.
>
> **Printing and scaling:**
> - Print at **100% (actual size)**.
> - **No "fit to page", no shrinking and no centring adjustments.**
> - If your software rescales or re-centres the files, please tell us rather than correcting it.
>
> **Page size:**
> - The A5 files measure **148.17 × 209.89 mm**, not exactly 148 × 210 mm. A4 measures 209.89 × 297.01 mm.
> - There is no bleed and no trim or bleed box; all content is at least 6 mm inside the page.
> - Please tell us **what size your preflight or RIP detects**, and quote **any warning text exactly**.
>
> **Trim:** to 148 × 210 mm (A5) and 210 × 297 mm (A4). Please state your trim tolerance.
>
> **Calibration page:**
> - Please print it at the same settings as the other pages.
> - It has two 100 mm bars and corner lines 6 mm from each edge. We will measure them after trimming.
>
> **QR code:**
> - Please print it **sharp and in solid black**, with no screening or dithering.
> - Keep the white margin around it clear.
> - We will test-scan it with phones.
>
> **Please tell us:**
> - the price per page or item, and the total;
> - the paper, and the printer or press model;
> - the size your preflight detects, and any warnings;
> - your trim tolerance;
> - the turnaround time;
> - collection, or the price of courier.
>
> We will confirm before you print anything.

**What the quote request leaves out:**
- **Personal details:** none, beyond the business contact used to send it.
- **Real content:** no customer, wedding or real names, and no real photographs. The files hold synthetic fixtures only.

### 5.1 Send package (after a quote is accepted and the PO approves)

| Item | Where |
|---|---|
| The 12 PDFs, exactly as frozen; never regenerated | `report/evidence/print-shop-2026-12-14/*.pdf` |
| Checksums. Run `sha256sum -c SHA256SUMS` in that folder before sending; all 12 must report OK | `report/evidence/print-shop-2026-12-14/SHA256SUMS` (same hashes as `report/data/print-shop-files.json`) |
| Instructions for the shop | §2 of this checklist |
| What to measure on return | §3 and §4 of this checklist; recorded in [PRINT-VALIDATION-LOG.md](PRINT-VALIDATION-LOG.md) |

## 6. Budget and approval

- **Budget.** All costs come from the PO-approved **₹60,000** for reviewers, printing, courier and devices (INFRASTRUCTURE §14). This one budget also pays the N1/N2 reviewers.
- **Quotes first.** **No order is placed until the quotes are collected and the PO confirms the remaining budget.** Spending so far is not recorded in the repository, so the remaining budget is unclear.
- **Ledger.** Every payment goes into the PoC ledger: date, payee (business name), amount and purpose.

## 7. Evidence handling

- **Originals.** Keep the frozen PDFs unchanged, and keep the physical prints until Gate 1 closes.
- **Where results go.** Measurements go in [PRINT-VALIDATION-LOG.md](PRINT-VALIDATION-LOG.md). Photos go in `report/evidence/print-validation/<shop-id>/`.
- **Photos.**
  - Photograph only the prints and the rule. No people, no screens showing personal accounts, no receipts with personal details.
  - **Strip location (EXIF GPS) and device-owner metadata before committing.**
- **Shops.** Record a shop by business name and city only. Do not record staff names or personal phone numbers.
- **Phones.** Record QR-scan phones by model and OS version only.
- **Physical results are recorded separately from the digital page-box test.** A good-looking print does not pass P3.
