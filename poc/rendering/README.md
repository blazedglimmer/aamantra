# Rendering PoC (Gate 1)

Proof of concept for Gate 1, kept under `poc/rendering/` on the single **`main`** branch (single-branch policy, PO decision 14 Dec 2026). It is separated from the application by directory and architecture: nothing here is imported by the app, and the root ESLint config ignores `poc/**`. Synthetic data only: no real people, photos or customer data, and no production resources. **This is not the application.**

**History.** The PoC was built in a separate worktree on the former `poc/rendering` branch. On 14 Dec 2026 it was copied into `main` (commit `68c1248`); that branch had no commits of its own. SHA-256 manifests of the 480 files were identical. Development continues on `main` only.

- **Spec:** `docs/planning/INVITATION-RENDERING-ENGINE.md` §2–§9 and `docs/planning/SYSTEM-ARCHITECTURE.md` §6 (on `main`).
- **Results:**
  - [report/GATE-1-REVISION-3-REPORT.md](report/GATE-1-REVISION-3-REPORT.md) is the current report: Option B, re-runs and consolidation.
  - [report/GATE-1-INTERIM-REPORT.md](report/GATE-1-INTERIM-REPORT.md) holds revisions 1 and 2, kept for history.
- **Print shops:** [report/PRINT-SHOP-CHECKLIST.md](report/PRINT-SHOP-CHECKLIST.md) (procedure, quote request, budget and evidence rules). Results go in [report/PRINT-VALIDATION-LOG.md](report/PRINT-VALIDATION-LOG.md). The files to send are frozen in `report/evidence/print-shop-2026-12-14/`.
- **Cloud spending:** [budget-ledger.md](budget-ledger.md).

## Execution checklist (approved 14 Dec 2026)

| Area | Item | Status |
|---|---|---|
| Branch | ~~`poc/rendering` in a separate worktree~~ **`main` only** (PO decision 14 Dec 2026). Code only under `poc/rendering/`; the only root change is the ESLint ignore for `poc/**` | ✅ |
| Dependencies | `lean-qr` 2.7.4 (MIT, exact pin; approved 14 Dec 2026, PoC only), `puppeteer-core` 26.1.0, `@sparticuz/chromium` 158.0.1, `harfbuzzjs` 1.6.4, `pdfjs-dist` 6.5.438, `pixelmatch` 8.0.0, `pngjs` 7.0.0, `satori` 0.65.0, `@react-pdf/renderer` 4.9.2, `playwright` 1.66.0; `next` 16.5.1 / `react` 19.3.1 (same versions as `main`) | ✅ |
| Local tools | Poppler 26.09.0, HarfBuzz CLI 15.2.0 (in `%USERPROFILE%\.aamantra-poc-tools`, outside the repo). Python/fontTools replaced by HarfBuzz's cmap listing. Docker/Podman not installed (needs WSL2) | ✅ / see report §3 |
| Assets | OFL fonts at a pinned google/fonts commit with SHA-256 lock; generated test image | ✅ |
| Infrastructure | Dedicated Vercel team (Pro, $15 project + team budgets with pause) and Cloudflare free account, both created by the PO | ⏳ PO |
| Tests | V1–V3, P1/P3/P4, X1, I1/I2 (files), D1–D4, M1–M4 locally | ✅ (report §2) |
| Tests | Hosts A and B; O1–O3; M3 at bom1 | ⏳ cloud |
| Tests | N, R, V4, P2, X2, I2 on phones, M4 signed review | ⏳ people |

## How to run (local, from `main`)

All commands run from `poc/rendering/` unless noted. Tools outside the repo:
- Poppler 26.09.0 and HarfBuzz CLI 15.2.0, in `%USERPROFILE%\.aamantra-poc-tools`, or set `POC_TOOLS`, `POPPLER_BIN` and `HB_BIN`.
- QR decoding uses `zxing-wasm` 3.1.9 (MIT), an exact-pinned devDependency installed by `npm ci` (PO approval 14 Dec 2026). It is a test tool only: nothing in `src/` or `guest-app/` imports it.
  - It is a **test tool, not a PoC dependency.** It is not yet approved as a pinned dev dependency (report §10).
  - Without it, `qr-checks.mjs` reports decoding as SKIPPED.

```sh
npm ci                            # PoC dependencies (exact pins, from package-lock.json)
(cd guest-app && npm ci)          # guest app (Next.js 16.5.1, lean-qr 2.7.4)
npx playwright install chromium   # pinned Chrome for Testing
node scripts/fetch-fonts.mjs      # pinned OFL fonts, checked against fonts.lock.json
node corpus/build-corpus.mjs

node scripts/v1-shaping.mjs             # V1/V2
node scripts/v3-negative-controls.mjs   # V3
node scripts/indic-checks.mjs           # lang rule, no OS font fallback, stack coverage (+ negative controls)
node scripts/pdf-checks.mjs             # P1, P3, P4, X1 (pdftotext primary; pdf.js viewer compatibility)
node scripts/image-draft-checks.mjs     # I1, I2 files, D1–D4
node scripts/b-security.mjs             # Option B escaping, hostile input, URL policy, forgery (React = oracle)
node scripts/qr-checks.mjs                           # QR policy, vector output, decoding at 600–72 dpi
node scripts/prepare-guest-app.mjs && (cd guest-app && npx next build)
node scripts/m-tests.mjs                # M1–M3 (+ CSP violations in Chromium, island, determinism)
node scripts/m4-parity.mjs              # M4 parts 1–3 (the signed human review is separate)
node scripts/print-shop-files.mjs       # print-shop test PDFs + calibration page → out/print-shop/
node experiments/p3/page-box-sweep.mjs  # P3 diagnosis (page-box model)
node experiments/pdf-extraction/extraction-diagnosis.mjs
node scripts/env-manifest.mjs
```

- **Rendering (M1 Option B, D53):**
  - `src/composition-core.mjs` is framework-independent.
  - `src/composition.mjs` binds it to the Aamantra HTML builder (`src/html.mjs`), which every render path uses.
  - `src/react-oracle.mjs` binds it to React, for tests only.
- **Static font instances:** `assets/fonts/static/` is generated with `hb-subset --instance` (see the report).
- **`experiments/`** holds the revision-2 investigation (M1 options A/B/C, P3, QR, Indic, extraction). It is **frozen evidence** and ran against commit `68c1248`.
  - `experiments/m1` copies the pre-Option-B React composition. To re-run it, check out that commit's `src/`.
  - `experiments/p3` and `experiments/pdf-extraction` still run as is. The P3 sweep now also evaluates the single-precision page-box model.
  - `experiments/indic/coverage.mjs` prints its coverage table, then stops at the Hind Vadodara probe, because that font was removed from the registry. `scripts/indic-checks.mjs` covers that failure mode now.

## Quality checks (independent of the application, added 15 Dec 2026)

The root ESLint config ignores `poc/**`, so the application's lint never sees the PoC. The PoC has its own checks instead.
- **Prerequisites:** `npm ci` at the repository root and in `poc/rendering`. The lint and type-check commands use the root's ESLint and TypeScript, so the PoC adds no dependency for them.
- **Exit codes:** every command exits non-zero if any of its checks fails.

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint core recommended rules on `src/`, `scripts/`, `fixtures/`, `test/` and the guest app's own files. Frozen `experiments/` and generated copies are excluded |
| `npm run typecheck` | TypeScript `checkJs` on the same code; then the guest app's routes and `lib` files, with Next.js types |
| `npm run test:unit` | `node --test test/`: the HTML builder (escaping, refusals, URL policy, forgery), the QR model and the composition invariants |
| `npm run test:integration` | Prepares and builds the guest app, then runs M1–M3 (`m-tests`) and I1/I2 plus D1–D4 (`image-draft-checks`) |
| `npm run test:security` | `b-security`: equivalence with React, and hostile text, QR, head and URL input |
| `npm run test:qr` | `qr-checks`: QR policy, and decoding from the print PDFs with the pinned `zxing-wasm` |
| `npm run test:indic` | `indic-checks`: the language rule, no OS font fallback, coverage and negative controls |
| `npm run test:m4` | `m4-parity` levels 1–3 |
| `npm run test:pdf` | `pdf-checks` (P1, P3, P4, X1). **Exits 1 while P3 fails** (±0.1 pt; PO decision) |
| `npm run check` | lint + typecheck + test:unit + test:security |

## Safety rules (INVITATION-RENDERING-ENGINE §8.1)

- **Internal endpoints:** `/internal/*` routes return 404 unless `POC_INTERNAL_TOKEN` (≥ 32 characters) is set and sent as a bearer token. Unset the token after the runs.
- **No indexing:** `X-Robots-Tag: noindex, nofollow` on every response, plus a `noindex` meta tag on the pages.
- **Label:** pages and OG images carry "Sample – test invitation".
- **Calibration marks:** only in the print-shop test files (`scripts/print-shop-files.mjs`), never in `src/`, product designs or customer exports.
- **QR:** synthetic `https://share.example/…` URLs only; the canonical share URL is not decided (#1).
- **Secrets:** never in the repo. `.env*` is ignored.
- **Teardown:** within 7 days of the Gate 1 decisions, as in §8.1.
