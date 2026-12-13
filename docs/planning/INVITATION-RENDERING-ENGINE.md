# Invitation rendering engine

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. Purpose and decisions
The rendering engine turns one invitation document (the IDoc) into every output: the guest web page, A5 and A4 PDFs, story and portrait PNGs and the link-preview (OG) image. Getting Indic text right in all of them is the product's core quality bar and its main technical risk. That is why the **rendering proof of concept (PoC) is the first piece of work** (W1–W2, gate G1).

**Decisions it carries** (details in [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md)):
- **D1:** one source for all outputs.
- **D2:** Chromium renders all Indic PDF/PNG/OG, never Satori or react-pdf.
- **D3:** the PoC chooses the renderer host.
- **D18:** language support levels.
- **D29:** no font subsetting at launch.
- **D34:** typography goldens in CI.

**Language levels** ([PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md)):
- **The engine (L1)** must be proven for Marathi, Hindi, Gujarati and English.
- **Customers (L2)** get English and Marathi at beta.

## 2. Goal of the proof of concept

Before any production design code is written, prove with evidence that **one HTML/CSS composition** renders correctly in four places:
- (a) guests' browsers;
- (b) PDFs with embedded fonts and selectable text;
- (c) PNGs;
- (d) WhatsApp link previews.

What "correct" means:
- **All four scripts** must reach L1 (engine-validated).
- **Marathi and English** must reach the customer standard (L2 review depth).

The PoC also **chooses the Chromium host**. Final designs and the production pipeline are out of scope.

## 3. Corpus and fonts

- **Fonts** (OFL), 2–3 candidates per script. Static and variable builds are compared, because variable fonts in PDF output are a known risk.
  - Devanagari: Tiro Devanagari Marathi, Tiro Devanagari Hindi, Noto Serif / Sans Devanagari, Mukta, Hind.
  - Gujarati: Noto Serif / Sans Gujarati, Hind Vadodara, Rasa.
  - Latin: one serif and one sans pairing.
- **Corpus** (≈ 150 strings, each tagged `lang="mr" | "hi" | "gu" | "en"`; Marathi carries the most real-world strings):
  - Conjuncts: क्ष त्र ज्ञ श्र द्ध द्व द्य ह्म ह्न क्त स्त्र ष्ट्र; Gujarati ક્ષ જ્ઞ શ્ર દ્ધ દ્ર ત્ર સ્ત્ર.
  - Reph and half forms: र्क र्म धर्म कार्यक्रम; Gujarati ર્ક ધર્મ.
  - Pre-base matras: कि कृ प्रि; Gujarati કિ.
  - Nukta, avagraha and diacritics: ज़ फ़ ऽ ं ँ ः.
  - Marathi specifics: ळ; eyelash ra र्‍य; Marathi forms of श/ल under `lang="mr"` (depends on the font's `locl`).
  - Punctuation and abbreviations: । ॥ ॐ ₹; चि.सौ.कां., श्री., सौ., कै., डॉ.
  - Digits: ०–९, ૦–૯, 0–9.
  - Date and time phrases in each language.
  - 50 real names and long family lines.
  - Mixed-script lines, ZWJ/ZWNJ cases, and English with diacritics and typographic quotes.
- **References:**
  - HarfBuzz `hb-shape` (glyphs and clusters) and `hb-view` (reference rasters), using the same font, features, language and size;
  - native-speaker sign-off.

## 4. What is compared

| ID | Renderer | Role |
|---|---|---|
| A | Vercel Function (Node, Fluid) + `@sparticuz/chromium` + `puppeteer-core`, 3 GB memory | Candidate. Preferred if it passes, because it adds no vendor |
| B | Cloudflare Browser Run Quick Actions (`/pdf`, `/screenshot`) | Candidate |
| C | Playwright container (Cloud Run in Mumbai, pinned Chromium, system fonts) | Control, and the future press-PDF path |
| N1 | `next/og` ImageResponse (Satori) | **Negative control**, expected to fail on Indic |
| N2 | `@react-pdf/renderer` | **Negative control**, expected to fail on Indic |
| W | Real devices: low-end and mid Android Chrome, Samsung Internet, WhatsApp in-app browser (Android), iOS Safari, WhatsApp on iOS | Guest-side correctness |

## 5. Why glyph IDs and text extraction cannot prove correctness on their own

- **Renumbered glyphs:** PDF fonts are subset, and glyph IDs may be renumbered in the subset. Comparing them with the original font's IDs means mapping back through the CID/GID map or by matching outlines, which depends on the tool.
- **Glyph IDs say nothing about position.** Correct glyphs can still be misplaced (mark offsets come from GPOS). Equally, visually identical shaping can use different glyph sequences, for example through alternate ligature paths in another font version.
- **Different segmentation:** Chromium and `hb-shape` split runs, break lines and justify differently, so their sequences must be aligned before they can be compared.
- **Extraction can be wrong when the page is right.** Text extraction depends on ToUnicode maps:
  - one conjunct glyph maps to several characters;
  - a pre-base matra (ि) is drawn before the consonant it follows logically;
  - Chromium may not emit ActualText.

  So extracted text can be wrong even when the page looks perfect, and results differ between viewers.
- **Therefore:** glyph comparison is a **triage signal**, extraction is a **quality metric**, and **visual correctness, confirmed by native review, is the mandatory test.**

## 6. Acceptance criteria

| Group | Checks | Method | Pass rule | Role |
|---|---|---|---|---|
| **V. Visual shaping** | V1: raster comparison of every corpus string against the HarfBuzz reference render. V2: glyph-sequence comparison where it can be extracted, as triage. V3: the negative controls (N1, N2) must be flagged by V1/V2. V4: web rendering on the W devices, including at 200% text size | Automated + human triage | Every flagged difference triaged; zero unexplained differences; both negative controls detected; zero device defects | **Mandatory** |
| **P. PDF structure** | P1: all fonts embedded and subset, no Type 3, no unexpected fallback (`pdffonts`), every code point covered by the intended font (fontTools cmap check, so no `.notdef`). P2: text is real text, selectable in Acrobat, Chrome, Preview and an Android viewer. P3: page boxes A5 419.53×595.28 pt and A4 595.28×841.89 pt (±0.1 pt), with an empty 6 mm safe zone (raster check). P4: page breaks are deterministic for 3 fixtures (short; long family lists; 8 events) | Automated + manual selection | All pass | **Mandatory** |
| **X. Unicode extraction & copy/paste** | X1: `pdftotext` and pdf.js extraction compared with the NFC source, as exact-match rate and character error rate per script. X2: copy/paste into a text field from the 4 viewers | Automated + manual | Measured and reported. **The threshold is set by the PO** (decision #15). Text on the web page itself is always exact | **Quality metric**, not a gate unless the PO sets one |
| **N. Native review** | N1: Marathi, 2 reviewers, every surface including printed samples. N2: Hindi and Gujarati, 1 reviewer each, the corpus plus one composition (engine validation, L1) | Checklist: conjuncts, matras, reph, nukta, numerals, punctuation, honorific abbreviations, no line breaks inside aksharas | Zero shaping or rendering errors; style notes logged separately | **Mandatory** |
| **R. Physical print** | A5 and A4 in Marathi and English, at 2 local presses + 1 home printer (including grayscale) | Print-shop checklist | Legible at 9–10 pt; hairlines ≥ 0.25 pt; margins survive trimming; colours acceptable; QR codes scan; photos sharp | **Mandatory** (Marathi, English) |
| **I. Images & previews** | I1: PNG at exact dimensions, sRGB, story ≤ 1.5 MB, matching the PDF raster. I2: OG at 1200×630 JPEG ≤ 250 KB with an absolute URL and width/height tags; checked in real WhatsApp chats (Android + iOS), the Facebook Sharing Debugger, Telegram and iMessage; a new image appears after republish | Automated + manual | All pass | **Mandatory** |
| **O. Operations** | O1: 300 renders including 20 concurrent; p95 warm < 8 s, cold < 15 s; failures < 1%; ≥ 25% memory headroom. O2: 10 identical runs after rasterisation; cross-renderer differences documented. O3: measured cost per 1K renders | Scripts | Thresholds met | **Mandatory** for the selected host |

**Decision rule:**
- Select the host that passes V, P, N, R, I and O. Group X informs decision #15.
- **If no host passes V and N for Marathi, stop and escalate** (fonts, features, commissioned fixes) before any design work.
- A Hindi or Gujarati failure at L1 does not block the English + Marathi beta. It does block those languages' later release, and is documented.

## 7. Chromium options: operational cost

Assumptions per render:
- 5 s active CPU, 8 s wall time, 3 GB memory;
- Browser Run is billed on ≈ 5 s of browser time;
- ≈ 9 renders per celebration.

| Option | Fixed | Variable per 1K renders | Monthly at 1K / 10K / 100K / 1M celebrations per yr | Ops burden | Notes |
|---|---|---|---|---|---|
| **A** Vercel Function + sparticuz | $0 (inside Vercel Pro) | ≈ $0.27 (CPU $0.14/h + memory $0.0116/GB-h, bom1 rates; sin1 🔍) | ≈ $0.2 / $2 / $20 / $200 | Low–medium: packaging, memory, cold starts | Documented by Vercel; 250 MB bundle limit (or the large-functions beta) |
| **B** Browser Run Quick Actions | $5/mo (Workers Paid, incl. 10 browser-hours ≈ 7,200 renders) | ≈ $0.125 beyond the included hours | ≈ $5 / $5–6 / $14 / $98 | Low | Managed Chromium (needs a nightly canary for drift); 30 requests/s; needs public signed render URLs and a Cloudflare account |
| **C** Cloud Run + Playwright | $0 within the free tier | ≈ $0.46 (Tier-1 rates; Mumbai tier 🔍) | ≈ $0 / $0–3 / $30 / $340 | Medium: container, scaling | Full control: pinned Chromium, system fonts, Ghostscript |
| **D** Trigger.dev | $10–50/mo plan | ≈ $0.71 | ≈ $10 / $10 / $55 / $530 | Low–medium | Doubles as a job queue later |
| **E** Always-on VM | ≈ $10–30/mo ⚠️ | ≈ $0 | ≈ $10–30 / $10–30 / $20–60 / $100–200 | High | Not for MVP |

**Conclusion:** rendering stays under ≈ $550/mo even at 1M celebrations a year, so fidelity, determinism, operational burden and vendor count decide. Default to **A** if it passes; otherwise **B**. **C** is kept for a press PDF later.

## 8. Deliverables and duration

- **Deliverables** (built after approval, on a branch):
  - the corpus page and three fixture compositions;
  - render scripts for A, B, C, N1 and N2;
  - automated checks for groups V, P, X, I and O;
  - a report covering the criteria table, sample PDFs and PNGs, reviewer sign-offs and measured costs.
- **Duration:** solo 8–10 working days; with a team 5–6 days.
- **People:** 4 native reviewers (2 Marathi, 1 Hindi, 1 Gujarati), 2 print shops plus a home printer, and the designer.
- **Outputs:**
  - the renderer;
  - ≥ 2 passing fonts for Marathi/Devanagari and Latin, plus L1 results for Hindi and Gujarati;
  - safe-margin rules;
  - the OG approach;
  - the extraction metrics for decision #15.

## 9. Rendering contract

- **IDoc** (versioned by `idocSchema`):
  - resolved content in each locale;
  - design key and options;
  - section list with visibility and order;
  - asset IDs, never URLs;
  - the event list with resolved time phrases;
  - `locales` (must be a subset of the customer-enabled locales at publish; the renderer itself accepts every L1 locale, for testing);
  - `rendererVersion`.
- **Surfaces:** web, print A5, print A4, PNG story, PNG portrait, OG. Each section in the registry declares which surfaces it supports.
- **Fonts:**
  - Self-hosted and pinned; never loaded from the network at render time.
  - 2 weights per script, per-script `unicode-range`, and the right `lang` attribute on every text run.
  - OpenType features (including `locl`) as the PoC validated them.
- **Text fit:** each design sets maximum lengths per field. When text overflows: shrink to the design's minimum size, then wrap, then flag the problem on the review step.
- **Print:** exact page boxes; 6 mm safe zone; no bleed in the MVP; sRGB; text ≥ 9 pt; hairlines ≥ 0.25 pt; the QR code at its minimum size with a quiet zone.
- **Determinism:**
  - Before capture, wait for `document.fonts.ready` and for images to decode.
  - `@media print` disables motion.
  - No time-dependent content in exports.
- **API:**
  - `renderToPdf(url, preset)` and `renderToImage(url, preset)`.
  - Idempotency key: (versionId, kind, locale, rendererVersion).
  - ≤ 3 retries; 15 s timeout; failures recorded on ExportArtifact.
- **Tests:** typography goldens per locale, plus one snapshot per design surface (D34).

