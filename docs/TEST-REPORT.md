# Test report — 18 Dec 2026

Environment:
- Windows 11, Node 26.15, Next.js 16.5.1 (production build, `next start`);
- PostgreSQL 17 via embedded-postgres on 127.0.0.1;
- Chrome for Testing 160 (Playwright cache) for rendering and browser tests.

All data is synthetic (`*@example.test`, invented names). Exit codes are the real process exit
codes of the npm scripts.

## Summary

| Suite | Command | Tests | Pass | Fail | Skipped | Exit |
|---|---|---|---|---|---|---|
| Type check | `npm run typecheck` | — | — | — | — | 0 |
| Lint | `npm run lint` (eslint over app, src, test, scripts) | — | — | 0 errors, 0 warnings | — | 0 |
| Unit | `npm run test:unit` | 37 | 37 | 0 | 0 | 0 |
| Integration (real database) | `npm run test:integration` | 21 | 21 | 0 | 0 | 0 |
| Rendering / PDF / Indic / QR | `npm run test:pdf` | 10 | 8 | **2** | 0 | **1** |
| End-to-end (HTTP + browser) | `npm run test:e2e` | 15 | 15 | 0 | 0 | 0 |
| Production build | `next build` | 38 routes + proxy | — | — | — | 0 |

The canary check from stage 1 still holds: a deliberately failing test made `npm run test:unit`
exit 1. Failures are not swallowed.

## Failing tests (known, not hidden)

| Test | Result | Meaning |
|---|---|---|
| P3: A5 page box within ±0.1 pt of ISO 216 | 420 × 594.96 pt vs 419.528 × 595.276 | **P3 FAIL.** Gate 1 stays open. Tolerance not relaxed; no PDF post-processing. |
| P3: A4 page box within ±0.1 pt of ISO 216 | 594.96 × 841.92 pt vs 595.276 × 841.89 | Same cause (Chromium rounds page sizes to its internal units). |

## What each suite covers

**Unit:**
- HTML escaping and attribute safety (12 tests);
- QR model: ECC Q, minimum size, quiet zone, determinism (6);
- Marathi and English date and time formatting (6). The time-of-day periods are pinned to the code's table and remain PENDING NATIVE REVIEW;
- IDoc assembly: precision rules, locales, main event, completeness (10);
- crypto helpers (3).

**Integration** (`aamantra_test` database, created fresh, migrated, used as the runtime role):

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
| Vercel Blob storage driver; direct-to-Blob uploads (not built) | No cloud access or spending authorised |
| Resend email delivery | No account or key; sending real email is out of scope |
| Serverless Chromium (`RENDERER=sparticuz`) | Needs the target host |
| Multi-instance behaviour (rate limits, caches) | Single local process |
| Real devices, WhatsApp previews, print shop output, native-speaker review, accessibility audit with assistive technology | Human and Gate 1 validation, not automatable here |
| Load and performance | Not in scope; no target environment |
| Development server (`next dev`) | Tests run against the production build |

## Not run in this session

- The previously authorised paid print validation and any cloud test.
- The PoC suites under `poc/rendering/` (unchanged; their evidence is recorded there).
