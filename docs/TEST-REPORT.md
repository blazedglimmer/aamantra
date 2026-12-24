# Test report: 24 Dec 2026

Environment:
- Windows 11, Node 26.15, Next.js 16.5.1 (production build, `next start` on port 3100);
- PostgreSQL 17 through embedded-postgres on 127.0.0.1;
- Chrome for Testing 160 for rendering and browser tests.

All data is synthetic. Exit codes are those of the npm scripts. **Every suite below ran on the final
application code, after the last code change.** Only documents changed afterwards.

## Summary (code at `e1af0e0`; the newer results are in the next section)

| Suite | Command | Tests | Pass | Fail | Skipped | Exit |
|---|---|---|---|---|---|---|
| Build | `npm run build` | - | - | - | - | 0 |
| Function contents and size | `npm run check:bundle` | 44 functions | 44 | 0 | - | 0 |
| Types | `npm run typecheck` | - | - | - | - | 0 |
| Lint | `npm run lint` | - | - | 0 | - | 0 |
| Unit | `npm run test:unit` | 75 | 75 | 0 | 0 | 0 |
| Integration on PostgreSQL | `npm run test:integration` | 94 | 94 | 0 | 0 | 0 |
| Rendering, PDF, Indic, QR | `npm run test:pdf` | 19 | 17 | **2 (P3)** | 0 | **1** |
| Browser and HTTP | `BASE_URL=http://localhost:3100 npm run test:e2e` | 41 | 41 | 0 | 0 | 0 |
| Dependencies | `npm audit` | - | - | 0 found | - | 0 |
| Canary: one test that must fail | `npm run test:unit` with it added | 76 | 75 | 1 | 0 | **1**, as it must |

**Runs that failed on the way, and why:**
- one full integration run failed a render test with "render timeout" after 618 seconds, with 0.7 GB of
  memory free and the app server running beside it. With the server stopped, two later full runs passed.
  Do not run the server and the integration suite together on a machine this short of memory;
- another failed because a staging configuration in a test lacked the new `EMAIL_REPLY_TO`. The test was
  corrected.

## After the remediation, 24 Dec 2026

All rows are for the committed code. "Clean clone" means a fresh `git clone` with `npm ci`, new random secrets,
its own database server and the CI file's own commands, on the same Windows computer.

| Command | Where | Exit | Tests | Pass | Fail |
|---|---|---|---|---|---|
| `npm run typecheck` | HEAD and clean clone | 0 | | | |
| `npm run lint` | HEAD and clean clone | 0 | | | |
| `npm run test:unit` | HEAD and clean clone | 0 | 88 | 88 | 0 |
| `npm run test:integration` | clean clone, 130 s | 0 | 100 | 100 | 0 |
| `npm run test:pdf` | clean clone | **1** | 19 | 17 | **2 (P3)** |
| `npm run test:visual` | clean clone, 48 s | 0 | 38 | 38 | 0 |
| `npm run build` | clean clone, 57 s | 0 | | | |
| `npm run check:bundle` | clean clone | 0 | 44 functions | 44 | 0 |
| `npm run test:e2e` | clean clone, 226 s | 0 | 47 | 47 | 0 |
| `npm audit` | HEAD | 0 | 0 vulnerabilities | | |

No test was skipped. P3 measured as before: A5 420 × 594.96 pt, A4 594.96 × 841.92 pt.

**Runs that failed on the way, and why:**
- `test:visual` failed once (37 of 38): Chrome stalled while three pages were captured at once under load. No
  image differed. Pages are now captured one at a time;
- one integration run was cut off by a 110-second limit set by the tester, so it gave no result. It was run
  again without a limit: 100 of 100;
- two test databases were set up at the same moment and one setup failed. Setups now take turns.

What was fixed and what is still limited: section N of
[FINAL-INDEPENDENT-ACCEPTANCE-AUDIT.md](FINAL-INDEPENDENT-ACCEPTANCE-AUDIT.md).

## Second round, 24 Dec 2026 (newest)

Unit 92/92, integration 106/106, browser 48/48, reference images 38/38, PDF 17/19 (P3). Details, and what has run on GitHub: section O
of [FINAL-INDEPENDENT-ACCEPTANCE-AUDIT.md](FINAL-INDEPENDENT-ACCEPTANCE-AUDIT.md).

## Failing tests (known, not hidden)

| Test | Result | Meaning |
|---|---|---|
| P3: A5 page box within ±0.1 pt of ISO 216 | 420 × 594.96 pt vs 419.528 × 595.276 | **P3 FAIL.** Gate 1 stays open. Tolerance not relaxed; no PDF post-processing. See P3-INVESTIGATION.md |
| P3: A4 page box within ±0.1 pt of ISO 216 | 594.96 × 841.92 pt vs 595.276 × 841.89 | Same cause: Chromium rounds to whole points, then floors to 1/300 inch |

## Added in the earlier round (19 Dec 2026)

- **Unit:**
  - fonts (subsets, coverage);
  - designs (registry, seal determinism, encoding);
  - IST time helpers;
  - CSP report parsing;
  - `next` validation;
  - observability (scrubbing, Sentry envelope against a local stub).
- **Integration:**
  - shared rate limiter (atomic under 200 parallel hits; four processes share one limit; fail
    closed or open by policy);
  - media workflow (13 tests);
  - job runner and leases;
  - email outbox (6 tests);
  - language-demand answer;
  - **account deletion, restore and purge**;
  - **rollback**;
  - **OG retry and attempt limit**.
- **Rendering:**
  - per-design A5 PDFs for all four candidates (fonts, ≤ 3 pages, text extraction);
  - **OG cards for 4 designs × 2 languages**: 1200 × 630 JPEG, 20–51 KB (limit 250 KB).
- **End-to-end:**
  - autosave and sections;
  - rate-limit 429 with Retry-After;
  - CSP violation reports;
  - font budgets (guest mr 336 KB, guest en 72.5 KB, sign-in 63.8 KB, landing 390 KB);
  - axe-core accessibility rules on 16 pages: 0 violations. **This is not a WCAG conformance
    claim.**
- **Flaky tests fixed:**
  - the admin journey (abandoned prefetches kept Puppeteer from ever reaching network idle);
  - the landing font duplicate (a Chrome cold-cache race, now reported but not counted; see
    FONT-BUDGET.md).

## Added in this round (up to 24 Dec 2026)

- **Browser journey** (`test/e2e/journey.test.ts`): empty form, bilingual invitation on a phone, submit,
  admin second factor, approval, guest page, every download, keepsake archive, offline and back, takedown.
- **Lifecycle under load** (`lifecycle.test.ts`, 19): two people acting at once, decisions bound to the
  reviewed version, public files removed on every way offline. 18 of the 19 failed on the old code.
- **Restore drill** (`replay.test.ts`, 5): a copied database gets back every deletion, takedown and hold.
- **Exports** (`exports.test.ts`): render once under concurrent requests, retry limits, archive, held photos.
- **Accessibility:** keyboard walk over 16 pages, reflow at 320 px, no sideways scrolling on phones.
- **Names not cropped:** compares ink with and without the entrance animation.
- **Uploads:** three runs finishing one upload at once. **Unit:** production configuration, request IDs,
  metrics, calendar files, ZIP.

## What each suite covers

**Unit:**
- HTML escaping and attribute safety (12 tests);
- QR model: ECC Q, minimum size, quiet zone, determinism (6);
- Marathi and English date and time formatting (6). The time-of-day periods are pinned to the code's table and remain PENDING NATIVE REVIEW;
- IDoc assembly: precision rules, locales, main event, completeness (10);
- crypto helpers (3).

**Integration** (one fresh, migrated database per file, `aamantra_test_<file>`, used as the runtime role):

*Database guarantees:*
- privileges: no TRUNCATE; no UPDATE or DELETE of the audit log; versions immutable; no slug deletion; no DDL;
- slug rules: one active per invitation; RETIRED is final; hashes permanent and never reused;
- cross-celebration reference triggers;
- versions only reference READY media of their own celebration;
- invitation state checks; celebration locale checks.

*Services:*
- authorisation: NOT_FOUND for another user's IDs on every read and write;
- revision conflicts;
- validation: languages, map links, Hindi refused for customers, text normalisation;
- venues; duplicate, delete and restore; local-draft import (idempotent, never across accounts);
- full publishing lifecycle: incomplete drafts refused, consent required, admin notified through the outbox only to synthetic addresses, approval, slug format, draft edits invisible to guests, address precision applied to the snapshot, link change redirect, unpublish, republish, takedown, path-traversal slugs;
- rejection email; review links: signature, tampering, revocation; aggregate statistics;
- share URL refused outside local without `SHARE_BASE_URL`; self-approval refused outside local.

*Media:*
- EXIF including GPS stripped; orientation applied; WebP variants;
- non-images and SVG rejected; uploads refused when the flag is off;
- public copies only after approval, under random keys, withdrawn on takedown.

*Jobs:* purge retires slugs and removes long-deleted celebrations.

**Rendering** (production Chromium path):
- A5 PDFs for Marathi, English, and engine-level Hindi and Gujarati embed the intended fonts, with no system fallbacks;
- P3 page sizes (2 failing);
- the QR in the print composition decodes to the share URL at ECC Q via zxing-wasm;
- draft exports carry no QR;
- byte-identical PNGs for identical input;
- the renderer blocks external requests.

**End-to-end, HTTP** (against `next start`):
- every app page carries a per-request nonce, and every `<script>` uses it, including routes the build marks as partially prerendered;
- guest page: strict CSP, no inline script, only the hashed same-origin island, `noindex`;
- signed-out visitors get 307 to sign-in, and a forged session cookie is still refused;
- invite-only: no code is sent to a non-invited address, with the same response shown;
- sign-in with an emailed code; draft PDF download; QR SVG with 4-module quiet zone and ≥ 20 mm;
- another user cannot distinguish someone else's celebration from a nonexistent one (identical 404 bodies on route handlers; identical not-found UI on pages);
- the admin console is hidden from non-admins; admins without TOTP are sent to enrol;
- cron refuses a missing or wrong secret; cross-site auth POSTs are refused.

**End-to-end, browser** (puppeteer-core with Chrome for Testing). Every page is checked for CSP violations, page errors and 5xx:
- landing;
- sign-in through the UI, including the first-use consent step;
- dashboard;
- all seven builder steps with the live preview rendering the draft;
- share and preview pages;
- a wording edit that saves, advances and shows in the preview after reload;
- guest page at phone size with fonts loaded and native-digit countdown;
- admin TOTP enrolment, a wrong step-up code refused, the right one unlocking the console, recorded in the audit log.

## Defects found by these tests and fixed

1. The builder's live preview was blank: the proxy CSP (`frame-ancestors 'none'`) overrode the preview route's own policy.
2. Landing samples and the no-account preview loaded without styles: the opaque-origin sandbox was blocked by `Cross-Origin-Resource-Policy: same-origin`.
3. React hydration error on the share page: a capability check ran during render, and dates were formatted in the runtime time zone.
4. The guest countdown showed Latin digits in Marathi.
5. Devanagari text could not be stored, because the local database encoding was WIN1252.
6. Signed-out visitors were redirected client-side with HTTP 200; a proxy check now gives a real 307.
7. Server modules could not be loaded outside Next (`next/headers` import), so the access check was split out.

## Not tested / blocked (environment limits)

| Area | Why |
|---|---|
| Vercel Blob adapter against a real store (the upload flow is built and tested with the local adapter) | No cloud access or spending authorised |
| Resend email delivery | No account or key; sending real email is out of scope |
| Serverless Chromium (`RENDERER=sparticuz`) | Needs the target host |
| Multi-instance caches on the host (rate limits *are* tested across four local processes) | Needs the target host |
| Real devices, WhatsApp previews, print shop output, native-speaker review, accessibility audit with assistive technology | Human and Gate 1 validation, not automatable here |
| Load and performance | Not in scope; no target environment |
| Development server (`next dev`) | Tests run against the production build |

## Not run in this session

- Paid print validation and any cloud test.
- The PoC suites under `poc/rendering/` (unchanged; their evidence is recorded there).
