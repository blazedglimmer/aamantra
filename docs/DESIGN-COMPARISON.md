# Design candidates: engineering comparison for the Gate 2 study

**Status: all four designs are CANDIDATES (`CANDIDATE_PENDING_GATE_2`). None is approved, and the
final two are not selected.**
- The choice of the two MVP designs is **PENDING PRODUCT OWNER DECISION #20**. It is taken at
  Gate 2 (19 Feb 2027, baseline W6) on study evidence (UX §5).
- This document records **engineering facts only**. It does not score beauty, cultural relevance,
  clarity or "feels like us"; those come from participants, the designer and cultural reviewers.

Recorded 19 Dec 2026 from the local build.

## What each candidate is

| | A, Akshar | C, Utsav Line | D, Mudra | G, Patrika (control) |
|---|---|---|---|---|
| Registry key | `akshar` | `utsav` | `mudra` | `patrika` |
| Study role (UX §4.1) | Typography-led | Itinerary-led | Generative identity | Control |
| What leads | The names, joined by one thread to the date | The date block, then a route line of events | A seal generated from the celebration's own data | The familiar printed-patrika order |
| Page structure | Centred hero, panels | Left-aligned, a route line with stops | Centred seal hero, quiet bands | A double-bordered card; family request before the names |
| Offered to creators | Yes (beta) | Yes (beta) | Only when `DESIGN_STUDY_ENABLED=true` | Only when `DESIGN_STUDY_ENABLED=true` |
| Web motion (reduced-motion respected) | Names reveal, thread draws | Stops rise in turn | Seal draws itself, dots fade in | Hero lines rise |
| Guest-side JavaScript | Shared island only (countdown, language) | Shared island (plus the "now / next" companion) | Shared island; the seal explanation is a native `<details>`, with no script | Shared island |

## How the shared infrastructure is reused

Every candidate is one `compose(idoc, ctx)` function plus a CSS block. They share:
- the IDoc, the section registry and data mapping;
- the per-script type system and the web-font subsets;
- the HTML builder and its security guarantees: escaping, no inline code, URL allowlist;
- the print engine and the text-fit buckets;
- QR, OG, story and portrait handling, and the guest shell.

Adding a design touches only `src/modules/rendering/designs/`, `styles.ts` and the registry. The
existing composition tests iterate the registry, so a new design is automatically checked on every
surface and locale for:
- no inline code;
- `lang` tagging;
- escaping of hostile text;
- QR only on print surfaces.

## Measured facts

| | A | C | D | G |
|---|---|---|---|---|
| Composition code (lines) | 53 | 59 | 73, plus the 140-line seal generator | 53 |
| Design CSS (approx. characters) | 1,541 | 2,098 | 1,785 | 2,346 |
| Surfaces implemented | web, A5, A4, story, portrait, OG | all six | all six | all six |
| A5 pages, F1 (Marathi wedding, 4 events, long family lists) | 2 | 3 | 3 | 3 |
| A5 pages, F2 (English engagement) | 2 | 2 | 2 | 2 |
| Embedded fonts, no system fallback (F1 mr, F2 en) | ✔ | ✔ | ✔ | ✔ |
| X1 extraction (pdftotext, NFC, whitespace-insensitive): names, events, dates, times, venues, family | ✔ | ✔ | ✔ | ✔ |
| Web font bytes on a Marathi guest page | The same three Devanagari faces for all four (about 336 KB, docs/FONT-BUDGET.md) | ← | ← | ← |

Checks: `test/unit/designs.test.ts`, `test/unit/idoc.test.ts` and `test/render/pdf.test.ts`.

**Extraction finding, the same for every design.** pdftotext (Poppler 26.09 and Xpdf 4.06) inserts
a word space after some Devanagari vowel signs: "कु लकर्णी" for "कुलकर्णी", "फे ब्रुवारी" for
"फेब्रुवारी".
- The code points are correct, so the Gate 1 X1 metric (whitespace-insensitive) passes.
- Copy/paste into another app may show these extra spaces.
- X2 (copy/paste in the four viewers) needs a person, and this should be recorded there.

## Mudra (D): what was built and what was not

**Built:**
- A deterministic seal (`src/modules/rendering/seal.ts`):
  - **events → petals:** the smallest multiple of the event count that is at least 6, with at most
    8 events counted;
  - **families → rings:** 1–4;
  - **date → rotation:** the day of the year, within one petal step;
  - **voice → stroke grammar:** classical gives rangoli (lens petals, tip dots, dot grid);
    contemporary gives geometric (rhombus petals, spokes);
  - **seed variation** (petal length and width, ring style, inner layer) from the principals' IDs,
    the date and the counts.
- **Repeatability:** the same IDoc always gives the same SVG (tested), so a stored version never
  changes.
- **Cultural safety by construction:**
  - The seal uses only circles, dots and petals, and each petal is mirror-symmetric. These are
    repeated with rotational symmetry, so the figure is achiral, and chiral sacred symbols cannot
    be produced. The test checks every petal for mirror symmetry.
  - No letterform or figurative symbol is among the primitives.
  - Sacred symbols come only from a tradition pack's invocation.
- **Format:** stroke-only and single-colour (the accent colour), suitable for one spot colour in
  print. The SVG is decorative (`aria-hidden`), and the guest page has a localised text explanation
  ("What this seal means").

**Not built** (each would be engineering work for the study or later; none blocks the study):
- "Shuffle" for variations in the builder. This needs a stored seed offset and a UI control.
- The seal at the QR centre. This would need decode tests at ECC Q and 20 mm.
- The seal as a favicon.
- Per-tradition pattern families beyond rangoli and geometric.
- The seal "growing" live in the builder as events are added. The preview already redraws on save.

## Patrika (G): notes

- It deliberately follows the familiar order:
  1. invocation;
  2. type label;
  3. the family's request;
  4. the couple with their parents;
  5. date;
  6. कार्यक्रम पत्रिका (the ceremonies);
  7. family;
  8. blessing;
  9. contact.
- The ornament is CSS only: a double border and corner marks. There are no envelopes, no gold
  gradients and no community-specific imagery.
- In print, the border repeats on every page (`box-decoration-break: clone`), but the bottom corner
  marks appear only on the last page.

## What the study still has to provide (not engineering)

- **Participant evidence:**
  - the timed date-and-venue task;
  - elder clarity ≥ 6/7 (hard threshold);
  - beauty, clarity and "feels like us" ratings;
  - the print-shop ranking of the A5 samples.
- **Designer review:**
  - typography, spacing, palettes;
  - the seed sweep for Mudra (a large sample of seals reviewed for bad outcomes);
  - the Patrika motifs.
- **Cultural review:** the rangoli grammar and the Patrika order and ornament.
- **Native review:** Marathi copy, including the seal explanation, and the Hindi and Gujarati
  stress test.
- **Devices:** low-end Android over a throttled 4G connection (S6), and 200% text size.

## How the decision will be recorded

1. After the study, the product owner records the Gate 2 decision as an ADR.
2. Only then may `status` change to `APPROVED`, and only for the two chosen designs.
3. The others stay in the registry until their invitations are migrated. Existing invitations keep
   rendering, because versions store their design key.
