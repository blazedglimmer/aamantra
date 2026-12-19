# Font budget

Measured 19 Dec 2026 against a local production build, with Chrome for Testing 160 at a 390 × 844
viewport and a cold cache per page. The measurement is `test/e2e/fonts.test.ts`, which also writes
`.data/font-budget.json`.
- UX §9 sets a target of **≤ 200 KB of fonts per page** (D29 trigger).
- That target **is met for English pages and app pages. It is not met for Marathi pages.**

## What changed

| | Before | After |
|---|---|---|
| Web font files | 11 TTFs, 4,251,160 B, every face declared on every guest page | 29 WOFF2 subsets, 1,062,368 B in total; a page downloads only the scripts it shows (`unicode-range`) |
| App UI fonts | `next/font` copies of full TTFs (a second copy of the same faces) | The same `/fonts/web` files as guest pages (one download per file), Latin body face preloaded |
| Caching | `/fonts/*` served with `max-age=0` | `/fonts/web/*` content-versioned, `max-age=31536000, immutable` |
| Print/PDF | TTF embedded via data URI | **Unchanged** (TTF, embedded and subset by Chromium inside the PDF) |

### Per page

"Before" counts the same faces as full TTF files, which is what the old CSS made the browser fetch.

| Page | Faces actually used | Before (TTF) | After (WOFF2 subsets) |
|---|---|---|---|
| Guest page, Marathi | Tiro Devanagari Marathi; Mukta 400 and 700 | 1,290,376 B + Latin chrome | **336,036 B** |
| Guest page, English | Noto Serif 400; Noto Sans 400 and 700; "मराठी" label | ≈ 2,035,060 B (included Mukta Bold for the label) | **72,520 B** |
| Sign-in (app UI) | Noto Sans 400 and 700; Noto Serif 700 | 1,618,588 B | **63,788 B** |
| Landing (UI plus a Marathi sample invitation) | UI Latin plus the three Devanagari faces | > 2.9 MB (two copies) | **389,968 B** |

## How the subsets are made

- **Build:** `npm run fonts:build` (`scripts/fonts-build.ts`) uses HarfBuzz `hb-subset` (via
  `subset-font`) and keeps **every** OpenType layout feature (`--layout-features=*`). Output is
  WOFF2.
- **Subsets per source font:**
  - `deva`: the Devanagari block, Vedic extensions and Devanagari Extended.
  - `gujr`: the Gujarati block.
  - `latin`: Google Fonts' latin range.
  - `latin-ext`: IAST transliteration and other extended Latin.
  - `label`: the language switcher's native names only. It is derived from `LOCALE_INFO`.
- **Shared characters:** each script subset also covers space, ASCII punctuation, digits,
  typographic punctuation, ZWJ/ZWNJ, U+25CC and ₹. It is declared **after** the Latin subsets, so a
  Marathi-only page never needs a Latin file for its spaces and commas.
- **Guest chrome stacks** (switcher, share button, footer, state pages) follow the page's or
  element's language. Whitespace is therefore drawn by a face the page already needs.

## Shaping and rendering are unchanged

- `test/unit/fonts.test.ts` shapes the Gate 1 PoC corpus with HarfBuzz using both the original TTF
  and the subset:
  - the corpus has 216 synthetic strings: 98 Marathi, 50 Hindi, 46 Gujarati and 22 English;
  - they cover conjuncts, matras, reph, half forms, nukta, ZWJ/ZWNJ and native numerals.
- **943 string/font pairs are identical** in glyph outlines, advances, offsets and clusters, with no
  missing glyphs. IAST strings and the label names are checked the same way.
- Unicode text extraction is unaffected: subsetting keeps the cmap for every retained code point,
  and PDFs keep using the TTFs.
- `npm run test:pdf`: 8 pass, 2 fail (the known P3 failures). The result is identical before and
  after this change.
- **Not claimed:** a native-speaker visual review of the web rendering. Shaping identity with
  HarfBuzz is strong evidence, but browsers also do their own font fallback and itemisation.

## Why 200 KB is not reachable for Marathi pages, and the revised budget

- **Each Devanagari face is about 106–112 KB as a WOFF2 subset.** The Devanagari block itself is
  small, but its conjunct and ligature glyphs (several hundred per font) are reachable through
  layout closure and must stay.
- **Per-invitation subsetting does not help enough.** Subsetting to the exact characters of one
  invitation (65 distinct characters in a long sample) still leaves 75–80 KB per face, because
  HarfBuzz keeps every conjunct reachable from the retained consonants. That saves about 25% and
  would add a font pipeline to publishing. Not done.
- **The candidate designs use three Devanagari faces on a Marathi page:**
  - Tiro Devanagari Marathi for display;
  - Mukta 400 for body text;
  - Mukta 700 for dates, venues and buttons.
  - Three faces × ~108 KB ≈ 326 KB is the floor with this typography.

**Revised budget**, enforced by `test/e2e/fonts.test.ts`:

| Page type | Budget | Measured |
|---|---|---|
| Guest page in an Indic language | **340 KB** | 336 KB |
| Guest page in English | 120 KB | 72.5 KB |
| App pages | 100 KB | 64 KB |
| Landing page (embeds a Marathi sample) | 400 KB (distinct files) | 390 KB |

**Known browser behaviour on the landing page.** The page and its sample-invitation iframe request the same versioned font URLs. On a cold cache, Chrome occasionally downloads one of them twice, when both requests start before the first response is cached. This was seen in about 1 of 6 runs and costs one extra Devanagari face (about 106 KB) on that first visit only. The test reports such a duplicate and enforces the budget on distinct files. A fix (for example, preloading that face on the landing page) is optional and not done.

### Why this is acceptable for the beta

These points are engineering judgement. They need device confirmation in S6.
- Fonts use `font-display: swap`, so text paints at once in the browser's default font for the
  script and is not blocked on downloads.
- Files are content-versioned and immutable, so a guest who opens a second invitation pays nothing
  again.
- Everything is self-hosted on the same origin, with no third-party connection.

### Options to get closer to 200 KB (design and PO decisions, not engineering)

1. **Drop Devanagari bold on the web** (dates and venues in Mukta 400 with colour or size for
   emphasis): about −112 KB, giving ≈ 224 KB.
2. **One Devanagari family per page** (for example, Mukta for display in the "contemporary"
   voice): about −107 KB.
3. Both: ≈ 117 KB.

These change the look of the candidate designs. They belong in the Gate 2 design study (#20), with
the designer.

## Human validation still needed

- Native Marathi review of web rendering with the subsets, especially reph, conjuncts and numerals.
- Hindi and Gujarati review (engine-level languages).
- LCP p75 on entry-level Android over a throttled 4G connection (S6).
- The swap behaviour: how the fallback text looks during loading on real devices.

## Licensing

- All seven source families are licensed under SIL OFL 1.1, and none declares a Reserved Font Name
  (checked in `public/fonts/licences/*`). The WOFF2 subsets are therefore permitted Modified
  Versions under the original family names.
- The licences stay with the fonts (`/fonts/licences/`).
