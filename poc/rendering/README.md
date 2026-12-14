# Rendering PoC (Gate 1)

Isolated proof of concept on branch `poc/rendering`. **Never merged to `main`.** Synthetic data only: no real people, photos or customer data, and no production resources.

- **Spec:** `docs/planning/INVITATION-RENDERING-ENGINE.md` §2–§9 and `docs/planning/SYSTEM-ARCHITECTURE.md` §6 (on `main`).
- **Results so far:** [report/GATE-1-INTERIM-REPORT.md](report/GATE-1-INTERIM-REPORT.md).
- **Cloud spending:** [budget-ledger.md](budget-ledger.md).

## Execution checklist (approved 14 Dec 2026)

| Area | Item | Status |
|---|---|---|
| Branch | `poc/rendering` in a separate worktree; code only under `poc/rendering/`; the app's root files are untouched | ✅ |
| Dependencies | `puppeteer-core` 26.1.0, `@sparticuz/chromium` 158.0.1, `harfbuzzjs` 1.6.4, `pdfjs-dist` 6.5.438, `pixelmatch` 8.0.0, `pngjs` 7.0.0, `satori` 0.65.0, `@react-pdf/renderer` 4.9.2, `playwright` 1.66.0; `next` 16.5.1 / `react` 19.3.1 (same versions as `main`) | ✅ |
| Local tools | Poppler 26.09.0, HarfBuzz CLI 15.2.0 (in `%USERPROFILE%\.aamantra-poc-tools`, outside the repo). Python/fontTools replaced by HarfBuzz's cmap listing. Docker/Podman not installed (needs WSL2) | ✅ / see report §3 |
| Assets | OFL fonts at a pinned google/fonts commit with SHA-256 lock; generated test image | ✅ |
| Infrastructure | Dedicated Vercel team (Pro, $15 project + team budgets with pause) and Cloudflare free account, both created by the PO | ⏳ PO |
| Tests | V1–V3, P1/P3/P4, X1, I1/I2 (files), D1–D4, M1–M4 locally | ✅ (report §2) |
| Tests | Hosts A and B; O1–O3; M3 at bom1 | ⏳ cloud |
| Tests | N, R, V4, P2, X2, I2 on phones, M4 signed review | ⏳ people |

## How to run (local)

```sh
npm install                      # in poc/rendering
npx playwright install chromium  # pinned Chrome for Testing
node scripts/fetch-fonts.mjs     # pinned OFL fonts (+ checksums)
node corpus/build-corpus.mjs
node scripts/v1-shaping.mjs      # V1/V2
node scripts/v3-negative-controls.mjs
node scripts/pdf-checks.mjs      # P1, P3, P4, X1
node scripts/image-draft-checks.mjs  # I1, I2 files, D1–D4
M1_VARIANT=ignored node scripts/prepare-guest-app.mjs && (cd guest-app && npm install && npx next build)
node scripts/m-tests.mjs         # M1–M3
node scripts/m4-parity.mjs       # M4 parts 1–3
node scripts/env-manifest.mjs
```

- **Static font instances:** `assets/fonts/static/` is generated with `hb-subset --instance` (see the report).
- **`M1_VARIANT`:**
  - `direct` (the default) reproduces the M1 failure;
  - `ignored` is alternative (a), which is **not adopted** (report §4.1).

## Safety rules (INVITATION-RENDERING-ENGINE §8.1)

- **Internal endpoints:** `/internal/*` routes return 404 unless `POC_INTERNAL_TOKEN` (≥ 32 characters) is set and sent as a bearer token. Unset the token after the runs.
- **No indexing:** `X-Robots-Tag: noindex, nofollow` on every response, plus a `noindex` meta tag on the pages.
- **Label:** pages and OG images carry "Sample – test invitation".
- **Secrets:** never in the repo. `.env*` is ignored.
- **Teardown:** within 7 days of the Gate 1 decisions, as in §8.1.
