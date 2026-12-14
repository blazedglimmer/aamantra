# Rendering PoC: Gate 1 report, revision 3

> Aamantra by Quenori · Rendering proof of concept · **Branch `main`** (single-branch policy), PoC under `poc/rendering/` · 14 Dec 2026
> **Follow-up, 14 Dec 2026 (PO decisions after this report):**
> - `zxing-wasm` approved and pinned (§4);
> - physical print validation approved, not started (§5);
> - single-branch delivery documented (D54, ADR-025);
> - old worktree cleanup approved conditionally, and stopped because unique evidence was found (§1).
>
> **Gate 1 remains OPEN.**
>
> Implements the PO's Gate 1 decisions of 14 Dec 2026, consolidates the PoC onto `main`, and re-runs the affected tests. Criteria: [INVITATION-RENDERING-ENGINE §6](../../../docs/planning/INVITATION-RENDERING-ENGINE.md) and [SYSTEM-ARCHITECTURE §6.3](../../../docs/planning/SYSTEM-ARCHITECTURE.md), as revised by the PO on 14 Dec 2026. Nothing else is waived. History: [GATE-1-INTERIM-REPORT.md](GATE-1-INTERIM-REPORT.md) (revisions 1–2, unchanged).

## Summary

**Gate 1 is not passed and remains open.** All automated local checks in scope now pass, **except P3** (page box), which stays FAIL by decision. The remaining mandatory items need people, physical prints or the cloud hosts (§10).

| Area | Result (local, Chromium 160) |
|---|---|
| Consolidation | The PoC was copied into `main` and verified: 480 files with identical SHA-256. The old branch had 0 commits of its own. No branch merge. Local commits only |
| Option B | Implemented across all four render paths (guest page, print composition, host-A route, builder-preview/draft path). Strict CSP kept; no `react-dom/server` in any render path; React kept as the test oracle only |
| M1–M3 | **PASS (local)**: build ✓, dev = prod 12/12, deterministic after restart 12/12, M2 12/12, 0 CSP violations in Chromium, M3 0 reads/0 renders on requests 2–50 |
| M4 parts 1–3, D1 | **PASS (local), re-measured on Option B** (no React results reused). The signed human review is still mandatory |
| Security | 144/144 equivalent to React; 78/78 hostile text; 52/52 hostile QR URLs; 26/26 hostile head strings; 22/22 hostile URLs refused; 12/12 policy; forgery harmless |
| QR | `lean-qr` 2.7.4 pinned; decoder `zxing-wasm` 3.1.9 pinned as a PoC devDependency. Decodes from the real A5/A4 PDFs at 600–72 dpi (12/12), reproducible from the repository. Printed symbol 19.98–20.02 mm; quiet zone clean |
| P3 | **FAIL (unchanged, by decision)**: A5 420.00 × 594.96 pt, A4 594.96 × 841.92 pt. Physical validation **approved, not started**. Files frozen with checksums; checklist, quote request and log ready |
| Indic | Hind Vadodara removed. `lang` on every text container: 84/84 surface checks. No OS font fallback: 72/72. Corpus coverage complete. Negative controls detect both failure modes. V1 1,400/1,400. V3 unchanged |
| X1 | `pdftotext` (primary) meets the new PoC target on **24/24** PDFs (exact 1.000, CER 0). pdf.js recorded as viewer compatibility only |

## 1. Consolidation and Git verification

**Before moving anything:**

| Check | Result |
|---|---|
| Main repository clean | `git status --porcelain` empty on `main` at `b2963cd`, level with `origin/main` |
| Planning decisions preserved | No planning file was touched by the copy. The decision edits in §11 are separate, reviewed changes |
| Old PoC: unique commits | `git log main..poc/rendering`: **0**. The branch tip `1d0f513` is an ancestor of `main`, so there was nothing to merge. All PoC work was untracked files |
| Old PoC: inventory | 480 files outside `node_modules`/`.next`. 99 would be committed under the PoC `.gitignore`; the rest are ignored fonts (OFL, re-fetchable with checksums), renders, logs and generated copies |
| Secrets | Pattern scan of the committable files found none: no tokens, keys or `.env` files. Tokens are generated per run in memory. Revision 2's full-history scan found none either |
| Machine-specific paths | One found and removed: a local user path in the interim report. One evidence file keeps a `~\aamantra-poc\…` stack-trace path, which identifies no user |
| Production data | None. Fixtures are synthetic (made-up names, a generic venue, a `+91 90000 00000` number); the test image is generated |
| Personal data | One string match ("Shubh Vivah") is a standard Marathi wedding phrase in the corpus |

**Consolidation:**
- **Copy.** The tree was copied with `tar` from the old worktree into `poc/rendering/` of the main repository, excluding `node_modules` and `.next`. The target did not exist beforehand.
- **Verification.** SHA-256 manifests of both trees are identical: **480 = 480, `diff` empty.**
- **Commit.** The 99 committable files were committed unchanged, apart from the one path above: commit **`68c1248`** "poc: consolidate rendering PoC into main".
- **Dependencies.** Reinstalled with `npm ci` from the committed lockfiles in `poc/rendering`, `guest-app` and `experiments/m1`.
- **Evidence kept intact.** Revision-1 data files moved to `report/data/rev1/` with `git mv`. The revision-1 `m-tests.json`, overwritten by the first re-run, was restored from `68c1248`. The interim report is kept unchanged as history: a status note was added, and its data links point to `rev1/`.

**After consolidation:**
- **Scripts run from `main`:** every script in §12 was run from `poc/rendering/` in the main repository. No path changes were needed, because scripts resolve paths from their own location and the tool paths are outside the repo.
- **Isolation from the application:** the consolidation broke the application's root `npm run lint`. Root ESLint linted `poc/`: **221 errors** in the PoC guest app's `.next` output. Root `tsc` included 0 PoC files.
  - **Fix:** one line in `eslint.config.mjs` (`globalIgnores` + `"poc/**"`). This is the only change outside `poc/` and `docs/`.
  - **After the fix:** root lint 0 problems; root `next build` unaffected (only `/` and `/_not-found`).
- **Old worktree cleanup (approved conditionally, follow-up):** **stopped; nothing deleted.**

  **Checks passed:**
  1. All 480 files are present in `main` as of the consolidation commit.
  2. The old tree still matches the consolidation manifest (0 differences).
  3. All intended files are tracked and committed.
  4. The old worktree's tracked files are clean at `1d0f513`, with no unique commits.

  **Since consolidation, this revision changed 96 files and removed 3.**
  - For 40 of these 99, the old content is recoverable: it is in Git history or still in the `main` tree. This includes the route file, the interim report (it differs only by the removed local path) and the two generated `guest-app/lib` files (reproducible from `68c1248`).
  - **59 files (6.4 MB) exist only in the old worktree** and are not byte-reproducible:
    - the revision 1–2 render outputs: 25 PDFs in `out/pdf-checks`, 12 in `out/m4`, 12 PDFs and 4 PNGs in `out/id-checks`, and `out/m4.log`;
    - the revision-2 experiment outputs: 4 PDFs and 1 JSON file in `experiments/p3/out` and `experiments/pdf-extraction/out`.

    Their numeric results are committed in `data/rev1/` and `data/gate1-blockers/`, but the files are not. Per the condition, the worktree and the branch `poc/rendering` are **kept** (§13).
- **Old worktree and branch (at consolidation):** **left in place, untouched.** That is the old worktree folder (`aamantra-poc`, next to the main repository), plus the local branch `poc/rendering`. Removing them is your call (§13).
- **Remote:** nothing was pushed. `main` is ahead of `origin/main` by local commits only.

## 2. Option B implementation

**Design.**
- **`src/composition-core.mjs`** holds the composition. It imports nothing: `createComposition({ h, Fragment, qrModel })`.
- **`src/composition.mjs`** binds it to the **Aamantra HTML builder** (`src/html.mjs`). This is the only binding that any render path imports.
- **`src/react-oracle.mjs`** binds the same composition to React and `react-dom/server`, **for tests only.**

**Where it is used:**

| Path | Before | Now |
|---|---|---|
| Guest page (`guest-app/app/i/[slug]/route.js` → `lib/data.mjs` → `web-shell.mjs`) | React through an injected `renderToStaticMarkup`. The guest app used the unadopted `turbopackIgnore` variant (a) | `webShell()` calls `renderComposition()` from the builder. **No `render.mjs`, no `M1_VARIANT`, no hidden import** |
| Print composition (`src/shells.mjs printShell`) | React | Builder |
| Host-A renderer route (`guest-app/app/internal/render/[preset]` → `lib/print-shell.mjs`) | React via `getRenderer()` | Builder, synchronous |
| Builder preview / draft path (D1–D4, `image-draft-checks.mjs`) | React (via `printShell`) | Builder (via `printShell`) |

**Builder rules** (`src/html.mjs`, 89 lines):
- **Escaping.** Every text and attribute value is escaped as React escapes it (`& < > " '`).
- **Refused outright:** `on*` attributes, `style`, `<script>`, `<style>`, invalid tag or attribute names, object values and children, and void elements with children.
- **URL attributes** accept only `/path` (not `//` or `/\`) or an allowlisted `http(s)` origin. The allowlist is set once per process: the print shell's private asset origin.
- **Trusted markup** comes only from `h()` and is tracked in a private `WeakSet`, so it cannot be forged.
- **Inline SVG.** One case-sensitive attribute, `viewBox`, is allowed by exact name, for the QR.

**Other changes in this revision:**
- **Language rule.** The composition now puts `lang` on every text container (§6).
- **QR.** A QR section is added to the A5/A4 surfaces (§4).
- **Fixtures.** They gain synthetic `https://share.example/i/<fixture>` share URLs.
- **Web shell.** It escapes `lang` values too, and the language `<nav>` carries `lang="en"`.

**Trade-off (accepted by the PO, recorded in ADR-024).**
- Aamantra now owns its escaping and element generation.
- Guards:
  - the security regression suite (§8);
  - React as the oracle (any divergence from React's parsed DOM fails the suite);
  - no raw-HTML escape hatch.

## 3. M1–M4 and D1 results

All results come from the final run on frozen code (§12), on Chromium 160.0.8195.19, locally. They are preliminary until re-run on the selected host.

| Test | Revision 1 (React; variant (a), not adopted) | **Revision 3 (Option B)** |
|---|---|---|
| **M1** build | ✓ only via the hidden import; **FAIL as specified** | **✓** `next build`: F1/F2 prerendered (11 static pages), F3 at runtime. No `react-dom/server` in the route graph |
| **M1** dev = prod (12 slugs) | 12/12 | **12/12** |
| **M1** deterministic after a restart (new check) | — | **12/12 byte-identical** |
| **M2** parser (12 slugs) | 12/12 | **12/12**: 0 inline `<script>`, 0 `on*`, 0 `<style>`, 0 `style=""`; CSP header exact |
| **M2** real Chromium (new check) | — | **0 CSP violations** on 12/12 pages; 1 script request (the island); language toggle works on 12/12 |
| **M3** requests 2–50 | 0 reads / 0 renders | **0 / 0** on 12/12. First request: F1/F2 0/0 (prerendered), F3 1/1. Restart: 0/0 |
| **M3** local p50 / p95 (indicative; bom1 pending) | — | p50 3.2–4.6 ms, p95 ≤ 6.7 ms (final run; the P3 sweep ran at the same time. An earlier quiet run gave p50 1.6–3.4 ms) |
| **M4 (1)** environment | ✓ | **✓** Calibration: 18 identical runs, 0 px difference. Fonts used: only our 7 families, no system fallback |
| **M4 (2)** same-engine screenshots | 12/12 at 0% | **12/12 at 0%**, max cluster 0 px² |
| **M4 (3)** PDF section boxes vs layout (±1 pt) | 12/12, worst 0.71 pt (Marathi/English), 0.95 pt (Hindi) | **12/12**, same worst values: 0.71 pt Marathi/English, 0.95 pt Hindi |
| **M4** signed review (designer + Marathi reviewer) | PENDING | **PENDING (human), mandatory** |
| **D1** setContent vs URL path | 12/12 | **12/12**, 0 differing pixels |
| D2 / D3 / D4 | ✓ / 3/3 / ✓ | **✓ / 3/3 / ✓** |
| I1 / I2 files | 24/24 / 4/4 | **24/24 / 4/4** |

**What these results do not cover:**
- **The QR on print pages.** M4 level 3 compares page-1 sections only, and in every fixture the QR falls on a later page. The QR is therefore verified separately, by decoding, printed size and quiet zone (§4).
- **Option B versus React.** The React results above are **not** carried over: every Option B number was measured again.

## 4. QR library and tests

**Library.** `lean-qr` **2.7.4**, exact pin, MIT, no dependencies.
- **Where it is installed:** `poc/rendering/package.json` and `guest-app/package.json`. The guest app's host-A route renders print surfaces.
- **Lockfile integrity:** `sha512-tlMPFfqh…63BFnQ==`.
- **Not in the production application.**

**Decoder (PO approval, follow-up 14 Dec 2026).** `zxing-wasm` **3.1.9**, exact pin, MIT, in `poc/rendering/package.json` `devDependencies` only.
- **What it pulls in:** one sub-dependency, `@types/emscripten` 1.41.6 (MIT, type definitions only).
- **Lockfile:** `poc/rendering/package-lock.json` (integrity `sha512-JcAPYEebzxAg7…`). Both packages are marked `dev`.
- **Purpose:** decoding QR codes in `scripts/qr-checks.mjs` only.
- **Not shipped anywhere:**
  - no file in `src/` or `guest-app/` imports it;
  - it is not in the guest app's or the root application's `package.json` or lockfile;
  - its WebAssembly binary is read from `node_modules`, so nothing is fetched from the network.
- **Reproducibility:** `npm ci`, then `node scripts/qr-checks.mjs`, with no external folder or environment variable. Re-run in the follow-up: exit 0, `ok true`, 60/60 decodes, sizes and quiet zone unchanged.

**Implementation.** `src/qr.mjs` builds a framework-independent model:
- error correction forced to Q;
- one vector `<path>`, plus a white quiet-zone `<rect>`;
- sized in mm by attributes: no `style=""`, so M2 still holds.

The symbol is **20 mm** and the quiet zone **4 modules**, so the total is 24.849 mm for version 4. The size is rounded up, so it can never fall below 20 mm.

**Test** (`scripts/qr-checks.mjs`; decoder `zxing-wasm` 3.1.9, pinned devDependency):

| Check | Result |
|---|---|
| Policy and determinism, 4 synthetic URLs (fixtures v4, a long URL v7) | 4/4: ECC Q, 4-module quiet zone, symbol ≥ 20 mm, identical on repeat |
| Vector output in the PDF | 12/12 PDFs hold only the photo as a raster image. The QR is vector |
| Decoding from the real print PDFs (F1–F3 × mr/en × A5/A4), rasterised at 600, 300, 150, 100 and 72 dpi | **60/60 decodes, all equal to the encoded URL** |
| Printed symbol size, from decoder corner positions at 600 dpi | **19.98–20.02 mm** (±1 px at 600 dpi) |
| Quiet zone (4 modules around the symbol) | **0 dark pixels** in 12/12 |
| Hostile share URLs in the QR label | 52/52 escaped (§8) |

**Still open:**
- **Scanning printed codes on real phones** is part of group R (checklist §3 item 8).
- **The canonical share URL** remains unresolved (#1). Only `.example` URLs are encoded.

## 5. P3: measurements and physical validation status

**P3 remains FAIL.**
- The tolerance stays ±0.1 pt, as on `main`; ±0.25 and ±0.5 pt were not adopted.
- No PDF is post-processed, and no PDF library was added.

| Measurement (re-run on `main`) | A5 (spec 419.53 × 595.28 pt) | A4 (spec 595.28 × 841.89 pt) |
|---|---|---|
| MediaBox, all 24 product PDFs (`pdf-checks.mjs`) | 420.00 × 594.96 (+0.47 / −0.32) | 594.96 × 841.92 (−0.32 / +0.03) |
| Box ±0.1 pt | **0/12 FAIL** | **0/12 FAIL** (width) |
| Safe zone (6 mm, raster) | 12/12 clean | 12/12 clean |
| Best achievable with any CSS size (sweep) | +0.472 / −0.316 | −0.316 / +0.03 |
| Repeatability (10 runs) and options (`tagged`, `printBackground`, `scale`, `landscape`, `outline`, margins) | Identical; no effect | Identical |
| Page-box model (`experiments/p3/page-box-sweep.mjs`, now in the committed script) | **Fits 340/340** dimensions via the CSS `@page` path | same run |

**Correction to revision 2.**
- **The count was wrong.** Revision 2 said the single-precision model fits "323 of 323" dimensions. That count came from an analysis that was not saved in a script, and it cannot be reproduced.
- **What the committed sweep shows.** It now evaluates the model on every recorded dimension: **340/340**, made of 160 sizes × 2 dimensions plus 5 CSS methods × A5/A4 × 2. The simpler "truncate" model fits 199/340.
- **The conclusion is unchanged:** no CSS size can bring A5 within ±0.1 pt (`report/data/rev3/p3-page-box-sweep.json`).

**Print-shop deliverables:**
- **Files.** `scripts/print-shop-files.mjs` produces 12 raw Chromium PDFs (F1–F3 × mr/en × A5/A4) in `out/print-shop/`, each with its SHA-256 in `report/data/print-shop-files.json`.
  - Each file is the product pages, **pixel-identical to a product render (12/12)**, plus one calibration page with the same MediaBox.
  - The calibration page holds two 100 mm bars (both measure 99.99 mm at 600 dpi) and corner lines at the 6 mm line, within 0.1 mm because of pixel snapping. The measured positions are in the manifest.
- **Checklist.** [PRINT-SHOP-CHECKLIST.md](PRINT-SHOP-CHECKLIST.md) covers the text to send, nine checks per printer and the expected corner-line distances.
- **Guarantee that the marks stay out of the product.** The marks exist only in that script. The script stops if calibration markup is ever found in the product print shell.
  - First attempt: a `position: fixed` overlay on every page. Chromium clips fixed elements to the page area and does not repeat them, so this was rejected.

**Status of physical validation:** **approved by the PO (follow-up, 14 Dec 2026); NOT STARTED.**
- **Approval terms:** within the ₹60,000 budget, synthetic fixtures only.
- **No shop has been contacted and nothing has been spent.** To contact shops I need the city and a sending channel (§13).
- **Ready:**
  - **Frozen files.** The 12 PDFs that will be sent are committed in `evidence/print-shop-2026-12-14/`, with `SHA256SUMS`. They are identical to the hashes in `data/print-shop-files.json` and contain only synthetic content.
  - **Checklist.** [PRINT-SHOP-CHECKLIST.md](PRINT-SHOP-CHECKLIST.md) now also covers a quote request that can be sent as is (§5), the budget rule (quotes first, then your confirmation of the remaining budget, §6) and evidence handling (§7). Evidence handling covers frozen files, EXIF location removal and no personal data.
  - **Recording sheet.** [PRINT-VALIDATION-LOG.md](PRINT-VALIDATION-LOG.md) records the shop, printer, paper, print settings, scaling, page recognition, cropping, trim, calibration measurements and QR scans.

**Physical results are kept apart from the digital P3 test.** The digital page-box row stays FAIL whatever the prints show. P3 is resolved only by a separate PO decision, made on both sets of evidence.

## 6. Indic typography changes

| Decision | Implementation | Evidence |
|---|---|---|
| Remove Hind Vadodara | Removed from `src/fonts.mjs` (V1 candidates) and from `scripts/fetch-fonts.mjs`. Its lock entries and licence file are removed. Production stacks were already Noto Sans/Serif Gujarati | `indic-checks`: no longer a candidate |
| Noto Sans Gujarati for digits | `Body-gu` = Noto Sans Gujarati in every Gujarati stack | Coverage of Gujarati in the corpus and fixtures: 117 code points, 0 uncovered |
| No OS font fallback | New check: Chromium's platform fonts for every text element (`CSS.getPlatformFontsForNode`), all fixtures × locales × 6 surfaces | **72/72**: only our web fonts. **Negative control:** an uncovered character (ॸ) is detected as Nirmala UI (system) |
| `lang` on every text container, every surface | The composition sets `lang` on every element holding text and on `img` (alt). Both shells set `<html lang>`; the language links carry their own | **84/84** (72 print-shell surface renders + 12 web shells; 1,632 text nodes). **Negative control:** stripping per-element `lang` gives 13 violations |
| Marathi always `lang="mr"` | Same check: every text node's own `lang` equals its invitation's locale | Included in 84/84 |
| Beta languages unchanged | English + Marathi; Hindi/Gujarati engine-level only | — |

**V1 re-run** (shaping vs HarfBuzz): **1,400/1,400 match, 0 flagged, 0 not covered.** That is 18 fonts, down from 1,443/1,446 across 19 fonts: Hind Vadodara's 46 pairs are gone, including the 3 untestable digit pairs.

**V3 re-run:** unchanged.
- Marathi: Satori flagged on 21/95 strings, react-pdf on 31/95.
- Both negative controls are still detected.
- D2 rationale updated to the PO's wording.

**OG images and email:**
- **OG images** use the print shell's `og` surface and are covered above.
- **Email** has no PoC surface. The rule is recorded in INVITATION-RENDERING-ENGINE §9 for implementation.

## 7. PDF extraction (X1)

New PoC fixture target (#15): `pdftotext` exact-match rate 1.000 and CER 0.

| Tool | Role | en | mr | hi | gu | Target |
|---|---|---|---|---|---|---|
| `pdftotext` (Poppler 26.09.0) | **Primary** (ActualText-aware) | 1.000 / 0 | 1.000 / 0 | 1.000 / 0 | 1.000 / 0 | **24/24 PDFs met** |
| pdf.js 6.5.438 | Viewer compatibility only | 1.000 / 0 | 0.098 / 0.264 | 0.078 / 0.229 | 0.127 / 0.234 | Not a criterion |

- **Cause of the pdf.js figures:** it ignores `/ActualText`, as diagnosed in revision 2 and re-run in §12.
- **Not a PDF defect.** The generated PDF is correct (P1 24/24, ToUnicode present, 0 unmapped glyphs).
- **Firefox (pdf.js) is a viewer-compatibility note** for X2. It is not a PDF defect.

## 8. Security test results

`scripts/b-security.mjs` (promoted from the revision-2 experiment; React is the oracle), against the real `src/` modules:

| Suite | Result |
|---|---|
| Equivalence: all fixtures × 6 surfaces × locale variants, parsed by Chromium | **144/144** parsed-DOM identical to React. 48 are byte-identical; the rest differ only by React's 96 image-preload `<link>`s |
| Hostile text: 26 payloads in every user-controlled string of F3, on web, A5 and OG | **78/78** safe: same DOM as React, unchanged structure, no script/style/`on*`, text and alt round-trip |
| Hostile share URL (QR `aria-label`), A5 and A4 | **52/52** escaped; no dangerous constructs |
| Hostile text in the web-shell `<head>` (title, meta, og) | **26/26**: exactly 15 head elements, 1 external module script, 0 inline, 0 style, 0 `on*` |
| URL policy | **22/22 hostile URLs refused, 3/3 valid accepted.** Via the composition, `javascript:` and `//evil.example` make the render fail closed. React emits the latter unchanged |
| Tag/attribute policy | **12/12 refused**, including two new SVG cases: a `viewBox` look-alike with an injection, and `<script>` inside `<svg>` |
| Forgery of trusted markup | **4/4 harmless** |

**Other security checks:**
- **Endpoints** (`m-tests`): `/internal/counters` returns 404 without the token and with a wrong one; unknown slug 404; `X-Robots-Tag: noindex, nofollow` on pages and assets.
- **CSP:** unchanged and exact. There is no `'unsafe-inline'` anywhere.

## 9. Updated Gate 1 matrix

Key:
- **Auto** = automated, local, preliminary.
- **Human** = people or physical prints.
- **External** = accounts, hosts or third parties.

| Group | Auto (local) | Human | External | Status |
|---|---|---|---|---|
| **V** | V1 ✓ (1,400/1,400), V3 ✓ | V4 devices | Host re-run | **PENDING** (human, cloud) |
| **P** | P1 ✓, P4 ✓, safe zone ✓; **P3 box ✗** | P2 viewers; print-shop checks | Host re-run | **FAIL (P3)**, by decision until validated |
| **X** | X1 ✓ against the new PoC target (24/24) | X2 (4 viewers) | — | X1 target met; X2 pending |
| **N** | Packs ready | N1 (2 Marathi), N2 | Reviewer booking | **PENDING (human)** |
| **R** | Files and checklist ready; QR decodes | Presses and home printer, phone scans | Print-shop bookings | **PENDING (human)**; no longer blocked by the QR library |
| **I** | I1 ✓, I2 files ✓ | I2 on real platforms | Hosted URL | **PENDING** (cloud, human) |
| **O** | Script ready | — | Hosts A/B | **BLOCKED (cloud)** |
| **D** | D1–D4 ✓ on Option B | — | Host re-run | PASS (local), pending host |
| **M1** | ✓ (Option B, revised wording) | — | Host-A build and tracing | **PASS (local)**, pending host A |
| **M2** | ✓ 12/12, 0 violations | — | Host A | **PASS (local)**, pending host A |
| **M3** | ✓ (0/0) | — | bom1 latency, new instance | **PASS (local)**; host part BLOCKED (cloud) |
| **M4** | Parts 1–3 ✓ on Option B | **Signed review** | Host A | **PENDING (human)** |

### Status by kind of validation (Gate 1 is OPEN)

| Kind | Items | Status |
|---|---|---|
| **1. Locally passing automated tests** | M1, M2, M3 (local part), M4 parts 1–3, D1–D4, I1, I2 files, V1, V3, P1, P4, safe zone, X1, security suites, QR decode, Indic lang and fallback | **Pass (local, preliminary)** |
| **Local automated test that fails** | P3 digital page box (±0.1 pt) | **FAIL**, by decision |
| **2. Physical print validation** | Group R at 2 shops + 1 home printer: page recognition, scaling, trim, calibration, QR scans on printed codes; physical evidence for P3 | **Approved, NOT STARTED.** Files frozen; quotes first |
| **3. Human reviewer sign-offs** | N1 (2 Marathi reviewers), N2 (Hindi, Gujarati), signed M4 review (designer + Marathi reviewer), designer confirmation of the QR defaults | **NOT STARTED** (reviewers not booked) |
| **4. Host and cloud validation** | Host A for M1–M3, M3 at bom1, O1–O3, D and V re-runs on the host, Chromium 158 | **BLOCKED.** Cloud testing is not authorised |
| **5. Remaining device and viewer checks** | V4 (named devices), P2 and X2 (Acrobat, Chrome, Preview, an Android viewer), I2 previews on WhatsApp, Telegram and iMessage | **NOT STARTED** (I2 also needs a hosted URL, so it is blocked by 4) |

**Gate 1 is not passed.**
- P3 is FAIL.
- N, R, V4, P2, X2, I2 (phones) and the M4 signed review need people or prints.
- O, the host re-runs and M3 at bom1 need the cloud accounts.

## 10. Remaining human and external dependencies

| Dependency | Needed for | Owner |
|---|---|---|
| Two local print shops + one home printer: quotes, then booking after your budget confirmation; frozen files sent with the checklist | R, P3 physical evidence, QR scans | PO approved (follow-up); city and sending channel needed |
| Your decision on resolving the P3 box error, after the print results | P3 | PO |
| Marathi reviewers (2) and Hindi/Gujarati reviewers (1 each) | N1, N2, M4 review | PO |
| Designer, for the signed M4 review and confirmation of the QR defaults (Q, 20 mm, 4 modules) | M4, R | PO / designer |
| Named device models and access (V4; I2 on WhatsApp, Telegram, iMessage) | V4, I2 | PO |
| Four PDF viewers (Acrobat, Chrome, Preview, an Android viewer) | P2, X2 | Human tester |
| Vercel PoC team and Cloudflare account, with tokens handed over off-repo | Hosts A/B, O1–O3, M1–M3 on host A, M3 at bom1, Chromium 158 re-run | PO (cloud tests not authorised in this task) |
| Canonical share URL (#1) | Real QR content | PO |

## 11. Documentation updated

| Document | Change |
|---|---|
| `docs/planning/SYSTEM-ARCHITECTURE.md` | §6.2: the undocumented-import item is marked resolved; rendering by the Aamantra HTML builder, with the trade-off recorded; one builder for both shells. §6.3 **M1 text revised** to a framework-independent renderer requirement. The intent is kept (deterministic HTML, dev = prod, strict CSP via M2, caching via M3, safe rendering), and the old wording is noted |
| `docs/planning/ARCHITECTURE-DECISION-RECORDS.md` | **D53 ACCEPTED** and **ADR-024** (composition renderer). The D2 rationale gets the PO's wording. D40 and ADR-022 updated, with the superseded text noted |
| `docs/planning/OPEN-QUESTIONS-AND-RISKS.md` | Risk 8 updated; S2 row; **#15 decided** for PoC fixtures; decision log: 6 entries (M1, P3, QR, Indic, D2/X1, single-branch policy) |
| `docs/planning/INVITATION-RENDERING-ENGINE.md` | Gujarati candidates (Hind Vadodara removed); X row and §6.1 (#15, P3 decision); language and no-fallback rules; PoC QR defaults; deliverables on `main` |
| `docs/planning/README.md`, `INFRASTRUCTURE-AND-COST-MODEL.md` | Single `main` branch; revision-history row for the Gate 1 decisions |
| `poc/rendering/README.md` | Single branch, run instructions from `main`, new scripts, frozen experiments |
| `poc/rendering/report/GATE-1-INTERIM-REPORT.md` | Status note only: points to this report and the active branch. Data links moved to `rev1/` |
| `poc/rendering/report/PRINT-SHOP-CHECKLIST.md` | New; follow-up added the quote request, budget rule and evidence handling |
| `poc/rendering/report/PRINT-VALIDATION-LOG.md`, `report/evidence/print-shop-2026-12-14/` | New (follow-up): recording sheet; the frozen files to send, with checksums |
| `docs/planning/SYSTEM-ARCHITECTURE.md` §7 (follow-up) | Per-PR previews replaced by single-branch delivery. One branch, `main`; an isolated staging environment deployed from `main`; production only by approved promotion of a verified SHA; rollback and hotfixes on the same path; build-once option for Gate 3 |
| `docs/planning/ARCHITECTURE-DECISION-RECORDS.md` (follow-up) | **D54** and **ADR-025** (single-branch delivery) |
| `docs/planning/OPEN-QUESTIONS-AND-RISKS.md`, `INFRASTRUCTURE-AND-COST-MODEL.md`, `README.md` (follow-up) | Decision-log row; staging cost noted as not yet estimated; revision-history row |
| `poc/rendering/report/data/` | `rev1/` = revision-1 data (React). Top level = revision-3 results. `rev3/` = re-run diagnosis evidence (P3 sweep, extraction, coverage), with local paths removed. `gate1-blockers/` = revision 2, unchanged |

## 12. Commands, environment and failures

**Environment** (`report/data/env.json`):
- Windows 11; Node 26.15.0; Chromium 160.0.8195.19 (Playwright 1.66.0);
- Next.js 16.5.1; React 19.3.1 (oracle only);
- `lean-qr` 2.7.4; Poppler 26.09.0; HarfBuzz CLI 15.2.0; harfbuzzjs 1.6.4; pdf.js 6.5.438;
- QR decoder `zxing-wasm` 3.1.9 (pinned PoC devDependency since the follow-up; an external copy of the same version in the final run).

**Final run on frozen code** (`out/final-run.sh`; each step logged to `out/final-<step>.log` with its exit code):

| Step | Command (from `poc/rendering/`) | Result |
|---|---|---|
| Prepare + build | `node scripts/prepare-guest-app.mjs`; `cd guest-app && next build` | exit 0 (8 s + 126 s); F1/F2 prerendered, 11 static pages |
| M1–M3 | `node scripts/m-tests.mjs` | exit 0, 129 s; M1 12/12 + determinism 12/12; M2 12/12, 0 CSP violations, island 12/12; M3 0/0 |
| Security | `node scripts/b-security.mjs` | exit 0, 64 s; `ok: true` (all suites as in §8) |
| I1/I2, D1–D4 | `node scripts/image-draft-checks.mjs` | exit 0; I1 24/24, I2 4/4, D1 12/12, D2–D4 ✓ |
| M4 1–3 | `node scripts/m4-parity.mjs` | exit 0, 166 s; calibration 18×0 px; L2 12/12 at 0%; L3 12/12 (worst 0.71 / 0.95 pt) |
| QR | `QR_DECODER_DIR=<external> node scripts/qr-checks.mjs` | exit 0, 211 s; `ok true`; 60/60 decodes |
| QR (follow-up, in-repo decoder) | `node scripts/qr-checks.mjs` | exit 0; `ok true`; 60/60 decodes; decoder recorded as the pinned devDependency |
| Indic | `node scripts/indic-checks.mjs` | exit 0, 79 s; lang 84/84, fonts 72/72, coverage complete, both negative controls fire |
| Print-shop files | `node scripts/print-shop-files.mjs` | exit 0, 104 s; 12 files, `ok true` |
| Environment | `node scripts/env-manifest.mjs` | exit 0; `report/data/env.json` written |

**Earlier in this revision, on the same code paths:**

| Step | Command | Result |
|---|---|---|
| V1 | `node scripts/v1-shaping.mjs` | exit 0, 519 s; 1,400/1,400 |
| V3 | `node scripts/v3-negative-controls.mjs` | exit 0, 114 s; unchanged |
| P1/P3/P4/X1 | `node scripts/pdf-checks.mjs` | exit 0, 252 s; P1 24/24, P3 box 0/24, safe zone 24/24, P4 6/6, X1 primary 24/24 |
| P3 sweep | `node experiments/p3/page-box-sweep.mjs` | exit 0, 37 s; float32 model 340/340, best achievable unchanged; re-run once more after adding the model comparison |
| Extraction | `node experiments/pdf-extraction/extraction-diagnosis.mjs` | exit 0, 8 s. F1-mr A5: pdftotext 70/70, pdf.js 33/70 (= ToUnicode-only drawing order), ActualText-aware 70/70 |
| Coverage | `node experiments/indic/coverage.mjs` | **exit 1 (expected).** The cmap coverage table ran for all candidates. It then stopped at its Chromium probe, which demonstrates Hind Vadodara's missing digits and needs that font in the registry, where it no longer is. The same failure mode is now a negative control in `indic-checks.mjs` |
| Root app | `npx eslint .`; `npx next build` (repo root) | 0 problems after the `poc/**` ignore; build unchanged |

**Failures and corrections during this revision** (none hidden):
1. **QR test could not find the decoder.** The path to `zxing-wasm`'s ESM entry was wrong. Fixed to `dist/es/reader/index.js`.
2. **QR model failed its own ≥ 20 mm check by 0.00004 mm.** Rounding the total to 0.001 mm made the symbol 19.99996 mm. Fixed by rounding the total **up**. The final run uses this.
3. **Indic negative control (b) did not run at first.** The word I injected into did not exist in the fixture. It now uses a word that does, and throws if no insertion happens.
4. **Calibration overlay with `position: fixed` was rejected.** Marks in the page margins were clipped and did not repeat. Replaced by a dedicated calibration page.
5. **Calibration measurement overlapped.** A bar's tick touched the bar (100.25 mm). Marks were separated, and each is now measured alone.
6. **Calibration guard false positive.** The product shell's base64 fonts contain "calib". The guard now matches the actual markup.
7. **Root `npm run lint` broke after consolidation** (221 errors from the PoC). Fixed by the `poc/**` ignore (§1).
8. **`experiments/indic/coverage.mjs` stops at its Hind Vadodara probe** (exit 1), as a direct consequence of removing the font. It is left unpatched, as frozen evidence; see the coverage row above.
9. **Revision 2's P3 model count ("323/323") was not reproducible.** The model was added to the committed sweep, and the fit is 340/340 (§5).

## 13. Decisions and approvals still needed (after the follow-up)

1. **Old worktree.** Shall I copy the 59 unique output files (6.4 MB, §1) into a dated, committed evidence folder, `report/evidence/rev1-rev2-outputs/` with `SHA256SUMS`, and then delete the worktree and the branch `poc/rendering`? Or do you accept losing them (their numbers are committed), or want them kept?
2. **Physical print validation.**
   - **To contact shops I need:** the city; whether to use one of your accounts, or you send the quote request (checklist §5) yourself; and the remaining amount of the ₹60,000.
   - **I have no way to print or measure.** A person must collect and measure the prints, using the log.
3. **P3 resolution:** a separate decision after the physical evidence. Nothing changes until then.
4. **Push.** `origin/main` is at `9f249f2`: the first four revision-3 commits were pushed at 19:03:43 IST on 14 Dec 2026. This was **not** done by Claude: no push command appears in the session, and the push came 7 minutes after the commits. The follow-up commits after `9f249f2` are **local only** and await your approval to push. The remote holds one branch, `main`.
5. **Cloud tests** (hosts A/B): still not authorised.
6. **Reviewers and devices** (N1, N2, M4 sign-off, V4, P2, X2): bookings are yours.
