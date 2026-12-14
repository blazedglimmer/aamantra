# Invitation rendering engine

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. Purpose and decisions
The rendering engine turns one invitation document (the IDoc) into every output: the guest web page, A5 and A4 PDFs, story and portrait PNGs and the link-preview (OG) image. Getting Indic text right in all of them is the product's core quality bar and its main technical risk. That is why the **rendering proof of concept (PoC) is the first piece of work** (W1–W3; Gate 1 on 20 Jan 2027 per the approved calendar, [MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md)).

**Decisions it carries** (details in [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md)):
- **D1:** one source for all outputs.
- **D2:** Chromium renders all Indic PDF/PNG/OG, never Satori or react-pdf.
- **D3:** the PoC chooses the renderer host.
- **D18:** language support levels.
- **D29:** no font subsetting at launch.
- **D34:** typography goldens in CI.
- **D39 (2.2):** draft exports use the same engine.
- **D47 (2.2):** renderer input and isolation. Chromium receives HTML through `page.setContent()`, not a URL, for draft and published exports alike.

**One engine for drafts and published versions (2.2):**
- the server builds the IDoc (from the draft, or from the approved version) and renders the **print shell** HTML;
- Chromium turns that HTML into PDF or PNG;
- a draft export streams back to the creator and is never stored;
- a published export is cached as an ExportArtifact;
- the token-gated `/internal/render` routes remain only as a development aid.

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

**What the PoC must cover, listed separately (2.2).** Each line is reported on its own at Gate 1:

| # | Aspect | Groups |
|---|---|---|
| 1 | Indic shaping in the browser and in Chromium output (mr, hi, gu, en) | V, N |
| 2 | PDF structure, embedded fonts, selectable text | P, X |
| 3 | **A4 and A5 layout:** page boxes, safe zone, deterministic page breaks | P3, P4 |
| 4 | **PNG output** (story and portrait) | I1 |
| 5 | **OG image and WhatsApp/Telegram/iMessage previews** | I2 (and S5) |
| 6 | Physical print | R |
| 7 | **Low-end Android:** a real entry-level device in Chrome and in the WhatsApp in-app browser | V4 (devices W) |
| 8 | Operations and cost of the chosen host | O |
| 9 | **The draft path:** the print shell through `page.setContent()` with request interception and no network access, plus parity with the web composition | M4 ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md)) |

**Hindi and Gujarati validated at L1 does not mean approved for the beta.** Customer availability needs L2 review ([PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md)) and a product-owner decision (#3).

## 3. Corpus and fonts

- **Fonts** (OFL), 2–3 candidates per script. Static and variable builds are compared, because variable fonts in PDF output are a known risk.
  - Devanagari: Tiro Devanagari Marathi, Tiro Devanagari Hindi, Noto Serif / Sans Devanagari, Mukta, Hind.
  - Gujarati: Noto Serif / Sans Gujarati, Rasa. *(Hind Vadodara was removed on 14 Dec 2026 by PO decision: it has no Gujarati digits, so Chromium filled them from an operating-system font.)*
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
  - 50 realistic names and long family lines. These are **common, made-up names, not data about real people** (PO decision 14 Dec 2026; §8.1).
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
| **X. Unicode extraction & copy/paste** | X1: `pdftotext` and pdf.js extraction compared with the NFC source, as exact-match rate and character error rate per script. X2: copy/paste into a text field from the 4 viewers | Automated + manual | Measured and reported. **Decision #15 (PO, 14 Dec 2026):** for the PoC fixtures, `pdftotext` (ActualText-aware, the primary tool) must reach exact-match rate 1.000 and CER 0; pdf.js is recorded separately as viewer compatibility (it ignores `/ActualText`, which is not a defect in the PDF). Text on the web page itself is always exact | **PoC fixture target** (#15); pdf.js informational |
| **N. Native review** | N1: Marathi, 2 reviewers, every surface including printed samples. N2: Hindi and Gujarati, 1 reviewer each, the corpus plus one composition (engine validation, L1) | Checklist: conjuncts, matras, reph, nukta, numerals, punctuation, honorific abbreviations, no line breaks inside aksharas | Zero shaping or rendering errors; style notes logged separately | **Mandatory** |
| **R. Physical print** | A5 and A4 in Marathi and English, at 2 local presses + 1 home printer (including grayscale) | Print-shop checklist | Legible at 9–10 pt; hairlines ≥ 0.25 pt; margins survive trimming; colours acceptable; QR codes scan; photos sharp | **Mandatory** (Marathi, English) |
| **I. Images & previews** | I1: PNG at exact dimensions, sRGB, story ≤ 1.5 MB, matching the PDF raster. I2: OG at 1200×630 JPEG ≤ 250 KB with an absolute URL and width/height tags; checked in real WhatsApp chats (Android + iOS), the Facebook Sharing Debugger, Telegram and iMessage; a new image appears after republish | Automated + manual | All pass | **Mandatory** |
| **O. Operations** | O1: 300 renders including 20 concurrent; p95 warm < 8 s, cold < 15 s; failures < 1%; ≥ 25% memory headroom. O2: 10 identical runs after rasterisation; cross-renderer differences documented. O3: measured cost per 1K renders | Scripts | Thresholds met | **Mandatory** for the selected host |
| **D. Draft path and isolation (2.2)** | D1: the print shell rendered through `page.setContent()` (A) or a Browser Run `html` body (B) produces the same PDF/PNG as the URL path. D2: request interception fulfils images from the private store and blocks every other origin; a test page that tries to fetch an external URL produces no request. D3: the compositions render correctly with JavaScript disabled; if one cannot, the reason is recorded. D4: no cookie or credential reaches the page | Scripts | D1, D2 and D4 pass; D3 recorded | **Mandatory** for the selected host; D3 decides whether the renderer runs with JS off |

**Decision rule:**
- Select the host that passes V, P, N, R, I, O and D. Group X informs decision #15.
- **If no host passes V and N for Marathi, stop and escalate** (fonts, features, commissioned fixes) before any design work.
- A Hindi or Gujarati failure at L1 does not block the English + Marathi beta. It does block those languages' later release, and is documented.

### 6.1 Clarifications to the criteria (PO decision 14 Dec 2026)
These clarify how the criteria are measured. No mandatory criterion is removed, and nothing is waived (condition 3).
- **V4 devices:** the exact models for each W category (§4) are named before day 1 and recorded in the report.
- **V, "unexplained":** a difference counts as explained only if it has a documented cause. Where shaping is involved, a native reviewer must confirm that cause.
- **D1, "same PDF/PNG":** identical after rasterising, within the determinism tolerance from O2. PDF bytes are never identical, because of timestamps and IDs.
- **I2, republish:** the `og:image` URL is versioned, so republishing produces a new URL, and a fresh share shows the new image. The report records each platform's cache behaviour. The Facebook Sharing Debugger needs a Facebook account.
- **N and R timing:** print files go to the shops on day 6. Gate 1 waits for the physical print review, so prints are never skipped. If the two Marathi reviewers disagree, any shaping error flagged by either counts as a defect; style questions go to the designer, and the PO decides.
- **M1–M4:** the measurement rules are in [SYSTEM-ARCHITECTURE §6.3](SYSTEM-ARCHITECTURE.md), including the M4 visual-parity method and its mandatory signed human review.
- **X:** ~~reported only; threshold set at Gate 1 from the measured data~~ **Decided 14 Dec 2026 (#15):** `pdftotext` primary, PoC fixture target exact-match 1.000 and CER 0; pdf.js recorded separately as viewer compatibility. PDF correctness and individual viewer compatibility are reported separately.
- **P3 (PO decision 14 Dec 2026):** the ±0.1 pt tolerance above is authoritative and unchanged. P3 stays FAIL until the cause is resolved and validated. PDFs are not post-processed and no PDF-manipulation library is added. Calibration marks (a 100 mm bar and 6 mm corner marks) appear **only** in the print-shop test files, never in product designs or customer exports. Physical validation is mandatory before P3 closes.

## 7. Chromium options: operational cost

Assumptions per render:
- 5 s active CPU, 8 s wall time, 3 GB memory;
- Browser Run is billed on ≈ 5 s of browser time;
- ≈ 9 renders per celebration.

| Option | Fixed | Variable per 1K renders | Monthly at 1K / 10K / 100K / 1M celebrations per yr | Ops burden | Notes |
|---|---|---|---|---|---|
| **A** Vercel Function + sparticuz | $0 (inside Vercel Pro) | ≈ $0.27 (CPU $0.14/h + memory $0.0116/GB-h, bom1 rates; sin1 🔍) | ≈ $0.2 / $2 / $20 / $200 | Low–medium: packaging, memory, cold starts | Documented by Vercel; 250 MB bundle limit (or the large-functions beta) |
| **B** Browser Run Quick Actions | $5/mo (Workers Paid, incl. 10 browser-hours ≈ 7,200 renders) | ≈ $0.125 beyond the included hours | ≈ $5 / $5–6 / $14 / $98 | Low | Managed Chromium (needs a nightly canary for drift); 30 requests/s; a Cloudflare account. Since 2.2 HTML is sent as the request body, so no public render URL is needed; whether private images can be supplied without a public URL (inlined as data URIs) is checked in group D 🔍 |
| **C** Cloud Run + Playwright | $0 within the free tier | ≈ $0.46 (Tier-1 rates; Mumbai tier 🔍) | ≈ $0 / $0–3 / $30 / $340 | Medium: container, scaling | Full control: pinned Chromium, system fonts, Ghostscript |
| **D** Trigger.dev | $10–50/mo plan | ≈ $0.71 | ≈ $10 / $10 / $55 / $530 | Low–medium | Doubles as a job queue later |
| **E** Always-on VM | ≈ $10–30/mo ⚠️ | ≈ $0 | ≈ $10–30 / $10–30 / $20–60 / $100–200 | High | Not for MVP |

**Conclusion:** rendering stays under ≈ $550/mo even at 1M celebrations a year, so fidelity, determinism, operational burden and vendor count decide. Default to **A** if it passes; otherwise **B**. **C** is kept for a press PDF later.

## 8. Deliverables and duration

- **Deliverables** (built after approval, under `poc/rendering/` on `main`; single-branch policy, PO decision 14 Dec 2026):
  - the corpus page and three fixture compositions;
  - render scripts for A, B, C, N1 and N2;
  - automated checks for groups V, P, X, I, O and D;
  - (2.2) the guest-page must-pass tests M1–M4 ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md)), which share the fixture compositions;
  - a report covering the criteria table, sample PDFs and PNGs, reviewer sign-offs and measured costs.
- **Duration:** solo **10–12 working days** (PO decision 14 Dec 2026; was 8–10 before group D and M1–M4 were added), plus waiting for prints and reviewers. Gate 1 lands on Wed 20 Jan 2027 ([MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md)). With a team, 5–6 days.
- **People:** 4 native reviewers (2 Marathi, 1 Hindi, 1 Gujarati), 2 print shops plus a home printer, and the designer.
- **Outputs:**
  - the renderer;
  - ≥ 2 passing fonts for Marathi/Devanagari and Latin, plus L1 results for Hindi and Gujarati;
  - safe-margin rules;
  - the OG approach;
  - the extraction metrics for decision #15.
- **Budget and spending ceilings:** [INFRASTRUCTURE-AND-COST-MODEL §14](INFRASTRUCTURE-AND-COST-MODEL.md).
- **The PoC start was authorised by the PO on 14 Dec 2026** ([OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md)). Cloud spending controls and isolation are in [INFRASTRUCTURE-AND-COST-MODEL §14.1](INFRASTRUCTURE-AND-COST-MODEL.md).

### 8.1 PoC environment security requirements (PO decision 14 Dec 2026)
The PoC has a public URL so link-preview (OG) tests can run. These rules keep that URL safe.

| Requirement | How |
|---|---|
| **Synthetic data only** | Made-up families, venues and phone numbers. Corpus names are realistic common names, not real people |
| **No real photos or personal data** | Only stock images whose licence allows this use, recorded in the report. No photos of family, friends or customers |
| **No production resources** | A separate Vercel project, private Blob store, Neon project (or local Postgres) and Cloudflare Worker. No production database or credentials are used. Secrets live only in the PoC project's environment. Tokens have minimal permissions, and every account uses 2FA |
| **Private media stays private** | Test images live only in the private store. The renderer fetches them server-side by request interception (D2). No public media URL is ever issued |
| **No public admin, debug or test endpoints** | The only public surface is the `/i/[slug]` test pages, their hashed static assets and the OG images. Render and test endpoints need a random bearer token and return 404 without it. They are switched off by an environment flag after the runs. No admin UI is built |
| **No indexing** | `X-Robots-Tag: noindex, nofollow` on every response, plus a `noindex` meta tag. Slugs are random and unlisted, and never linked from anywhere. robots.txt is **not** used to block, because it could stop the link-preview crawlers that I2 needs. This matches the production design (D15) |
| **Safe link-preview testing** | Pages and OG images show fixture content plus a visible "Sample – test invitation" label. Links are shared only in a private chat between the tester's own devices. The Facebook Sharing Debugger fetch is public, but the content is synthetic. If platforms keep cached previews after teardown, those previews contain nothing real |
| **No third-party scripts** | No analytics on PoC pages. The CSP is applied as designed |
| **Teardown** | Within 7 days of the Gate 1 decisions:<br>• delete the PoC Vercel project or deployments, Blob stores, Neon project, Cloudflare Worker and any Google Cloud project;<br>• revoke all tokens and cancel Workers Paid;<br>• keep Vercel Pro only if WP2 follows;<br>• archive the report and sample outputs (no secrets) on the PoC branch;<br>• check that every PoC URL returns 404;<br>• record a teardown checklist in the report |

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
- **Shells (2.2):** one composition, two shells.
  - The **web shell** links external CSS, fonts, images and the island script, and is served to guests ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md)).
  - The **print shell** is used for every PDF, PNG and OG render:
    - CSS inlined;
    - fonts embedded as data URIs from local files;
    - no scripts;
    - images referenced by asset ID through an internal URL scheme that the renderer intercepts.
- **Renderer input and isolation (2.2, D47; PENDING TECHNICAL VALIDATION, group D):**
  - Chromium receives the print-shell HTML via `page.setContent()`, never a public URL.
  - Request interception fulfils image requests from the private media store on the server side and blocks every other request. Browser Run (option B) receives images inlined as data URIs instead.
  - No cookies, credentials or storage tokens are ever exposed to the page.
  - JavaScript is disabled if group D3 passes.
- **Fonts:**
  - Self-hosted and pinned; never loaded from the network at render time (local files or data URIs).
  - 2 weights per script, per-script `unicode-range`, and the right `lang` attribute on every text run.
  - **Language rule (PO decision 14 Dec 2026):** every text container declares its language explicitly (`lang`) on every surface: web, print, OG images and email. Marathi content always carries `lang="mr"`. Without it, Chromium draws Hindi letterforms.
  - **No operating-system font fallback (PO decision 14 Dec 2026):** every character is covered by our own fonts. Gujarati digits come from Noto Sans Gujarati in engine-level tests. A regression test checks the fonts Chromium actually uses.
  - OpenType features (including `locl`) as the PoC validated them.
- **Text fit:** each design sets maximum lengths per field. When text overflows: shrink to the design's minimum size, then wrap, then flag the problem on the review step.
- **Print:** exact page boxes; 6 mm safe zone; no bleed in the MVP; sRGB; text ≥ 9 pt; hairlines ≥ 0.25 pt; the QR code at its minimum size with a quiet zone. **PoC QR test defaults (PO decision 14 Dec 2026):** error correction Q, a symbol of at least 20 mm, a 4-module quiet zone, generated with `lean-qr` 2.7.4 in the PoC only; the designer and print shops confirm them. The encoded URL is synthetic (`.example`) until decision #1.
- **Determinism:**
  - Before capture, wait for `document.fonts.ready` and for images to decode.
  - `@media print` disables motion.
  - No time-dependent content in exports.
- **API:**
  - `renderToPdf(html, preset)` and `renderToImage(html, preset)` (2.2: HTML input instead of a URL).
  - Idempotency key for published exports: (versionId, kind, locale, rendererVersion). Draft exports are not cached.
  - ≤ 3 retries; 15 s timeout; failures recorded on ExportArtifact (published) or returned to the creator (draft).
- **Tests:** typography goldens per locale, plus one snapshot per design surface (D34).

