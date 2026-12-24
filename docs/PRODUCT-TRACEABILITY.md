# Requirements-to-code traceability

Audit started 19 Dec 2026, by reading the code, the planning documents (Revision 2.2), the ADRs,
the Gate 1 revision 3 report and the PoC. Statuses were verified against code and tests, not taken
from documentation. **"Baseline"** is the state at the start of this campaign (commit `09b1b07`).
**"Now"** is the state at the end of the campaign; see §4 for what changed.

Status codes:
- **IV**: implemented and verified;
- **INV**: implemented but not fully verified;
- **PI**: partially implemented;
- **NI**: not implemented;
- **BX**: blocked by an external dependency;
- **BD**: blocked by a product decision;
- **HV**: requires human validation.

Priority: **P1** = closed beta needs it; **P2** = before public launch; **P3** = later.

Test files:
- `t:unit` = `test/unit/*`
- `t:db` = `test/integration/db.test.ts`
- `t:app` = `test/integration/app.test.ts`
- `t:media` = `test/integration/media.test.ts`
- `t:rl` = `test/integration/rate-limit.test.ts`
- `t:jobs` = `test/integration/jobs.test.ts` (jobs, OG retries and the email outbox)
- `t:acct` = `test/integration/account.test.ts`
- `t:pdf` = `test/render/pdf.test.ts`
- `t:smoke` = `test/e2e/smoke.test.ts`
- `t:browser` = `test/e2e/browser.test.ts`
- `t:fonts` = `test/unit/fonts.test.ts` and `test/e2e/fonts.test.ts`
- `t:life` = `test/integration/lifecycle.test.ts`
- `t:exports` = `test/integration/exports.test.ts`
- `t:replay` = `test/integration/replay.test.ts`
- `t:journey` = `test/e2e/journey.test.ts` (new invitation to takedown, in the browser)
- `t:a11y` = `test/e2e/a11y.test.ts` (axe-core, WCAG 2.0/2.1 A and AA rules, 16 pages)

## 1. Functional requirements (PRODUCT-REQUIREMENTS §5, UX §6–7)

| ID | Requirement (source) | Code | Data | Tests | Baseline | Now | Remaining work | Pri |
|---|---|---|---|---|---|---|---|---|
| ACC-1 | Invite-only beta via config allow-list (PRD §5 Access, D22) | `src/modules/auth/allowlist.ts`, `auth.ts` | `user` | t:smoke | IV | IV | — | P1 |
| ACC-2 | Email OTP sign-in | `auth.ts` (emailOTP), `app/sign-in/*` | `verification` | t:smoke, t:browser | IV | IV | Real delivery (Resend) BX | P1 |
| ACC-3 | Google sign-in once verified | — | — | — | BD | BD | PO #14 | P2 |
| ACC-4 | Terms, privacy notice, age attestation recorded | `app/welcome/*`, `auth/account.ts` | `ConsentRecord` | t:browser | INV | INV | Texts ⚖️ drafts; counsel HV | P1 |
| ACC-5 | Account deletion with 30-day grace and restore | `auth/account.ts`, `settings/*`, `maintenance/jobs.ts` (purge) | `user.deletionRequestedAt` | t:acct (request, restore, refusal after 30 days, purge) | INV | IV | — | P1 |
| ACC-6 | Admin TOTP 2FA and per-session step-up | `session.ts`, `admin/verify/*`, `_actions/admin.ts` | `twoFactor` | t:browser, t:journey | IV | IV (24 Dec: open 2FA endpoints closed) | — | P1 |
| ACC-7 | Onboarding question recording demand for other languages (PRD §3) | `welcome/WelcomeFlow.tsx`, `auth/account.ts` | `user.languageInterest` (database CHECK) | t:acct | NI | IV | — | P2 |
| BLD-1 | Names-first guided flow; checklist navigation; steps in any order | `app/c/[id]/edit/*`, `steps.ts` | `Celebration` | t:browser, t:journey | IV | IV | — (now in the UX §6 order) | P1 |
| BLD-2 | Section saves with revision check; conflict "reload latest" | `celebrations/service.ts` (`bumpRevision`), `_steps/useSave.ts` | `Celebration.revision` | t:app | IV | IV | — | P1 |
| BLD-3 | **Autosave**; unsaved edits kept locally (UX §6, D8) | `_steps/useSave.ts`; `ui.tsx` (`SaveBar` status, `RestoreNote`) | `localStorage` backup | t:browser, t:journey | **NI** (explicit Save only) | IV | — | P1 |
| BLD-4 | Switch design without losing data | `DesignStep.tsx`, `saveDesign` | `designKey`, `designOptions` | t:app | IV | IV | — | P1 |
| BLD-5 | Show/hide and reorder sections within the design's rules | `DesignStep.tsx` (`Sections`), `schemas.ts` (`DesignInput.order`), `idoc.ts` (`MOVABLE_SECTIONS`), `designs/common.ts` (`movable`) | `designOptions.sections`, `designOptions.order` | t:unit (designs), t:browser | **PI** (data and rendering only; no UI) | IV | — | P1 |
| BLD-6 | Bilingual fields per language; required fields in each language; no fallback mixing (D45) | `_steps/common.tsx`, `idoc.ts` (`completenessIssues`) | `LocalizedText` JSON | t:unit, t:app | IV | IV | — | P1 |
| BLD-7 | Local no-account draft; one-time idempotent import (D44) | `app/create/*`, `importLocalDraft` | `clientDraftId` | t:app | IV | IV | — | P1 |
| BLD-8 | Review step flags missing essentials, incomplete languages, text that doesn't fit | `share/page.tsx`, `idoc.ts`, `registry.ts` (`fit`) | — | t:unit, t:journey | PI (fit flags shown; no side-by-side bilingual view) | IV | — | P2 |
| CNT-1 | Types: wedding, engagement, custom | `schemas.ts`, `NewForm.tsx` | `CelebrationType` | t:app | IV | IV | — | P1 |
| CNT-2 | Principals with free roles, parent lines | `NamesStep.tsx`, `savePrincipals` | `Person` | t:app | IV | IV | — | P1 |
| CNT-3 | Family groups, kin labels, honorifics, memorial flag, "with family" | `FamilyStep.tsx`, `saveFamilies` | `FamilyGroup`, `Person` | t:app (partial) | INV | INV | — | P1 |
| CNT-4 | Multi-day events, date TBA, Indian time-of-day phrasing, traditional-date line | `EventsStep.tsx`, `format.ts` | `Event` | t:unit (format) | INV | INV | Native review HV | P1 |
| CNT-5 | Venues: address, Maps link allow-list, address precision | `schemas.ts` (`MAP_HOSTS`), `idoc.ts` | `Venue` | t:app, t:unit | IV | IV (24 Dec: hidden and city-only places leak nothing) | — | P1 |
| CNT-6 | Event times are Indian Standard Time | `ics.ts`, `common.ts` (`data-start`), `guest-assets.ts` | `Event.start` (wall clock) | t:unit (ist, format) | **PI** (calendar files IST; guest countdown/companion used the device zone) | IV | Venue time zones: product decision (§3) | P1 |
| MED-1 | Direct browser-to-Blob upload into a private store, server-authorised token (D4, D51) | `media/upload-flow.ts`, `app/api/media/*` | `MediaAsset` | t:media | **NI** (raw body to a function; local only) | INV (local adapter verified; Blob provider not exercised: BX) | Exercise against a real private store (S3 spike) | P1 |
| MED-2 | Magic-byte signature, size, ≤ 12,000 px, ≤ 40 MP, no animation | `media/service.ts` | — | t:app, t:media | PI (signature by decoder only) | IV | — | P1 |
| MED-3 | Metadata incl. GPS stripped; orientation; sRGB; WebP 480/960/1600; master ≤ 3600 | `processImage` | `variants` | t:app | IV | IV | — | P1 |
| MED-4 | Browser resize ≤ 3600 px and HEIC conversion (convenience only) | `PhotosStep.tsx` (`prepareImage`) | — | — (not automated) | **NI** | PI (canvas resize/re-encode built; HEIC needs the browser's own decoder; no library added) | HEIC decoding on Android/Chrome HV | P2 |
| MED-5 | Blurhash, SHA-256 dedupe within a celebration | `media/service.ts` | `blurhash`, `sha256` | t:media | **PI** (hash stored; no dedupe; no blurhash) | PI (dedupe done; blurhash not built: no consumer renders it yet) | Blurhash when a design uses placeholders | P3 |
| MED-6 | Cover, focal point, alt text, gallery order | `PhotosStep.tsx`, `media/service.ts` | `MediaAsset` | t:app (cover) | INV | INV | — | P1 |
| MED-7 | Public copies only on approval; withdrawn on takedown/unpublish/delete (D52) | `preparePublicPhotos`, `settlePublicState` (`publishing/lifecycle.ts`) | `publicVariants` | t:life | IV | IV | — | P1 |
| MED-8 | Sweeper: stale raw uploads; raw objects with no row; REJECTED/FAILED purge after 7 days; HELD never purged | `maintenance/jobs.ts` | — | t:jobs | **PI** (no orphan-object sweep) | IV | — | P1 |
| MED-9 | Photo uploads enabled for the beta | `PHOTO_UPLOADS_ENABLED` | — | t:app | BD | BD | PO #19 | P1 |
| DSG-1 | Two designs × six surfaces; curated palettes and voices | `rendering/designs/*`, `styles.ts` | — | t:pdf, t:unit | IV (Akshar, Utsav) | IV | — | P1 |
| DSG-2 | Prototype set A, C, D (Mudra) and G (control) for Gate 2 (UX §4–5) | `designs/registry.ts`, `designs/mudra.ts`, `designs/patrika.ts`, `rendering/seal.ts`; flag `DESIGN_STUDY_ENABLED` (off) | — | t:unit (designs), t:pdf (per-design A5, fonts, extraction) | **NI** (D and G never coded, in the app or the PoC) | INV (built as candidates; designer and cultural review HV) | Designer review; Gate 2 study | P1 |
| DSG-3 | Final two beta designs | `registry.ts` (`status`) | — | — | BD | BD | PO #20 | P1 |
| PRV-1 | Live web preview; print preview; image preview | `PreviewPane.tsx`, `c/[id]/preview`, draft downloads | — | t:browser | IV | IV | — | P1 |
| PUB-1 | Versioned publish; admin approval before public (D52) | `publishing/service.ts` | `InvitationVersion` | t:app, t:life, t:journey | IV | IV (decisions bound to the reviewed version) | — | P1 |
| PUB-2 | Slug with random suffix; unlisted + noindex; link change redirects | `createActiveSlug`, `changeSlug` | `Slug` | t:app, t:smoke | IV | IV | — | P1 |
| PUB-3 | Republish, unpublish, rollback to last 10 versions | `republish`, `unpublish`, `resubmitVersion`, `prune` | `InvitationVersion` | t:app, t:life, t:journey | INV (rollback not tested) | IV | — | P1 |
| PUB-4 | Family review link: signed, read-only, 30 days, renewable | `createReviewLink`, `resolveReviewToken` | `ReviewLink` | t:app | IV | IV | — | P1 |
| OUT-1 | PDF A5/A4 per language, embedded fonts, selectable text | `exports/service.ts`, `renderer.ts` | `ExportArtifact` | t:pdf | INV | INV | **P3 page size FAILS** | P1 |
| OUT-2 | PNG story/portrait; OG ≤ 250 KB | `renderer.ts` | — | t:pdf, t:exports, t:journey | INV | IV (automated part) | The preview as WhatsApp shows it HV | P1 |
| OUT-3 | QR PNG/SVG, ECC Q, ≥ 20 mm, quiet zone; only for approved versions | `rendering/qr.ts`, `qrDownload` | — | t:unit, t:pdf, t:smoke | IV | IV | Final URL needs PO #1 | P1 |
| OUT-4 | Draft exports without QR, streamed, audited, rate-limited (D39) | `draftExport` | `AuditLog` | t:smoke, t:pdf | IV | IV | Watermark PO #17 | P1 |
| OUT-5 | Published export cache, retries, OG retry by Cron on failure | `publishedExport`, `renderOg`, jobs | `ExportArtifact`, `ogStatus` | t:app, t:exports | **PI** (OG failure never retried) | IV | — | P1 |
| SHR-1 | WhatsApp per-language message, native share, copy link | `share/page.tsx`, `ShareControls.tsx` | — | t:browser | IV | IV | — | P1 |
| DSH-1 | Dashboard list, status, views and sessions, downloads | `dashboard/*` | `DailyInvitationStats` | t:smoke, t:browser | IV | IV | — | P1 |
| DAT-1 | Archive ZIP; delete celebration; delete account | `exports/archive.ts`, `lib/zip.ts`, `softDeleteCelebration`, `requestDeletion` | — | t:exports, t:journey, t:life | INV | IV (two-phase archive, D46) | 150 MB archive on the real host | P2 |
| ADM-1 | Approval queue, lookup, takedown, report queue, audited | `admin/*`, `admin/service.ts` | `AuditLog`, `Report` | t:app, t:browser, t:life, t:journey | IV | IV | Reviewer procedure ⚖️ HV | P1 |
| GST-1 | Guest page static, works without JS, language toggle, report link | `app/i/*`, `guest-page.ts` | — | t:smoke, t:browser | IV | IV | — | P1 |
| GST-2 | Guest states: not yet, removed (410), gone | `guest-page.ts` | — | t:app | IV | IV | — | P1 |
| GST-3 | Motion ≤ 1.5 s, skippable, reduced motion | `styles.ts` | — | — | INV (minimal motion) | INV | Designer review | P2 |
| BETA-1 | RSVP fake door (creator-facing) | `WordsStep.tsx` | `content.rsvpNote` | — | PI (note field, no demand capture) | PI | PO #10 | P2 |

## 2. Non-functional requirements

| ID | Requirement (source) | Code | Tests | Baseline | Now | Remaining | Pri |
|---|---|---|---|---|---|---|---|
| SEC-1 | Object-level authorisation, identical answers for not-yours and not-there | `auth/access.ts` | t:app, t:smoke | IV | IV | — | P1 |
| SEC-2 | Strict CSP (nonce app, `default-src 'none'` guest) | `proxy.ts`, `guest-page.ts`, `preview.ts` | t:smoke, t:browser | IV | IV | — | P1 |
| SEC-3 | CSP violation reporting (`/api/csp-report`, beta) | `app/api/csp-report/route.ts`, `security/csp-report.ts` | t:smoke, t:unit (csp-report) | **NI** | IV | — | P2 |
| SEC-4 | **Shared** rate limits: OTP per IP and per email, renders, uploads, reports, admin | `src/lib/rate-limit.ts`, policies | t:rl | **PI** (in-memory, per instance) | IV (PostgreSQL atomic; multi-instance tested) | Firewall rules at the edge: BX | P1 |
| SEC-5 | Escaping by construction; no `unsafe-inline` | `rendering/html.ts` | t:unit (html) | IV | IV | — | P1 |
| SEC-6 | Database privileges and immutability (D49) | `prisma/migrations`, `prisma/sql/grants.sql` | t:db | IV | IV | — | P1 |
| SEC-7 | Open-redirect safety (`next` parameters) | `src/lib/safe-next.ts` (sign-in, welcome) | t:unit (safe-next) | INV (a tab character bypassed `/welcome`: fixed) | IV | — | P1 |
| SEC-8 | Independent security review | — | — | HV | HV | External reviewer | P2 |
| SEC-9 | Bot protection on OTP | — | — | BX | BX | Turnstile/Vercel 🔍 before public launch | P2 |
| OPS-1 | Error tracking (Sentry) with scrubbing | `src/lib/observability.ts`, `instrumentation.ts` | t:unit (scrub) | **PI** (logs only) | INV (abstraction + Sentry-compatible envelope transport, disabled without DSN; provider not exercised: BX) | Connect a DSN | P1 |
| OPS-2 | Cron sweeper, purge, prune, OG retry; schedule; run logging; health | `maintenance/jobs.ts`, `vercel.json`, `JobRun` | t:jobs | **PI** (no schedule, no run records) | IV (schedule declared, not deployed: BX) | Deploy | P1 |
| OPS-3 | India-region log retention 180 days ⚖️ | — | — | BX | BX | Log drain + counsel | P1 |
| OPS-4 | Spend alerts | — | — | BX | BX | Hosting account | P1 |
| OPS-5 | Audit-log retention job | — | — | BD | BD | Period ⚖️ pending counsel | P2 |
| OPS-6 | Restore replay (D50) | `maintenance/replay.ts`, `scripts/db-replay.ts` | t:replay (9) | **NI** | IV (local copy of a real database; both sources) | Drill at the provider: BX | P1 |
| OPS-7 | Health, readiness, request IDs, metrics | `api/health`, `api/ready`, `lib/request-context.ts`, `lib/metrics.ts` | t:unit, t:journey | **NI** | IV | Connect a monitor: BX | P1 |
| OPS-8 | Only what is needed ships in each function | `lib/local-data.ts`, `scripts/check-bundle.ts` | `npm run check:bundle` | **NI** (local data included) | IV | First real build on the host: BX | P1 |
| EML-1 | Transactional emails: code, review needed, approved, rejected, taken down, deletion | `src/lib/email/*` | t:app, t:jobs | INV | IV | — | P1 |
| EML-2 | Idempotency, retries, failure visibility, outbox observability | `src/lib/email/send.ts`, `EmailMessage` | t:jobs | **NI** | IV | — | P1 |
| EML-3 | Real delivery through Resend | `send.ts` | — | BX | BX | Account, domain, authorisation | P1 |
| PERF-1 | Fonts ≤ 200 KB per page (UX §9; D29 trigger) | `rendering/fonts.ts`, `public/fonts` | t:fonts | **NI** (TTF, all faces declared; > 2.9 MB on some pages) | PI: WOFF2 subsets. Guest en 72.5 KB, sign-in 63.8 KB (within 200 KB); guest mr 336 KB, landing 390 KB (over 200 KB, within the revised budgets in FONT-BUDGET.md) | **PO: accept the revised Marathi budget, or choose an option in FONT-BUDGET.md**; native review of subset output HV | P1 |
| PERF-2 | Guest LCP p75 ≤ 2.0 s on entry-level Android | — | — | HV | HV | Device testing (S6) | P1 |
| A11Y-1 | WCAG AA contrast, 200 % text, keyboard, screen readers (Devanagari) | app components; `--color-ink-3` raised to AA contrast | t:a11y (axe on 16 pages, keyboard walk, reflow at 320 px) | **INV** (not audited) | PI (automated only; not a WCAG conformance claim) | TalkBack/VoiceOver with Devanagari, largest text size HV | P1 |
| L10N-1 | UI strings externalised; locales from config | `src/ui/text.ts`, `src/ui/en/*`, `env.ts` | t:unit (ui-text) | PI (UI strings inline in components) | IV (English only, as approved) | A second interface language needs its own decision and review | P3 |
| L10N-2 | Marathi/English content; Hindi/Gujarati engine-level only | `content/*`, `fonts.ts` | t:pdf | INV | INV | Native review HV | P1 |
| PRT-1 | A4/A5 within ±0.1 pt (P3) | `renderer.ts` | t:pdf | **FAIL** | **FAIL** | See TEST-REPORT §P3 | P1 |
| PRT-2 | Physical print validation, viewer compatibility | — | — | HV | HV | Gate 1 | P1 |

## 3. Policy notes found during the audit

- **PO #19 is recorded as decided (13 Dec 2026)** in PRODUCT-REQUIREMENTS §9, but this campaign's brief lists it as open; confirmation is requested in PRODUCT-DECISION-BRIEF.md: without a
  counsel-approved reviewer procedure the beta runs without photo uploads. The default
  `PHOTO_UPLOADS_ENABLED=false` matches. The upload pipeline is still built and tested, so that
  turning it on is a configuration change once the procedure exists.
- **Event time zone:** all event times are wall-clock Indian Standard Time.
  - Calendar files already declare `Asia/Kolkata`; the guest page's countdown and day-of companion
    now use IST as well (fixed in this campaign).
  - Tying times to the venue's location would need a time-zone field per venue, the UI to set it,
    and per-zone calendar and countdown logic. That is a product decision (relevant only for
    celebrations outside India).
  - Consequence of keeping IST: correct for venues in India, wherever the guest is. An event abroad
    would show IST-labelled times.
- **Builder step order** now follows PRODUCT-REQUIREMENTS §4 and UX §6: design comes straight after the
  names. Every step can be visited in any order.
- **Mudra and the control** were never coded before this campaign, in the PoC or in the app. The
  previous report's "not carried over" meant "not built".

## 4. What changed in this campaign (baseline `09b1b07` → now)

| Area | Change | Evidence |
|---|---|---|
| Media | Direct-to-store upload flow behind a provider interface (local adapter verified; Vercel Blob adapter written, not exercised); signature checks on bytes; dedupe; orphan sweep; public-copy prune | t:media (13 tests), `docs/MEDIA-STORAGE-LIFECYCLE.md` |
| Fonts | Per-script WOFF2 subsets with `unicode-range`; one copy shared by UI and guest pages | t:fonts, `docs/FONT-BUDGET.md` |
| Rate limits | PostgreSQL-backed shared limiter (atomic, multi-process tested); per-IP OTP limits sized for carrier-grade NAT | t:rl (10 tests), t:smoke |
| Jobs and observability | Leased job runner with run records and health; OG retry; scrubbed error capture with a Sentry-compatible transport (off without a DSN) | t:jobs, t:unit (observability) |
| Email | Outbox with idempotency keys, retries with backoff, failure visibility; sign-in codes never stored; synthetic recipients only | t:jobs (6 email tests) |
| Designs | Mudra (seal) and Patrika (control) built as Gate 2 **candidates**, behind `DESIGN_STUDY_ENABLED` (off) | t:unit (designs), t:pdf, `docs/DESIGN-COMPARISON.md` |
| Builder UX | Autosave and local backup; section show/hide and order; language-demand question; IST countdown | t:browser, t:acct, t:unit (ist) |
| Security | CSP violation reporting; open-redirect fix; sandbox CSP on media responses | `docs/SECURITY-AUDIT.md` |
| Accessibility | Automated axe-core run over 16 pages; muted-ink contrast raised to AA | t:a11y |
| Tests added this round | PUB-3 rollback, OUT-5 OG retry, ACC-5 deletion and purge, OUT-2 OG size | t:app, t:acct, t:pdf |
| PDF | P3 re-measured on Chromium 160 and the headless shell: still FAIL | `docs/P3-INVESTIGATION.md` |

## 5. The 19-step workflow (brief §10)

**24 Dec 2026:** `t:journey` now clicks through steps 3, 4, 10, 11, 12, 15, 16 and 17 in a real browser, and
taking offline and back online in step 19, so these are **IV**. The table below records the state on 19 Dec.
Step 18 (edit and republish) and deletion in step 19 are still tested through the services only.

Status:
- **IV**: a test drives the step end to end.
- **INV**: the service is tested but no test clicks through the UI.
- **BD / HV**: as in §1.

| # | Step | Evidence | Status | Negative cases covered | Gaps |
|---|---|---|---|---|---|
| 1 | Register or sign in | t:browser (UI sign-in with emailed code), t:smoke | IV | Outside the allow-list: no code sent; cross-site POST refused; 429 with Retry-After; `next` open redirect refused | Real email delivery BX |
| 2 | Dashboard | t:smoke (sees only own celebrations), t:a11y | IV | Signed-out users redirected; another user's celebration answers like a missing one | — |
| 3 | Create an invitation | t:app (`createCelebration`), t:browser (try-the-builder page loads) | INV | Unsupported language refused (Hindi not offered) | No test clicks through the "new celebration" form |
| 4 | Every builder step | t:browser (all seven steps load, hydrate, preview), save and autosave tests | IV | Stale revision gives CONFLICT; invalid map host refused | Local-backup restore offer not exercised |
| 5 | Upload permitted media | t:media, t:app | **BD** (#19; off by default) | Wrong signatures, polyglots, animation, duplicates, cap under concurrency | Real Blob store BX; HEIC on devices HV |
| 6 | Select a template | t:app (switch keeps data), t:browser (design step, sections) | IV | — | Final two designs: #20 |
| 7 | Preview | t:browser (preview frame on every step, preview page) | IV | — | — |
| 8 | Save a draft | t:browser (save, autosave) | IV | Conflict path in t:app | — |
| 9 | Resume editing | t:browser (survives reload) | IV | — | — |
| 10 | Submit for approval | t:app | INV | Incomplete draft refused (PRECONDITION); terms not accepted refused; taken-down invitation cannot resubmit | No test clicks the submit button |
| 11 | Admin reviews and approves | t:app (approve, reject with reason), t:browser (TOTP, step-up, console) | INV | Non-admin refused; TOTP required; wrong code refused | No test clicks Approve in the console |
| 12 | Public invitation available | t:app (`resolveGuest`), t:smoke (guest HTML, CSP, noindex) | IV | Not yet, unpublished, removed (410), gone, redirect after a link change | — |
| 13 | QR points to the public URL | t:pdf (decodes to the share URL, ECC Q, ≥ 20 mm), t:app (no URL embedded outside development until `SHARE_BASE_URL` is set) | IV (synthetic URL) | Draft exports carry no QR | **Final domain: #1** |
| 14 | Guest on mobile | t:browser (phone viewport), t:a11y | IV (emulated) | — | Real devices and LCP HV |
| 15 | Download PDF | t:smoke (draft A5 PDF), t:pdf | IV | Signed-out and other users refused | **P3 page box FAIL** |
| 16 | Download PNG | t:pdf (story PNG, deterministic) | INV | — | No e2e download of a PNG |
| 17 | Share | t:browser (share page loads with the link) | INV | — | WhatsApp and native share on devices HV |
| 18 | Edit and republish | t:app (draft edits hidden until re-approved; republish; rollback) | INV | Guests never see unapproved edits | No UI click-through |
| 19 | Unpublish or delete | t:app (unpublish, soft delete, restore, purge), t:acct | INV | Purged links answer "gone" and block reuse | No UI click-through |

**Review items from the brief:**
- **Mobile and desktop layouts:** screenshots of every builder step, the share page, the preview and the guest page are produced by t:browser in `.data/screens/`. People have not reviewed them.
- **Empty states:** the dashboard and admin queue ("Nothing waiting") are seen in screenshots.
- **Errors and validation:** field-level errors from Zod are shown by the steps; the conflict state offers "reload latest".
- **Loading states:** the save bar shows saving, saved and failed.
- **Keyboard and focus:** visible focus rings; section moves have labelled buttons. No full keyboard-only walk-through was done (HV).
- **Screen readers:** labels and `role=status` are present. They were not tried with TalkBack or VoiceOver (HV).
- **Contrast:** axe finds no AA contrast failures after the ink change.
- **Responsive type:** not measured at 200 % zoom (HV).
- **No dead buttons:** the brief forbids them. None was found in the screens tested, but this is not a full inventory.
- **Accessibility:** this is **not** a WCAG conformance claim.
