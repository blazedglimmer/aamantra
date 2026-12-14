# Rendering PoC: Gate 1 interim report

> Aamantra by Quenori · Rendering proof of concept · Interim report, 14 Dec 2026, **revisions 1–2** (historical record)
>
> **Status note (revision 3, 14 Dec 2026):** this report is kept unchanged as the record of revisions 1 and 2. It was written on the former `poc/rendering` branch, which no longer exists as a working branch. **The active branch is `main`**, where the PoC now lives under `poc/rendering/` (single-branch policy, PO decision 14 Dec 2026). The PO decided the revision-2 items on 14 Dec 2026. Option B is adopted and the tests are re-run: see **[GATE-1-REVISION-3-REPORT.md](GATE-1-REVISION-3-REPORT.md)**. Revision-1 data files moved to `data/rev1/`; the links below point there. **One correction:** the P3 page-box model count below ("323 of 323") was not reproducible. The committed sweep now shows **340/340**, and the conclusion is unchanged (revision 3 report, §5).
> Criteria: [INVITATION-RENDERING-ENGINE §6, §6.1](../../../docs/planning/INVITATION-RENDERING-ENGINE.md) and [SYSTEM-ARCHITECTURE §6.3](../../../docs/planning/SYSTEM-ARCHITECTURE.md) on `main`. Nothing is waived (condition 3). No acceptance criterion was changed in this revision.

## 1. Where things stand

**Gate 1 cannot be passed yet.** Mandatory criteria remain failed, blocked on cloud accounts, or waiting for people and prints (§9).

Revision 2 investigated the technical blockers M1 and P3, plus the QR library, Indic typography and PDF extraction. Results:

| Item | Result | Section |
|---|---|---|
| **M1** | **Option B (framework-independent template functions) meets M1–M3 locally** with no bundler workaround and no `'unsafe-inline'`. Option A (`page.tsx`) fails M2 and M1's dev = prod check. Option C is not needed. Adopting B is an implementation change to SYSTEM-ARCHITECTURE §6.2 and **needs your approval** | §8.1 |
| **P3** | **Root cause found.** Chromium rounds the page size to whole points, then to 1/300 inch. A model of this fits 323 of 323 measured page dimensions. **No way of specifying the size can meet ±0.1 pt (or ±0.25 pt) for A5**, so P3 stays FAIL until you decide. Print-shop questions are prepared | §8.2 |
| **QR** | Recommendation: **`lean-qr` 2.7.4** (MIT, no dependencies). Needs your approval to add | §8.3 |
| **Marathi** | Satori and react-pdf both apply **Hindi letterforms** to Marathi: neither passes the Marathi language to its shaper. Chromium is correct, **provided `lang="mr"` is set** | §8.4 |
| **Gujarati** | Hind Vadodara has no Gujarati digits. On Windows, Chromium silently draws them from a **system** font | §8.4 |
| **PDF extraction** | Chromium's PDFs are correct. **pdf.js ignores `/ActualText`**, which Chromium uses for reordered and ligated clusters | §8.5 |

**Two corrections to revision 1** (§8.4, §8.5):
- **V3 wording.** The Marathi-specific forms in Mukta are श and ल (with their vowel signs) and the digits ५ and ८. The क्ष conjunct is the same in Marathi and Hindi; revision 1 listed it by mistake.
- **X1 cause.** pdf.js does extract one-to-many ToUnicode entries (क्ष, ज्ञ) correctly. Its errors come from ignoring `/ActualText`.

**A discrepancy you need to resolve.** The brief for this revision gives the approved P3 tolerance as **±0.25 pt**. The approved criterion on `main` is **±0.1 pt** (INVITATION-RENDERING-ENGINE §6, group P), and I have measured against ±0.1 pt. The A5 result fails either way (0.47 pt).

**All local results are still preliminary.** The local Chromium is 160.0.8195.19, while host A ships Chromium 158. Windows also rasterises differently from the Linux hosts.

## 2. Results by criterion

Status key:
- **PASS (local):** passed on this machine; it must be re-run on the selected host.
- **FAIL:** failed as written; it needs a PO decision.
- **BLOCKED (cloud):** needs the PoC accounts (§5).
- **PENDING (human):** needs reviewers, the designer, prints or real devices.

| Criterion | Result | Evidence |
|---|---|---|
| **V1** shaping vs HarfBuzz | **PASS (local).** 1,443 of 1,443 covered string × font pairs match. Three pairs were not testable because **Hind Vadodara has no Gujarati digits** (U+0AE6–0AEF) | `data/rev1/v1-results.json`; method §3 |
| **V2** glyph-sequence triage | Reference glyph IDs are recorded for every pair. Revision 2 adds glyph-level comparisons for fontkit (react-pdf's shaper) against HarfBuzz (§8.4). Triage only, never a gate | `data/rev1/v1-results.json`; `data/gate1-blockers/indic-shaping-diagnosis.json` |
| **V3** negative controls detected | **PASS.** Both are detected on Marathi: Satori on 21 of 95 strings, react-pdf on 31 of 95. **Cause (revision 2):** neither engine passes the Marathi language to its shaper, so both draw Hindi letterforms. Satori also misplaces marks on 3 Marathi and 2 Hindi strings (§8.4). **D2 stands.** Its rationale should say "does not apply Marathi letterforms, and misplaces some marks", not "fails Indic" | `data/rev1/v3-results.json`; §8.4 |
| **V4** devices incl. 200% text | PENDING (human). Device models must be named first (§6.1) | — |
| **P1** fonts embedded and subset, no Type 3, cmap coverage | **PASS (local).** 24 of 24 PDFs. Design rule: `font-synthesis: none` and real weights only. **Risk (revision 2):** a font that lacks a character makes Chromium use a system font (§8.4). This must never ship | `data/rev1/pdf-checks.json`; `data/gate1-blockers/gujarati-digit-fallback.json` |
| **P2** text selectable in 4 viewers | PENDING (human) | — |
| **P3** page boxes ±0.1 pt; 6 mm safe zone | **FAIL (box) / PASS (safe zone).** A5 comes out as 420.00 × 594.96 pt (spec 419.53 × 595.28); A4 as 594.96 × 841.92 (spec 595.28 × 841.89). **Diagnosed in §8.2:** it is deterministic, independent of options, and no input can reach ±0.1 pt for A5. Physical validation is outstanding | `data/gate1-blockers/p3-page-box-sweep.json` |
| **P4** deterministic page breaks | **PASS (local).** 3 fixtures × A5/A4 × 10 runs: 1 layout each | `data/rev1/pdf-checks.json` |
| **X1** extraction (reported only) | `pdftotext`: exact-match rate 1.000 and CER 0 for every script. pdf.js: exact-match rate 0.08–0.13 and CER 0.23–0.26 for Indic. **Cause:** pdf.js 6.5.438 ignores `/ActualText` (§8.5). The PDF is correct | `data/rev1/pdf-checks.json`; `data/gate1-blockers/pdf-extraction-diagnosis.json` |
| **X2** copy/paste in 4 viewers | PENDING (human) | — |
| **N1/N2** native review | PENDING (human). The corpus, fixtures and renders are ready to send | `corpus/corpus.json`, `out/renders/` |
| **R** physical print | PENDING (human). **Blocked until you approve a QR library** (§8.3). Print-shop questions for P3 are in §8.2 | — |
| **I1** PNG | **PASS (local).** 24 of 24 at exact dimensions, story ≤ 126 KB, tagged sRGB | `data/rev1/image-draft-checks.json` |
| **I2** OG and previews | File checks **PASS (local)**. Checks on real platforms are BLOCKED (cloud) and PENDING (human) | same |
| **O1–O3** operations and cost | BLOCKED (cloud). The guarded load script is ready | — |
| **D1–D4** draft path and isolation | **PASS (local)**, unchanged. If Option B is adopted, D1 must be re-run (§8.1) | `data/rev1/image-draft-checks.json` |
| **M1** build, dev = prod | **FAIL as specified** (re-confirmed: `data/gate1-blockers/m1-direct-build-error.txt`). With **Option B:** the build succeeds, and dev and prod HTML are identical for 12 of 12 slugs. It is not adopted yet (decision 1) | `data/gate1-blockers/m1-option-b.json` |
| **M2** no inline code; exact CSP | With **Option B:** **12 of 12** (0 inline scripts, 0 `on*`, 0 `<style>`, 0 `style=""`, exact CSP). Chromium reports **0 CSP violations**. Option A: **0 of 12**, with 14 inline scripts per page | same; `m1-option-a.json` |
| **M3** caching | With **Option B:** requests 2–50 make **0 data reads and 0 composition renders** on 12 of 12 slugs. bom1 latency and new-instance behaviour are BLOCKED (cloud) | same |
| **M4** print parity | Parts 1–3 **PASS (local)** with the React composition. **If Option B is adopted, parts 1–3 must be re-run**, because React adds image-preload `<link>` elements that B does not (§8.1). **The signed review by the designer and a Marathi reviewer is PENDING (human) and mandatory** | `data/rev1/m4-parity.json` |

## 3. Method notes (so the results can be checked)

**V1 method.**
- **What is compared.** Chromium renders each string with `lang` set. The reference is HarfBuzz 15.2.0's shaped outlines (`hb-vector`), rasterised by the **same Chromium**, so any difference comes from shaping, not antialiasing.
- **How differences are judged.** Comparison is word by word: ink is aligned per word, with a 1 px tolerance.
- **Calibration** (day 1, before any font results were read):
  - a word is flagged above 2% ink mismatch, or above a 4 px size difference;
  - the size tolerance was raised from 2 to 4 px after one antialiasing case (ऐश्वर्या: the glyphs were identical, but a stroke tip crossed the ink threshold).
- **Two reference artefacts were found and fixed:**
  - **Script detection.** For lines starting with Latin text, `hb-vector` guessed the Latin script and mis-shaped the Devanagari. Fix: the script is set explicitly.
  - **Kerning.** For mixed-script lines, a single-script reference skips Latin kerning (for example "Ve"). Fix: the reference is built run by run, as browsers do (UAX #24 itemisation), with harfbuzzjs 1.6.4.
  - Both are explained differences with documented causes. Neither involved a Chromium defect.
- **What V1 does not prove.** Chromium shapes with HarfBuzz too. So V1 proves that Chromium applies each font's shaping faithfully, including Marathi `locl` under `lang="mr"`. It does **not** prove that a font's own shaping is linguistically right. Only native review (N) proves that.

**Tool substitutions:**
- **fontTools → HarfBuzz.** fontTools' cmap check was replaced by HarfBuzz's cmap listing (`hb_face_collect_unicodes`). The result is equivalent, and Python is not installed on this machine.
- **Static font instances** were made with `hb-subset --instance`.

**Host C** (container) was not set up. Docker or Podman needs WSL2, which isn't installed (admin rights and a reboot). The local pinned Chromium (Chrome for Testing) serves as the control. Container testing stays deferred, as approved.

**Environment** (`data/rev1/env.json`):
- Node 26.15.0; Chromium 160.0.8195.19 locally;
- HarfBuzz CLI 15.2.0; Poppler 26.09.0; Next.js 16.5.1;
- fonts from google/fonts commit `97b86ff`, each with a SHA-256 in `assets/fonts/fonts.lock.json`.

**Data and assets:**
- All data is synthetic, and all names are made up.
- The test image is generated by script, not a photograph.
- All fonts are OFL, and their licence files are in `assets/fonts/licences/`.

## 4. Decisions needed from the PO

Revision 2 replaces this section with the decision list in **§10**. The revision 1 options are kept in §8 for traceability.

## 5. What the PO needs to set up for the cloud runs

Unchanged from revision 1 (INFRASTRUCTURE-AND-COST-MODEL §14.1). Billing is yours, so I can't create these:
1. **Vercel team** dedicated to the PoC (for example `quenori-rendering-poc`) on Pro.
   - Spend Management: a **project** budget of $15 with "Pause production" on, and a **team** budget of $15 with pause on.
   - An access token scoped to that team only.
2. **Cloudflare account** on the free plan.
   - An API token limited to Browser Run (Browser Rendering) on that account.
   - Its account ID.
3. **Hand-over of the tokens:** put them in a local file outside the repo (for example `%USERPROFILE%\.aamantra-poc-secrets\env`), not in chat, and tell me where it is.
4. **To verify at deploy** 🔍: whether Vercel accepts `memory: 3009` for this function, and the exact Browser Run REST body fields.

**Then, in order:**
1. Deploy `guest-app` to the PoC project, production deployment only. Region bom1. If you adopt Option B, deploy it in B form, so host A also checks that B passes output tracing.
2. Re-run M1–M3 there, including bom1 latency and new-instance behaviour.
3. Run V, P, D and M4 on host A, and V, P and D on host B, for 20 requests or fewer a day within the free limits. Include the P3 sweep on Chromium 158.
4. Run O1–O3 on the leading host. The ledger is updated after every session.

## 6. Work stream status and next steps

| Step | Status |
|---|---|
| Branch, dependencies, tools, fonts, corpus, fixtures | Done |
| Local V1, V3, P1, P3, P4, X1, I1, I2-file, D1–D4, M1–M4 | Done (revision 1) |
| Blocker investigation: M1 options, P3 diagnosis, QR, Indic, extraction | **Done (revision 2, §8)** |
| Adopt Option B in `guest-app` and the print shell; re-run M1–M4 and D1 | **Waiting for decision 1** |
| Host-A route (token-gated), Vercel config, guarded O-script, host-B client | Written and locally smoke-tested; **not deployed** |
| Cloud runs (A, B; O1–O3; M3 at bom1) | Waiting for §5 |
| Print files to shops (day 6) | Waiting for decision 3 (QR), the print-shop bookings and decision 2 (which P3 variant to print) |
| Reviewer packs (N1, N2) and the M4 signed review | Ready to prepare once reviewers are booked |
| Devices (V4, I2 on phones) | Waiting for named device models and access |
| Final Gate 1 report | After the above |

## 7. Safety and operations log
- **Data:** no production database, credentials, media or customer data was accessed. No cloud resources exist. Nothing was deployed, committed, pushed or merged.
- **Spending:** $0.00. Ledger: `budget-ledger.md`.
- **Scope check (revision 2):**
  - The worktree `aamantra-poc` is on `poc/rendering` at `1d0f513`. That is one commit behind `main` (`b2963cd`); the newer commit only updates the PoC-authorisation wording and the Gate 0 record. No acceptance criterion differs.
  - Git shows no tracked changes. Every untracked file is under `poc/rendering/`.
  - `main` (the main repository working tree) is clean.
- **Secrets (revision 2):**
  - A pattern scan of the PoC tree found only environment-variable *names*: tokens are generated per run in memory (`crypto.randomBytes`).
  - A scan of the full Git history on all refs (AWS, GitHub, OpenAI-style, Vercel and JWT patterns, private keys) found no matches. No `.env`, key or credential file is in any commit.
  - The evidence copied into `report/data/gate1-blockers/` has local user paths removed.
- **Internal endpoints:** `/internal/counters` returns 404 without the ≥ 32-character bearer token, or with a wrong one. This was re-verified on both experiment apps. Every page carries `X-Robots-Tag: noindex, nofollow`.
  - Note: the token comparison uses `!==`, not a constant-time comparison. That is acceptable for a PoC token that is unset after runs, but must not be copied into production code.
- **Process stop on 14 Dec 2026 (operator error, revision 1).** Re-examined from the session transcript, which is the only record:
  - **What ran:** at 13:17:20 IST, the fallback was `pkill -f "next start -p 3102" || taskkill /F /IM node.exe /FI "WINDOWTITLE eq none"`, with all output discarded. So there is **no record of what, if anything, `taskkill` stopped.**
  - **Evidence it matched nothing:**
    1. The test server (PID 14440) was still running 18 s later and was then stopped by PID.
    2. Three other Node processes (PIDs 28124, 23420 and 17684) were running 18 s later, and are **still running now**.
    3. Running the same filter today with `tasklist`, which uses the same filter engine, matches **none** of the current Node processes (their window title is "N/A").
  - **What I can't prove:** that no other Node process that existed before 13:17:20 was stopped. No process list from before the command exists, and Windows process-exit auditing (event 4689) is not enabled on this machine.
  - **Since then:** in revision 1 and revision 2, every server was started as a child of the test script and stopped through its own handle (exact PID). I stopped two of my own runaway background jobs by their task ID and then checked: no orphaned Node or Playwright Chromium processes were left.

## 8. Revision 2: blocker investigation

Every experiment lives in `poc/rendering/experiments/`. Commands run from `poc/rendering/` unless noted.

### 8.1 M1: supported rendering architectures

**The failure, re-confirmed.** `experiments/m1/direct` is the guest route exactly as specified. `next build` (16.5.1, Turbopack) stops with:

> `Error: You're importing a component that imports react-dom/server. To fix it, render or return the content directly as a Server Component instead for perf and security.`

The trace runs `App Route: ./direct/lib/render.mjs ← data.mjs ← …/route.js`. The "Learn more" link in the message points to a docs section that does not exist in 16.5.1's bundled documentation, and the bundled App Router docs never mention this restriction.

**Set-up for a fair comparison.** All three apps share:
- one install of `next@16.5.1`, `react@19.3.1` and `react-dom@19.3.1` (`experiments/m1/package.json`);
- the same fixtures, hashed CSS/JS, fonts, media, counters route and CSP (`experiments/m1/setup.mjs`).

Tests run through `experiments/m1/run-m.mjs`. It applies M1–M3 with the same rules as `scripts/m-tests.mjs`, and adds two diagnostics: real CSP violations reported by Chromium, and a check that the language-toggle island works.

| | **Option A:** Server Component `page.jsx` | **Option B:** template functions in the Route Handler | **Option C:** separate renderer |
|---|---|---|---|
| **Approach** | The root layout sits under `app/i/[slug]/`, so `<html lang>` follows the slug. Metadata API for the head and OG. `'use cache'` around the data and the composition | `h(tag, props, ...children)` with React's call shape. It escapes every text and attribute value, allowlists URLs, and refuses `on*`, `style`, `<script>` and `<style>`. The composition is generated from `src/composition-core.mjs`; only the import line changes | A separate Node service, or a publish-time job, renders the HTML outside Next.js; the guest route serves the stored string |
| **Build** | ✓ (`logs/option-a-build.log`) | ✓; F1 and F2 slugs prerendered at build (11 static pages in all) | Not built |
| **M1 dev = prod (12 slugs)** | ✗ 12 of 12 differ: dev HTML carries extra dev scripts (30.3 KB vs 24.5 KB) | ✓ 12 of 12 identical | — |
| **M2 (12 slugs)** | ✗ **0 of 12**: 14 inline `<script>` per page (12 RSC payload, 1 bootstrap, 1 Turbopack runtime) | ✓ **12 of 12**; exact CSP | — |
| **CSP in Chromium** | 14–17 violations per page. React cannot hydrate (the page still shows, and the external island still works) | **0 violations** | — |
| **Next.js's "SRI" option** (`experimental.sri`) | Adds `integrity` to 5 of 7 external scripts. The 14 inline scripts remain, and so do the 14–17 violations. **The docs' claim that SRI allows a strict CSP with static pages does not hold for App Router pages** | Not needed | — |
| **Nonce CSP** (the documented strict path) | Not built. By its definition it keeps inline scripts, so M2 fails as written. The docs say it needs per-request rendering and is incompatible with Partial Prerendering | Not needed | — |
| **M3** | ✓ requests 2–50: 0 reads and 0 renders; restart 0/0 | ✓ requests 2–50: 0 reads and 0 renders; restart 0/0 | — |
| **Served HTML** (f1-mr / f3-mr / f2-en) | 28.6 / 49.1 / 46.9 KB (the RSC payload repeats the content) | **8.6 / 16.5 / 16.2 KB** | — |
| **JavaScript per guest page** | 6 requests; 574 KB (177 KB gzip) | **1 request; 0.6 KB** (the island) | — |
| **Local latency, cache hit p50** (indicative only) | 3.9–4.9 ms | 2.8–3.8 ms | Plus one network hop |
| **Server render cost, F3 × 4 locales** (indicative) | React RSC | **0.48–0.62 ms** vs 1.9–2.1 ms with React `renderToStaticMarkup` | — |
| **Security** | Needs `'unsafe-inline'`, or nonces with dynamic rendering. Either weakens SECURITY-AND-PRIVACY §2 or breaks M3/static | Strict CSP kept. The escaping is the only XSS control in the HTML, so it was tested hard (below) | Adds a credentialed internal call or a storage write path |
| **Fit with the architecture** | Contradicts §6.2's "no inline executable code" goal | **Same URL, headers, CSP, cache tags and composition model.** Same output for both shells | New deployable, new failure mode, more ops. Changes production architecture |
| **Against M1–M3 as written** | **Fails M1 (dev = prod) and M2** | **Passes M1–M3 locally** (see the wording caveat) | Not justified, because B passes |

**Option B security tests** (`experiments/m1/option-b/test-escaping.mjs`; result `data/gate1-blockers/m1-option-b-escaping.json`):

| Test | Result |
|---|---|
| **Equivalence.** All 3 fixtures × 6 surfaces × each locale, plus the multi-locale web form, parsed by Chromium's HTML parser | **144 of 144** identical to React's parsed output, after removing the image-preload `<link>` elements React adds (48 of the 144 are also byte-identical) |
| **Hostile text.** 26 payloads put into **every** user-controlled string of F3, on 3 surfaces. Payloads include `<script>`, attribute break-outs with `"` and `'`, `</p><style>`, comments, CDATA, `<svg onload>`, `<noscript>`/`<textarea>`/`<title>` parser-context tricks, NUL, lone surrogates, bidi overrides, template syntax, and Marathi mixed with markup | **78 of 78** safe. The parsed DOM is identical to React's; the element structure is unchanged; there are 0 script, style or `on*` constructs; every text node and `alt` round-trips exactly. The only normalisation is the HTML parser's own CR→LF |
| **URLs.** 22 hostile URLs: `javascript:` in mixed case and with tab, newline, space or control-character obfuscation; `vbscript:`; `data:`; `//host`; `/\host`; `\\host`; foreign origins; look-alike hosts; `user@host`; wrong ports; `blob:`; `file:` | **22 of 22 refused; 3 of 3 valid URLs accepted.** B is stricter than React: React 19 neutralises `javascript:` but **emits `//evil.example/x.png` unchanged**, while B refuses to render |
| **Policy.** `onclick`, `onClick`, `style`, `<script>`, `<style>`, attribute-name and tag-name injection, object children, object attribute values, void elements with children | **10 of 10 refused** |
| **Forgery.** Faking trusted markup through `Object.create(prototype)`, a JSON look-alike, or the constructor | **All harmless.** Trusted values are tracked in a private `WeakSet`, so `instanceof` tricks don't work |

**Wording caveat (not a criterion change).** M1's text says: "The handler imports the compositions and `renderToStaticMarkup`." Under B, the handler imports the compositions and B's own `renderToStaticMarkup`, not React's. Everything M1 measures holds: the build succeeds and dev = prod. But SYSTEM-ARCHITECTURE §6.2 names React's function. **I have not marked M1 as passed.** That needs your decision (decision 1).

**If B is adopted, the following must be re-run:**
- **M4 parts 1–3 and D1.** React's `renderToStaticMarkup` adds one `<link rel="preload" as="image">` per image (96 across the 144 cases), and B does not. Pixels are not expected to change, but parity must be re-measured.
- **The host-A deploy**, to confirm output tracing on Vercel.

**Recommendation: Option B,** for one composition used by the guest page, the print shell, the host-A route and the builder preview.
- **Trade-off:** we own an 86-line HTML builder and its escaping, rather than React's. Mitigations: the security tests above, React kept as the test oracle, and a rule that only `h()` can produce trusted markup.
- **Not (a)** (the hidden runtime import), **not A**, and **not C.**

### 8.2 P3: why the page box is off, and what the print shops must check

**Sweep method** (`experiments/p3/page-box-sweep.mjs`; `data/gate1-blockers/p3-page-box-sweep.json`):
- 18 ways of specifying A5 and A4, plus 160 sizes from 100 to 307 mm wide;
- every page box read from the raw file and through `pdfinfo -box`;
- a 100 mm square at (10 mm, 10 mm) located in the content stream;
- 10 repeat renders, and 7 other `page.pdf()` options.

| Finding | Evidence |
|---|---|
| **Every value is a whole number of 1/300-inch units** (0.24 pt). A5 = 1750 × 2479 units, A4 = 2479 × 3508 units | All 323 dimensions |
| **The model fits all 323 dimensions exactly:** points = round(size in pt); units = round(float32(points × 300/72)); MediaBox = units × 0.24 pt. Simpler models fit 50 to 304 of the 323. The x.5 ties need the single-precision step | Model fit in the sweep |
| **The worst case is ±0.62 pt** for arbitrary sizes. For A5 the best achievable is **+0.47 pt wide and −0.32 pt high**; for A4, **−0.32 pt wide and +0.03 pt high** | Sweep and model |
| **All CSS ways give the same box:** `148mm 210mm`, pt, px, in, and the named size `A5` | 5 of 5 identical |
| **`page.pdf({width, height})` and `format` are worse.** They give 420.00 × **595.92** for A5, 0.64 pt too high | Different code path (not used in production) |
| **The result is fully reproducible:** 10 of 10 identical for A5 and A4. `tagged`, `printBackground`, `scale`, `landscape`, `outline` and margin options have no effect | Repeat and option checks |
| **Only a MediaBox is written:** no CropBox, TrimBox, BleedBox, ArtBox, UserUnit or Rotate. `pdfinfo` shows the other boxes only as defaults equal to the MediaBox | Raw file and `pdfinfo` |
| **Content is at 100% scale, anchored top-left.** Box edges snap to whole CSS pixels (1/96 in = 0.75 pt): the square sits at 28.50 pt (expected 28.35) and is 283.50 pt wide (expected 283.46). Error ≤ 0.375 pt (0.13 mm) | Content stream |
| **It is a known upstream behaviour:** puppeteer issue #2278 (open since 2018) shows a 73 pt page coming out at 72.96 pt. The model predicts exactly that | Upstream report |

**Conclusion.** No CSS or Chromium option can produce an A5 MediaBox within ±0.1 pt, or within ±0.25 pt. P3 stays **FAIL** as written. I have not post-processed any PDF, and I have not changed the tolerance.

**Options for decision 2:**

| Option | What it does | Trade-offs |
|---|---|---|
| **(i) Rewrite the page boxes after rendering** | Set the MediaBox to the exact size, anchored at the top edge: `[0 −0.32 419.53 594.96]` for A5. Optionally add a TrimBox equal to it | Needs a PDF library: a new dependency (for example `pdf-lib`, MIT, which needs licence approval) and one more step per export. The content stays where Chromium put it. It does not fix the 0.75 pt edge snapping inside the page |
| **(ii) Change the criterion** | For example ±0.5 pt | **Your decision.** Only if both print shops confirm that 0.17 mm is irrelevant to them |
| **(iii) Press-PDF route** | Host C with Ghostscript | Stays deferred, as approved |

**Explanation for the print shops** (technical; it can be sent as is):

> Our A5 PDF's page box (MediaBox) is **420.00 × 594.96 pt = 148.17 × 209.89 mm**, not 148.00 × 210.00 mm. A4 is 594.96 × 841.92 pt = 209.89 × 297.01 mm. The file has no TrimBox, BleedBox or CropBox, so your tools will treat the MediaBox as the trim size. The artwork is at 100% scale and anchored to the top-left corner. The extra 0.17 mm is blank paper on the right edge. The missing 0.11 mm is cut from the bottom edge, inside a 16 mm margin. There is no bleed. All text and artwork are at least 6 mm inside the page.

**What must be validated physically** (group R; mandatory before P3 can close):
1. **Page recognition.** Does your preflight or RIP accept the file as A5, or flag a non-standard size? Does it then scale, centre or reject the file?
2. **Scaling.** Print at 100%. Measure a 100 mm reference bar to ±0.2 mm on the press and on the home printer. Also try the viewer's "Fit to page" setting, which shrinks by 0.11%.
3. **Cropping and trim.** After trimming to 148 × 210 mm, measure all four margins. Expected (A5): 16 mm top and bottom, 14 mm left and right, within your trim tolerance. Check that nothing inside the 6 mm safe zone is lost.
4. **Imposition.** If you centre the page on the sheet, the artwork moves 0.08 mm horizontally and 0.06 mm vertically. Is that within your registration tolerance?
5. **Print output.** Hairlines ≥ 0.25 pt, text 9–10 pt, colours and grayscale, and the QR code scanning (group R as written).

Checks 2–4 need **calibration marks** in the test files: a 100 mm bar and corner ticks at 6 mm. They are **not** in the fixtures yet. Adding them to the print-shop test files only, not to the product design, is a small change to the PoC fixtures, which I would make once you confirm.

### 8.3 QR library

**Method** (`experiments/qr/qr-eval.mjs`; `data/gate1-blockers/qr-eval.json`):
- Candidates were installed **outside the repo** in a scratch folder, for testing only. Nothing was added to the PoC.
- Decoder: `zxing-wasm` 3.1.9 (MIT, ZXing-C++), loaded from its local WASM file with no CDN fetch.
- **Excluded:**
  - `qr` (paulmillr): dual MIT OR Apache-2.0, so it falls outside the MIT-only rule;
  - `@paulmillr/qr`: deprecated;
  - `qrcode-svg`: last release 2019;
  - `jsqr`: Apache-2.0, so it wasn't used even as a test tool.
- Payloads are synthetic share URLs on the reserved `.example` domain.

| | **`lean-qr` 2.7.4** | `qrcode` 1.5.4 | `uqr` 0.1.3 | `qrcode-generator` 2.0.4 |
|---|---|---|---|---|
| **Licence** | MIT | MIT | MIT | MIT |
| **Runtime dependencies** | **0** | 3 direct, 26 in all (`yargs` CLI tree, `pngjs` 5) | 0 | 0 |
| **Last release / last push** | 2026-09-07 / 2026-12-13 | **2024-08-05 / 2024-08-23** | 2026-04-03 / 2026-04-03 | 2025-08-07 / 2026-02-14 |
| **Open issues + PRs** | 2 | 128 | 0 | 65 |
| **Adoption (weekly downloads)** | 0.3 M; one maintainer | 45 M | 13 M; unjs org | 10.6 M |
| **Types and ESM** | Yes | No | Yes | Yes |
| **Error-correction levels** | L, M, Q, H; can also raise to the highest level that fits | L–H | L–H | L–H |
| **Automatic mode selection** (upper-case URL) | ✓ v2/v3 | ✓ | ✓ | ✗ byte mode only, so the symbol is 1–2 versions larger |
| **Matrix identical to the others** (9 cases) | **9 of 9**, matching `qrcode` | 9 of 9 | 8 of 9 (one different valid mask) | 1 of 9 (different mask choice; still valid) |
| **Decodes** (9 matrix cases) | 9 of 9 | 9 of 9 | 9 of 9 | 9 of 9 |
| **SVG** | ✓ 6.5 KB; has a fixed `width`, so CSS must size it | ✓ **2.0 KB**, `crispEdges` | ✓ 10.6 KB | ✓ 13.5 KB |
| **Native PNG** | ✓ (`extras/node_export`), 604 B | ✓ (via `pngjs`), 3.0 KB | ✗ | GIF only |
| **No `style=`, `<style>` or script in the SVG** | ✓ | ✓ | ✓ | ✓ |

**The print path, for all four:**
- **Route:** the SVG goes inline into an A5 page, through Chromium to PDF, then through poppler to a raster, then into the decoder.
- **Vector:** the PDF holds the code as vector paths (0 raster images).
- **At 20 mm including the quiet zone** (version 4, error correction Q; the symbol itself is 16.1 mm): it decodes at 600, 300, 150, 100 and 72 dpi.
- **At 15 mm:** it decodes at 100 dpi and above (1.4 px per module), and fails at 72 dpi (1.0 px per module).
- **Module widths** along the timing row at 600 dpi are 11–12 px for an ideal 11.52 px. That is the same for every library, because Chromium does the drawing.

**Recommendation: `lean-qr` 2.7.4, pinned exactly, as a PoC dependency.**
- **Why:** it is MIT with no dependencies; actively maintained; produces the canonical matrix; and offers SVG plus native PNG and all four error-correction levels.
- **Trade-off:** one maintainer and modest adoption. Mitigations:
  - an exact pin;
  - no transitive dependencies;
  - QR encoding is a fixed standard (ISO/IEC 18004), and our test cross-checks matrices against `qrcode` and an independent decoder.
- **Fallback:** `uqr` 0.1.3 (org-maintained, but version 0.x and SVG only).
- **Proposed print defaults, for the designer and print shops to confirm:**
  - error correction **Q**;
  - **20 mm** minimum with a 4-module quiet zone;
  - the canonical share URL only, which is fixed before the first printed QR under ADR-014.
- **Physical scanning on real phones stays in group R.**

### 8.4 Marathi and Gujarati

**Method** (`experiments/indic/shaping-diagnosis.mjs`; `data/gate1-blockers/indic-shaping-diagnosis.json`): every V3 corpus string was shaped by HarfBuzz three ways: as Marathi (`mr`), as Hindi (`hi`), and with no language. Each engine was then compared with all three.
- **react-pdf** shapes with fontkit 3.0.0. Its glyph IDs and positions were compared exactly, with fontkit called exactly as `@react-pdf/textkit` calls it.
- **Satori and Chromium** were compared as rasters, using the V1 method.

| Engine (Mukta, 95 Marathi strings; 36 differ between `mr` and `hi`) | Result | Where it fails |
|---|---|---|
| **react-pdf 4.9.2** | Equals the **Hindi** shaping in 33 strings, and Marathi only where the forms happen to match | **Shaping: the language is never passed.** `@react-pdf/textkit` 7.1.0 calls `font.layout(text, features, undefined, undefined, 'ltr')` (`lib/index.js` lines 337 and 1278). **The engine itself is not the problem:** fontkit given the `MAR ` language matches HarfBuzz Marathi on **95 of 95** strings in Mukta and in Tiro Devanagari Marathi |
| **Satori 0.65** | Hindi forms in 18 strings. **3 strings match no reference:** मुहूर्त, दुःख, and मुहूर्त: दुपारी १२ वा. ३५ मि. (in Hindi: राष्ट्र, दुःख) | **Shaping:** no language input reaches the shaper. **Layout:** marks are misplaced (stacked below-base vowels, visarga) |
| **Chromium 160, `lang="mr"`** | **95 of 95 Marathi** | — |
| **Chromium, `lang="hi"` or no `lang`** | Hindi forms, the same as react-pdf and Satori | **Chromium is right only when `lang="mr"` is set.** This applies to every surface, including OG images and e-mails, and not only the composition (which already sets `lang` on each article) |

**Exact Marathi-specific forms in Mukta**, and how many strings use each:
- **श** with or without a vowel sign: श 10, शु 4, शी 4, शि 4, शा 1;
- **ल**: ल 10, ले 3, ली 2, ल्ला 1;
- **the digits ५ and ८**: 3 and 1.

Example strings: लक्ष्मी, शुभ, लग्न, शनिवार, ॥ श्री गणेशाय नमः ॥, आहेर: ₹ ५,०००/- नको।. Tiro Devanagari Marathi draws Marathi forms by default: it has no language systems, so its `mr`, `hi` and default shaping are identical.

**Two further findings:**
- **ZWJ handling in fontkit (Tiro).** Glyphs match HarfBuzz, but positions differ on दर्‍या, क्‍ष and र्‍य. These are Marathi eyelash-ra and explicit half forms written with U+200D. That would matter if react-pdf were ever patched.
- **Other V3 flags, isolated.** On कृपा, राष्ट्र, તર્ક and રાહુલ શાહ, fontkit's glyphs and positions match HarfBuzz, yet react-pdf's output was flagged. So the difference comes after shaping, in react-pdf's layout or PDF output. Its exact cause was not isolated: these are negative controls only.

**Gujarati coverage** (`experiments/indic/coverage.mjs`; `data/gate1-blockers/font-coverage.json`):
- **Hind Vadodara lacks:**
  - all ten **Gujarati digits** ૦–૯;
  - the Sanskrit vowels ઌ ૠ ૡ and the vowel signs ૄ ૢ ૣ.

  Noto Sans Gujarati, Noto Serif Gujarati and Rasa cover every Gujarati digit and letter; Rasa lacks only ૰.
- **What Chromium does with the missing digits.** With Hind Vadodara alone, Chromium draws them from **Nirmala UI, a Windows system font** (`CSS.getPlatformFontsForNode`). On Linux hosts the fallback would differ or fail. With Noto Sans Gujarati as the next face in the stack, the digits come from that web font, deterministically.
- **Devanagari.** Every candidate covers the Marathi-critical characters: ॲ ऑ ऱ ळ ॅ ॉ ॰ ₹. Tiro's 23 gaps are Vedic, Sindhi and Kashmiri extensions. Mukta's one gap is ॸ (Marwari).

**The beta commitment is unchanged:** English and Marathi. Hindi and Gujarati remain engine-level validation only.

### 8.5 PDF text extraction

**Method** (`experiments/pdf-extraction/extraction-diagnosis.mjs`; `data/gate1-blockers/pdf-extraction-diagnosis.json`). Three PDFs:
- two controlled PDFs, one Marathi cluster per line, in Mukta and in Tiro;
- the real F1-mr A5 fixture.

| Finding | Evidence |
|---|---|
| **Fonts are correct.** Type0 / CIDFontType2, Identity-H, embedded subset, ToUnicode present, 0 unmapped glyphs | All 3 PDFs |
| **Chromium uses `/ActualText` for clusters a CMap cannot express.** Where glyph order differs from text order (कि, reph र्थ, श्री, मुहूर्त) or a glyph has no single code point (Marathi श in Mukta), it wraps the glyphs in `/Span <</ActualText …>> BDC … EMC` | 94 spans covering 190 of 357 glyphs in F1-mr |
| **One-to-many ToUnicode entries are used too,** for conjunct ligatures such as क्ष, ज्ञ, द्य, त्र and प्र. pdf.js extracts these correctly | All 3 PDFs |
| **pdftotext honours ActualText:** 13 of 13 controlled words and 70 of 70 fixture words | — |
| **pdf.js 6.5.438 ignores it**, even with `includeMarkedContent`. Its output is identical to a "ToUnicode only, drawing order" reconstruction: 6–7 of 13 words and 33 of 70. An ActualText-aware reconstruction gets 13 of 13 and 70 of 70 | — |

**Conclusion.** The cause is the **extraction library** (pdf.js does not support ActualText). It is not font encoding, ToUnicode or embedding. The Chromium PDF meets P1, and carries correct text for ActualText-aware tools.

**For X1 and decision #15:**
- Firefox's viewer is pdf.js, so copying Marathi from Firefox will garble reordered clusters.
- Chrome's built-in viewer is PDFium, not pdf.js; X2 will show its behaviour.
- **No architecture change is proposed** for one extraction tool.

### 8.6 Commands and outputs

| Step | Command | Result |
|---|---|---|
| Setup | `cd experiments/m1 && npm install` (then `node setup.mjs`) | 22 packages; next 16.5.1, react 19.3.1 |
| M1 as specified | `cd experiments/m1/direct && next build` | exit 1; error quoted in §8.1 |
| Option B build | `cd experiments/m1/option-b && next build` | exit 0 |
| Option B tests | `node experiments/m1/option-b/test-escaping.mjs` | `ok: true` (§8.1) |
| Option B M1–M3 | `node experiments/m1/run-m.mjs experiments/m1/option-b option-b` | M1 ✓, M2 12/12, M3 ✓, CSP violations 0 |
| Option A build + tests | `POC_PAGE_CSP=1 next build`; `POC_PAGE_CSP=1 node experiments/m1/run-m.mjs experiments/m1/option-a option-a` | build ✓; M1 ✗ 12/12 differ; M2 0/12 |
| Option A with SRI | `POC_SRI=1 POC_PAGE_CSP=1 …` (same two commands, label `option-a-sri`) | M2 0/12; 14–17 violations |
| P3 sweep | `node experiments/p3/page-box-sweep.mjs` | Model 323/323; tables in §8.2 |
| QR | `QR_EVAL_DIR=<scratch> node experiments/qr/qr-eval.mjs` | §8.3 |
| Indic | `node experiments/indic/shaping-diagnosis.mjs`; `node experiments/indic/coverage.mjs` | §8.4 |
| Extraction | `node experiments/pdf-extraction/extraction-diagnosis.mjs` | §8.5 |

**Before and after.**
- **M1 build:** fails as specified; passes with B and with A.
- **M2 inline scripts:** 0 with B; 14 per page with A.
- **CSP violations:** 0 with B; 14–17 with A.
- **JavaScript per page:** 0.6 KB with B; 574 KB with A.
- **P3:** no change, by design. Diagnosis only.

## 9. Gate 1 matrix (after revision 2)

Automated results are local and preliminary. "Human" means people or physical prints. "External" means accounts, hosts or third parties.

| Group | Automated (local) | Human | External | Status |
|---|---|---|---|---|
| **V** V1–V3 | V1 ✓, V3 ✓ | V4 devices | Host re-run | **PENDING** (human, cloud) |
| **P** P1, P3, P4 | P1 ✓, P4 ✓; **P3 box ✗**, safe zone ✓ | P2 viewers; print-shop checks for P3 | Host re-run | **FAIL (P3)**; decision 2 |
| **X** (reported) | X1 measured; cause known | X2 | — | Reported; PO decision #15 |
| **N** native review | Packs ready | N1 (2 Marathi), N2 | Reviewer booking | **PENDING (human)** |
| **R** physical print | — | Presses and home printer | Print-shop bookings | **BLOCKED** (decision 3: QR; decision 2: P3 file variant) |
| **I** images | I1 ✓, I2 file ✓ | I2 on real platforms | Hosted URL | **PENDING** (cloud, human) |
| **O** operations | Script ready | — | Hosts A/B | **BLOCKED (cloud)** |
| **D** draft path | D1–D4 ✓ (re-run D1 if B is adopted) | — | Host re-run | PASS (local), pending host |
| **M1** | ✗ as specified; ✓ with B | — | Host A tracing | **FAIL as specified**; decision 1 |
| **M2, M3** | ✓ with B (M3 latency is recorded only) | — | bom1 | Pending decision 1 and cloud |
| **M4** | Parts 1–3 ✓ with React (re-run with B) | **Signed review** (designer + Marathi reviewer) | — | **PENDING (human)** |

**Gate 1 is not passed.** Mandatory criteria are failed (P3, M1 as specified), blocked (R, O, host runs), or waiting for people (N, M4 review, V4, P2, I2).

## 10. Decisions needing your approval

1. **M1: adopt Option B** (§8.1). One framework-independent composition (`h()`) for the guest Route Handler, the print shell and the host-A route, replacing React's `renderToStaticMarkup`.
   - This changes how SYSTEM-ARCHITECTURE §6.2 is implemented. It does not change M1–M4.
   - Please also confirm that B's builder counts as M1's "`renderToStaticMarkup`", or tell me how you want the M1 wording handled. The docs are yours to edit.
   - On approval, I implement it in the PoC only, re-run M1–M4 and D1, and leave the `turbopackIgnore` variant unused.
2. **P3** (§8.2):
   - **(a)** Confirm the approved tolerance: **±0.1 pt** (on `main`) or **±0.25 pt** (your brief).
   - **(b)** Choose (i) post-processing, which needs a PDF-library dependency to approve; (ii) a criterion change after print-shop evidence; or (iii) keep FAIL until host C.
   - **(c)** Approve adding calibration marks to the print-shop test files.
   - My recommendation: send the raw Chromium files with calibration marks to both shops with the §8.2 questions, then decide (i) or (ii) on their answers.
3. **QR:** approve **`lean-qr@2.7.4`** (MIT, exact pin) as a PoC dependency, with the proposed defaults (Q, 20 mm, 4-module quiet zone) for the designer and print shops to confirm. Needed before the print files go out.
4. **Hind Vadodara:** drop it from the Gujarati candidates, or keep it only with Noto Sans Gujarati as the digit fallback. Engine-level only; not a beta language.
5. **Composition rule:** make "`lang` is set on every text container, on every surface" an explicit renderer rule. Without it, Chromium draws Hindi forms for Marathi (§8.4).
6. **D2 rationale wording** in the planning docs, as in V3. The decision itself is unchanged.
7. **Decision #15 (X threshold):** measure X1 with an ActualText-aware extractor such as pdftotext, and record pdf.js (Firefox) separately as viewer compatibility, not as a defect in our PDFs.
8. **Cloud accounts** (§5): still needed for hosts A and B, O1–O3, M3 at bom1 and the Chromium 158 re-run.
