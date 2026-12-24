# Final independent acceptance audit: 24 Dec 2026

Sections A to L are the main acceptance audit. Section M, the reconciliation of the two engineering reports,
was written by a separate review session.

**How to read this.** Code audited: `e1af0e0` (the later commit `f3ea988` only added section M). Everything
marked "live" was run by this audit on 24 Dec 2026, on one Windows computer with synthetic data. No
application or test file was changed by the main audit. Section M's bundle experiment changed two files for
about two minutes and restored them. This audit was done by the same AI system that wrote the code and the
report, so it is **not** an independent third-party review.

Classes: **VERIFIED**, **PARTIALLY VERIFIED**, **NOT VERIFIED**, **FALSE**, **EXTERNAL BLOCKER**.

## A. Executive verdict

**Has Aamantra achieved engineering completion for its documented closed-beta scope?**

### CONDITIONALLY ACCEPTED

**No, not completely.** What was built works, and every reported test result was reproduced. But the
report's sentence "Missing implementation: nothing the beta needs" is an **overstatement**.

**Why not "accepted":**

1. **Two accepted engineering decisions are not built, and the report did not say so.** D34 requires
   typography goldens and one snapshot per design surface. D54 requires automatic checks on every commit to
   `main`. The repository has no goldens and no CI configuration.
2. **P3 fails.** No PDF has the required page size (section D).
3. **The audit found defects the report did not list:** a deployment that forgets one setting runs in local
   mode and shows sign-in codes publicly (F-1), and downloads ignore missing consent although the report
   says consent is checked everywhere (F-2).
4. **"Interface strings externalised from day one"** (PRD §3) is not met. The report called it a small item.

**Why not "not accepted":** the main journey (sign in, create, review, publish, share, export, take down,
delete) works end to end in a real browser against a real database. All 16 security fixes exist in the
code; 14 hold as described, #13 is incomplete and #14 has gaps. No failure was found in access control between
accounts, publishing or data isolation.

**Conditions for full engineering acceptance:**

| # | Condition | Who |
|---|---|---|
| 1 | Fix F-1 and F-2, and add the missing second-factor regression test (F-3) | Engineering |
| 2 | Build CI and the goldens, **or** formally defer D34 and D54 | You decide |
| 3 | Externalise the interface strings, **or** formally defer that requirement | You decide |
| 4 | Fix or accept the restore gaps (F-4) | Engineering, or you accept |
| 5 | Resolve P3 through its approved route (print evidence, then your decision) | You, print shops |

This verdict is about engineering only. **Gate 1 stays OPEN. Production is not approved and not ready.**

## B. Claim-by-claim verification

### B1. Headline claims

| Report claim | Class | Evidence | Findings | Remaining gap |
|---|---|---|---|---|
| "Complete for the closed-beta scope" | **PARTIALLY VERIFIED** | Code read; suites rerun | Journeys work. D34, D54 and the strings requirement are not met | Conditions 1 to 4 |
| "Missing implementation: nothing the beta needs" | **FALSE** as worded | No `.github` or other CI file; no golden or snapshot test in `test/`; about 200 fixed English texts in `app/` | Overstated | Build or defer |
| "Four small P3-priority items (A6 to A9)" | **PARTIALLY VERIFIED** | Section C | The items are real, but A6 is a large task (the 19 Dec roadmap sized it "L") and a documented requirement | Your decision on A6 |
| "Known code defects: P3 only" | **FALSE** | F-1 to F-4; A9 | More defects exist | Section J |
| Test counts 75 / 94 / 17 + 2 / 41 | **VERIFIED** | Section E, run twice by two sessions (E2E once) | Exact match | One computer, one browser engine |
| "Local verification complete" | **PARTIALLY VERIFIED** | As above | The suites pass. Not covered: goldens, photo upload in a browser, a 150 MB archive, consent on downloads | Section J |
| "16 findings fixed" | **PARTIALLY VERIFIED** | Section F | 14 hold; #13 is incomplete; #14 has gaps | F-2, F-4 |
| "No independent test" | **VERIFIED** | None recorded | Still true | Tester needed |
| Fonts 72.5 KB / 336 KB | **VERIFIED** | Live: 72,520 and 336,036 bytes | Exact. The 340 KB test limit was chosen by engineering, not approved | Decision I-7 |
| Accessibility checks pass | **VERIFIED** for what they test | Live: 16 pages, 0 axe violations; keyboard and 320 px tests pass | Not a conformance claim | Assistive technology |
| "External integrations: none verified" | **VERIFIED** | Section G | Accurate | All of them |
| 292 MB to 95 MB | **PARTIALLY VERIFIED** | Section M4 | 95 MB exact; the "before" figure depends on the computer | Wording |
| "`origin/main` still at `09b1b07`, nothing pushed" | **FALSE** now | Section K | True when written (09:56), false since 10:39:45 | Correct the documents |
| "The push safeguard is in place" | **FALSE** now | Section K | Removed at your request on 24 Dec, 11:03 | Update `GIT-PUSH-SAFEGUARD.md` |
| Gate 1 open, P failing | **VERIFIED** | Section H; counts redone from the raw PoC data | Accurate | See H |

### B2. Product

| Area | Class | Entry points | Main tests | Not covered |
|---|---|---|---|---|
| Authentication, sessions | VERIFIED locally | `app/api/auth/[...all]`, `auth/session.ts` | smoke, journey; live sign-in: HttpOnly, SameSite=Lax cookie | Real email; `Secure` cookies over https |
| Authorization | VERIFIED locally | `auth/access.ts` `requireRole` | app, smoke; live: another account gets 404 on preview, draft, QR and archive | Independent test |
| Admin security | PARTIALLY VERIFIED | `app/admin`, `_actions/admin.ts` | journey, browser | F-3; first enrolment depends on the admin's email |
| Builder | VERIFIED locally | `app/c/[id]/edit` | browser, journey, a11y | Editing and republishing by clicking (services only) |
| Dashboard | PARTIALLY VERIFIED | `app/dashboard` | app, a11y | Duplicate, delete and restore by clicking |
| Guest pages | VERIFIED locally | `app/i/[slug]` | smoke, browser, a11y; live headers | Several server instances sharing a cache |
| Publishing lifecycle | VERIFIED locally | `publishing/service.ts`, `lifecycle.ts` | lifecycle (races), journey | Load |
| Immutable snapshots | VERIFIED | `InvitationVersion` | db; live: the app role has no UPDATE right on it | None |
| Templates | PARTIALLY VERIFIED | `rendering/designs` | designs, pdf | Goldens; none approved (#20) |
| Exports | VERIFIED locally, except P3 | `exports/service.ts`, `/c/[id]/download` | exports, pdf, journey | Serverless engine; 150 MB archive (roadmap A4 asked for it) |
| QR | VERIFIED locally | `rendering/qr.ts` | decoded from a print-size render | Phones and paper |
| Sharing restrictions | VERIFIED | `shareUrlFor` | app: no link or QR outside local use until #1 is set | Real domain; no share-domain host handling exists yet |
| Media | PARTIALLY VERIFIED | `media/service.ts`, upload routes | media, app | Real store; upload in a browser; HEIC works only if the browser can decode it |
| Privacy | VERIFIED locally | `rendering/idoc.ts` | idoc: city-only and hidden places | Counsel |
| Consent | **PARTIALLY VERIFIED** | `auth/session.ts` | journey (pages) | F-2 |
| Account deletion | VERIFIED locally | `auth/account.ts` | account, lifecycle | None locally |
| Restore and replay | PARTIALLY VERIFIED | `maintenance/replay.ts` | replay | F-4; a provider restore |
| Maintenance jobs | VERIFIED locally | `maintenance/jobs.ts`, `api/cron` | jobs, lifecycle, media | A real scheduler |

### B3. Database

| Area | Class | Evidence |
|---|---|---|
| Schema and migrations | VERIFIED | Both migrations applied to an empty database, then seeded, then 41 of 41 browser tests passed on it (live) |
| Constraints and triggers | VERIFIED | Live count: 20 checks, 9 triggers; behaviour in `db.test.ts` |
| Role privileges | VERIFIED | Live: AuditLog insert and read only; versions no update; slugs no delete; the app role is not a superuser |
| Locks, concurrent publishing, version conflicts | VERIFIED | Section M8; `lifecycle.test.ts` |
| Ownership | VERIFIED | `requireRole` in the services, plus same-celebration triggers |
| Retention | VERIFIED locally | Purge and prune tests |
| Backup restore | PARTIALLY VERIFIED | Local copy and replay only; F-4 |

### B4. Documentation inventory

- **Read:** the four reports in `docs/`, `SECURITY-AUDIT`, `PRODUCT-TRACEABILITY`, `COMPLETION-ROADMAP`,
  `P3-INVESTIGATION`, `FONT-BUDGET`, `PRODUCT-DECISION-BRIEF`, the three runbooks, the review pack, and in
  `poc/rendering/report/` the revision 3 report, the push incident, the print log and the raw data.
  In `docs/planning/`: requirements, scope, architecture, media, rendering, security, decisions and open
  questions, read for the points audited here, not line by line.
- **Stale:** the push statements in `FINAL-ENGINEERING-REPORT` §F, `COMPLETION-ROADMAP` and
  `IMPLEMENTATION`; `GIT-PUSH-SAFEGUARD` (the hook); planning headers still say "Implementation not started".
- **Contradictory:**
  - `P3-INVESTIGATION` says Gate 1 measured Chromium **158**. The PoC environment record and the frozen
    PDFs themselves say **160**. Version 158 has never been measured.
  - `PRODUCT-DECISION-BRIEF` calls #19 open; the decision log records it as decided on 13 Dec.
  - The roadmap marks A1 and A4 done, but part of each (editing and republishing by clicking; the 150 MB
    archive) was not done.
  - `PRODUCT-TRACEABILITY` MED-1 cites `media/upload-flow.ts`, which does not exist.
- **Missing:** no document in the repository records your permission to build the application before
  Gate 1. The decision log still says "no application implementation".

## C. A6 to A9

| | A6 interface strings | A7 photo placeholders | A8 font preload | A9 Patrika corner marks |
|---|---|---|---|---|
| Exact requirement | "UI strings are externalised from day one" (PRD §3) | Compute a blurhash per photo (SYSTEM-ARCHITECTURE, MEDIA-AND-EXPORT §§ upload) | None. An optimisation idea for the landing page | None. A visual flaw in one design |
| Why it exists | Cheap translation later | Softer photo loading | Chrome sometimes fetches one 106 KB font twice | The frame spans pages, so its corners print only at the start and end |
| Required for the closed beta? | **Yes, by the documents.** Not for function: the interface is English only | By the documents, yes. In practice no: uploads are off | No | Only if Patrika is chosen at Gate 2 |
| Status | Partly built: some labels in one file | Column exists, never filled | Not built | Not fixed |
| Source | `app/**`, `app/_components/labels.ts` | `prisma/schema.prisma:255`, `media/service.ts` | `app/layout.tsx:23` | `rendering/styles.ts:105` |
| Tests | None | None | `fonts.test.ts` measures the total | None |
| Missing evidence | No check for fixed strings | No test | Real-device timing | Print sample |
| Risk | Medium: cost grows with every screen | Low | Low | Low, cosmetic |
| Blocks Gate 1? | No | No | No | No |
| Needs your decision? | **Yes:** build or defer | Only when uploads open | No | No, part of #20 |

The report was right that none blocks Gate 1. It was wrong to present A6 as small and optional.

## D. P3 investigation

**Result: P3 remains FAIL.** Nothing was relaxed, changed or post-processed.

| | Required (from ISO 216 millimetres × 72 / 25.4) | Measured | Error | Within ±0.1 pt |
|---|---|---|---|---|
| A5 width | 419.528 pt (148 mm) | 420.00 | **+0.472** | No |
| A5 height | 595.276 pt (210 mm) | 594.96 | **−0.316** | No |
| A4 width | 595.276 pt (210 mm) | 594.96 | **−0.316** | No |
| A4 height | 841.890 pt (297 mm) | 841.92 | +0.030 | Yes |

In millimetres the largest error is 0.17 mm.

- **Measurement method:** this audit wrote its own reader. It takes `MediaBox` from the raw PDF bytes, using
  no project code and no PDF library. No file has a `CropBox`, `TrimBox` or `UserUnit`, so the MediaBox is
  the page size.
- **Every output is affected:** 0 of 32 product PDFs pass (4 designs × A5/A4 × Marathi/English × draft and
  published). The 12 frozen print-shop PDFs have the same two sizes, and their checksums still match.
- **The cause is Chromium.** This audit asked four browsers for sizes from −1.2 to +1.2 pt around the
  target in 0.1 pt steps, both as CSS and as a raw paper size. The smallest reachable error was the same in
  all four: 0.472, 0.316, 0.316 and 0.030 pt.
  - Chrome for Testing 160 and headless shell 160.
  - Installed Chrome 159 and Edge 159.
- **What the PoC supports:** the same sizes in 24 of 24 files. Its rounding model explains the values.
- **Alternatives really tested:** only react-pdf and Satori, rejected because they shape Marathi wrongly.
  No other PDF engine was tried. Chromium 158 and Cloudflare Browser Run were not measured.
- **Technically sound routes, all yours to decide:** another PDF engine (reopens D2 and needs new shaping
  proof), or rewriting the page box afterwards (you have ruled this out). No requested size can fix it.
- **Next valid experiment:** the approved physical print test with the 12 frozen files. It answers the
  question that matters: does a 0.17 mm difference cause scaling, a wrong paper match or a trim problem?
  Measuring Chromium 158 on the host is worth doing with the first hosting test, but on this evidence it is
  unlikely to change the result.

## E. Test verification

All runs at `e1af0e0` with a clean tree, 24 Dec 2026. No test was skipped or edited, and none failed on one
run and passed on another.

| Command | Exit | Tests | Pass | Fail | Skipped | Time |
|---|---|---|---|---|---|---|
| `npm run typecheck` | 0 | | | | | 6 s |
| `npm run lint` | 0 | | | | | 17 s |
| `npm run test:unit` | 0 | 75 | 75 | 0 | 0 | 3 s |
| `npm run test:integration` | 0 | 94 | 94 | 0 | 0 | 105 s |
| `npm run test:pdf` | **1** | 19 | 17 | **2 (P3)** | 0 | 35 s |
| `npm run test:e2e` (server on port 3100) | 0 | 41 | 41 | 0 | 0 | 222 s |
| `npm run build` | 0 | | | | | 40 s |
| `npm run check:bundle` | 0 | 44 functions | 44 | 0 | | 3 s |
| `npm audit` | 0 | 0 vulnerabilities | | | | 3 s |
| Canary: one deliberately failing test | **1** | | | 1, as intended | | |

- **Browser tests** ran on a new, separate database built from the migrations and seed, so they also prove a
  clean installation. That database has been deleted.
- **Not run, and why:** the PoC suites. Their code has not changed since 15 Dec, so the evidence is still
  valid, and memory was short (0.7 to 1 GB free). `next dev`, load tests, real devices and cloud services
  were outside what this computer or your rules allow.
- **Limits:** one Windows computer, one browser family, synthetic data, no outside services.

### Fonts and accessibility

- **What the size means:** compressed WOFF2 bytes received on a first visit, over the network, for one page.
  The files are already compressed; the server adds nothing.
- **Marathi page, 336,036 bytes:** three Devanagari files (Tiro 107,508; Mukta Bold 112,368; Mukta Regular
  106,304) and two small language-label files. Each is about 106 to 112 KB because a Devanagari font needs
  its many joined letter forms.
- **Language-specific:** yes. An English page loads no full Devanagari file (72,520 bytes).
- **Shaping:** `fonts.test.ts` compares the web files with the originals on 216 strings; all match.
- **Blocking:** text appears at once in a fallback font and then changes (`font-display: swap`).
- **Is 200 KB approved?** It is the target in the approved plan (UX §9). Exceeding it triggers font
  subsetting (D29), which is done, and it is to be reviewed at the Launch review. What happens when
  subsetting is not enough is undecided. It does not block Gate 1 or the beta by the documents. The page
  speed target behind it (2.0 s) has never been measured on a phone.
- **Accessibility:** 16 pages, 0 axe violations (WCAG 2.0 and 2.1, A and AA rules); keyboard and 320 px tests pass.
  Screen readers, large system text and real phones are untested. This is not a certification.

## F. Security findings

**This is an internal review. No independent penetration test has taken place.**

### F1. New findings from this audit

| # | Finding | Severity | Evidence | Status |
|---|---|---|---|---|
| **F-1** | **A deployment without `APP_ENV` runs in local mode.** The setting defaults to `local`, which skips every deployment check. `/api/ready` would report healthy. The page `/dev/outbox` then shows sent emails, **including sign-in codes, to anyone** | **High if deployed that way** (nothing is) | Live: a production-style configuration was accepted as `local`, and an anonymous request to a production build showed the admin's current code. `src/lib/env.ts:12`, `app/dev/outbox/page.tsx:10`. On a host with a read-only disk, sign-in would fail instead | Open |
| **F-2** | **Previews and downloads ignore missing consent**, although SECURITY-AUDIT #13 says "checked on every page and action" | Low to medium ⚖️ (only the person's own content) | Live, with consents removed: preview, draft PDF, published PNG and QR all answered 200; pages redirected correctly. `/c/[id]/download`, `/c/[id]/frame`. From the code, the photo and upload routes have the same gap | Open |
| **F-3** | **The remaining second-factor endpoint has no regression test.** `two-factor/enable` must stay open for enrolment | Low today | Live: refused 5 of 5 variants for an enrolled admin, no secret returned, record unchanged. The protection comes from the library, so an upgrade could remove it unnoticed | Test missing |
| **F-4** | **The restore replay skips three events** (`slug.change`, `publish.withdraw`, `publish.reject`) and, from the log source, could apply a restore or lift that was rolled back | Low to medium | Section M7, confirmed in `replay.ts` | Open |
| **F-5** | Before an admin enrols, whoever reads that admin's email can enrol their own device | Medium until enrolled | `auth.ts` | Procedure needed: enrol admins first |

### F2. The 16 earlier findings

| # | Original issue | Fix checked in | Regression test | Complete? | Residual risk |
|---|---|---|---|---|---|
| 1 | Redirect to another site after sign-in | `lib/safe-next.ts` | safe-next; 4 live attempts stayed on site | Yes | None seen |
| 2 | Policy violations not collected | `api/csp-report` | csp-report, smoke | Yes | Needs a log service |
| 3 | Media responses had no policy | `/m`, `/media` routes | None specific | Yes | Low |
| 4 | Shared mobile addresses locked out | `rate-limit.ts` | rate-limit | Yes | Address headers can be forged unless the host overwrites them; per-email limits still hold |
| 5 | Vulnerable dependency | `package.json` overrides | `npm audit`: 0 | Yes | No CI to repeat it |
| 6 | Admin takeover by email code | auth route allow-list, `disabledPaths` | journey (13 endpoints) | Yes | F-3, F-5 |
| 7 | Approval of swapped content | `versionId` compared under a lock | lifecycle | Yes | None seen |
| 8 | Public files left behind | `settlePublicState`, sweeper | lifecycle | Yes | Copies may stay cached for up to 1 hour |
| 9 | Races between state changes | `withCelebrationLock` | lifecycle | Yes | None seen |
| 10 | Local data packed into functions | `local-data.ts`, `next.config.ts` | `check:bundle` (manual) | Yes | Not enforced (M5) |
| 11 | Hidden places revealed | `idoc.ts` | idoc | Yes | None seen |
| 12 | Takedown without a fresh code | `_actions/admin.ts` | journey | Yes | None seen |
| 13 | Consent not enforced | `auth/session.ts` | journey (pages only) | **No** | **F-2** |
| 14 | Restore brought content back | `replay.ts` | replay | Mostly | F-4 |
| 15 | No HSTS | `next.config.ts` | Header seen live | Yes | Real domain |
| 16 | No render limit per celebration | `rate-limit.ts`, exports | exports | Yes | None seen |

### F3. Searched for, not found

- **Access to another account's data:** 404 in every live attempt.
- **Admin access without the second step:** redirected.
- **Cross-site requests:** auth refused with 403.
- **Path traversal:** refused.
- **Script injection:** one escaping builder; no inline code on guest pages.
- **Server-side requests to outside addresses:** the renderer blocks them all.
- **Cookies on guest pages:** none.
- **Secrets:** none of the 13 local secret values appears anywhere in Git history, which matters because the
  history was pushed.
- **Server log of the full browser run:** no error lines and no email addresses.

## G. Integration verification

Classes: 1 implemented and verified locally; 2 implemented, integration not tested; 3 partial; 4 scaffold;
5 not implemented; 6 needs outside credentials.

| Integration | Class | What exists | Really verified | Without credentials (`APP_ENV` set correctly) |
|---|---|---|---|---|
| Vercel Blob | 2, 6 | `media/storage.ts` adapter | Only the local adapter and the token rules | Refuses the configuration |
| Resend | 2, 6 | `lib/email/send.ts` | Only the local outbox, retries, idempotency | Refuses the configuration |
| Error tracking | 2, 6 | Sentry-style sender, no SDK | Only against a local stub | Logs only |
| Cron | 2, 6 | Routes, leases, `vercel.json` | Routes and jobs locally; never triggered by a scheduler | Answers 401 without the secret |
| Serverless Chromium 158 | 2, 6 | `renderer.ts` branch | **Never run.** The package is only shipped | Not tested; an unavailable browser gives a render error |
| Production database | 2, 6 | Roles, migrations, grants | On local PostgreSQL 17 | `/api/ready` is built to answer 503; that failure was not triggered here |
| Logging | 1 locally; 6 for the drain | Structured, scrubbed logs | Locally | Writes to standard output |
| Shared rate limiting | 1 | PostgreSQL counters | Four processes sharing one limit | Sensitive limits refuse requests |

If `APP_ENV` is **not** set, none of these refusals applies (F-1).

## H. Gate 1 acceptance matrix

**Gate 1 is OPEN.** Evidence is in `poc/rendering/report/GATE-1-REVISION-3-REPORT.md` and `report/data/`.
The counts below were redone from the raw data. They measure the PoC, not the application, which has its own
version of the layout code. The rule is that nothing may be waived.

| | Condition | Local result | Still needed outside | Status | Blocks? |
|---|---|---|---|---|---|
| **V** | Letters shaped correctly | 1,400 of 1,400 match; broken-text control detected | Named phones; host | Pending | **Yes** |
| **P** | PDFs: fonts, viewers, size, stability | P1 24/24; P4 6/6; safe zone 24/24; **P3 0/24** | Viewers, host | **FAIL** | **Yes** |
| **X** | Text can be extracted | X1 24/24 with the primary tool (0/24 with pdf.js, accepted as viewer compatibility in #15) | Four viewers (X2) | Pending | **Yes** |
| **N** | Native readers approve | None | 2 Marathi reviewers, plus Hindi and Gujarati | Not started | **Yes** |
| **R** | Paper prints approved | 12 files frozen, checksums match | 2 shops, 1 home printer | Not started | **Yes** |
| **I** | Images and link previews | I1 24/24; I2 files 4/4 | Real apps, which need a public address | Pending | **Yes** |
| **O** | Runs on the host | None | Cloud test | Blocked | **Yes** |
| **D** | Deterministic, isolated | D1 12/12, D2 1/1, D3 3/3, D4 1/1 | Host | Passes locally | **Yes, on host** |
| **M1** | Static pages, no React | Pass | Host | Passes locally | **Yes, on host** |
| **M2** | Strict security policy | 12/12, and 12/12 in a browser | Host | Passes locally | **Yes, on host** |
| **M3** | No database or render work per view | 12/12 | Host; Mumbai latency is only recorded | Passes locally | **Yes, on host** |
| **M4** | Web and print match | 12/12 and 12/12 | Signed designer and Marathi review | Pending | **Yes** |

**Does not rerunning the PoC suites matter?** Not for the PoC results: the code is unchanged. One earlier gap
remains: the last PoC `test:pdf` run (15 Dec) was stopped for lack of memory, so its latest full result is
from 14 Dec.

## I. Product-owner decisions

| # | Decision | Needed for |
|---|---|---|
| I-1 | **D34 and D54:** build CI and goldens before the beta, or formally defer them | Engineering acceptance |
| I-2 | **Interface strings (A6):** build now or formally defer | Engineering acceptance |
| I-3 | **Print test:** city and way to contact shops (spending already approved up to ₹60,000) | Gate 1 (R), then P3 |
| I-4 | **P3:** the outcome, after the print evidence | Gate 1 |
| I-5 | **#1 share domain** | Link previews, QR on phones, beta |
| I-6 | **D39 to D52** (except D42) are built but still only "recommended". D39 and D47 are due at the Gate 1 review | Gate 1 review |
| I-7 | **Font weight on Marathi pages:** accept about 336 KB or choose an option in `FONT-BUDGET.md` | Launch review |
| I-8 | **#20 designs** | Gate 2 |
| I-9 | **#11 counsel** ⚖️, and **#2 data location** with the hosting region (`vercel.json` proposes Mumbai; the plan assumed Singapore beside the database) | Hosting, beta |
| I-10 | **A hosting test with a budget** | Gate 1 (O, I and host reruns) |
| I-11 | **Safeguard document:** you removed the push safeguard, but `GIT-PUSH-SAFEGUARD.md` still says it is active. Correct it or retire it | Any time |
| I-12 | **Smaller:** #10 RSVP interest, #14 Google sign-in, #17 watermark, #18 approval checklist, event time zone, the reply address for takedown appeals | Beta |

**#19 (photo uploads) does not need a new decision.** The decision log is authoritative: you decided on
13 Dec that the beta opens without uploads unless counsel's procedure is ready. The later brief is wrong.
Uploads are off by default.

## J. Final outstanding blockers

| Kind | Items |
|---|---|
| **Code defects** | P3; F-1 `APP_ENV`; F-2 consent on downloads and previews; F-4 replay gaps; A9 (candidate design only) |
| **Not built** | CI (D54); goldens (D34); externalised strings (A6); blurhash (A7) and dependable HEIC conversion, both only relevant once uploads open; share-domain handling, waiting for #1 |
| **Missing evidence** | F-3 test; editing and republishing, deletion and restore by clicking; 150 MB archive; page speed on phones; Chromium 158 |
| **External integrations** | Blob, Resend, error tracking, scheduler, log drain, serverless Chromium, hosted database: none verified |
| **Human review** | Marathi reviewers, Hindi and Gujarati letter shapes, designer, screen readers and phones, counsel ⚖️, independent security test |
| **Physical validation** | 2 print shops and 1 home printer; QR scanned from paper |
| **Product decisions** | Section I |
| **Infrastructure** | None exists. A provider restore drill is required before the beta |

## K. Final Git state

| Check | Result |
|---|---|
| Branch | `main`; no stash |
| `main` | `f3ea988`, a commit made at 11:02:05 during this audit. It holds only section M. No Claude session made it |
| GitHub `main` | `f3ea988`, the same (checked with `git ls-remote`) |
| Working tree | Clean except for this file: sections A to L are **not committed** |
| Old worktree `aamantra-poc` | Still present at `1d0f513`, untouched |
| Report's claim about `09b1b07` | **Out of date.** The 20 commits were pushed on 24 Dec at 10:39:45, and `f3ea988` at 11:03:35 |
| Who pushed | No Claude session's log contains a push. You asked another session about a blocked `git push` at 10:03 and asked it to remove the restriction at 11:03, so both pushes were probably yours; please confirm |
| Safeguard | **Removed.** The hook disappeared around the 10:39 push. At 11:03 you asked another session to remove the restriction, and it deleted the disabled push address. A plain `git push` and VS Code Sync now publish at once |

**During this audit:** the audit sessions pushed and deployed nothing, created no cloud resources or paid
services, and sent no real email (test messages went to local files). GitHub's `main` did move once, at
11:03:35, by the push described above. That push contained only section M.

**Before you push this file:** the incident record says the repository is public, and this document describes
open weaknesses. F-1 and F-2 appear only in sections A to L, which are not published yet. F-3 to F-5 are
already public through section M, and `SECURITY-AUDIT.md` through the 10:39 push. Consider fixing F-1 and
F-2 before pushing these sections.

## L. Recommended next action

**Authorise one small fix round for F-1, F-2 and F-3 only:**

1. Refuse to start a production build on a host when `APP_ENV` is missing, and never show `/dev/outbox` there.
2. Check consent on the preview, download and photo routes.
3. Add the test that `two-factor/enable` is refused after enrolment.

These are the only open items that could expose someone at the first deployment, and they need no outside
service. In the same reply, please answer I-1 and I-2 (build or defer). If you defer both, only the
restore gaps (F-4) and P3 then stand between this verdict and full engineering acceptance. P3 moves only
with the print test (I-3).

## M. Report reconciliation

Audited at `e1af0e0` on 24 Dec 2026. Everything below was re-checked against the repository, git and fresh
test runs on this machine. Neither report was taken as true because of its date.

### M1. The two reports

| | Earlier detailed report | Later consolidated report |
|---|---|---|
| Where it is | The figures (75 / 94 / 17 + 2 P3 / 41) are in `docs/TEST-REPORT.md`. The prose version was the previous session's closing summary and is **not in the repository** | `docs/FINAL-ENGINEERING-REPORT.md` |
| Written | Committed in `e1af0e0`, 09:56:55 IST, 24 Dec | **Same commit**, same minute |
| Scope | Commands, exit codes, test counts, failures on the way, what was not tested | Status, the six states, what blocks a launch, decisions, git, Gate 1 |

`FINAL-ENGINEERING-REPORT.md` has one version in git history. Both reports were written together and
describe the same code. Neither is a later revision of the other. The consolidated report links to the
test report for its numbers ("The table of commands, exit codes and counts is in TEST-REPORT.md").

**Which describes the latest state:**
- **Code:** both. The last code change is `213aaff` (09:56:01). `e1af0e0` changes only eight files under
  `docs/`, and the working tree matches HEAD.
- **Git and remote:** neither. Both went out of date at 10:39:45 IST, when all 20 commits were pushed (M3).

### M2. Test counts and results

Re-run on 24 Dec 2026, at `e1af0e0`, on the same Windows computer, local PostgreSQL 17 and Chrome for Testing 160:

| Suite | Reported | Re-run | Agrees |
|---|---|---|---|
| Unit | 75 / 75, exit 0 | 75 / 75, exit 0 | Yes |
| Integration (PostgreSQL) | 94 / 94, exit 0 | 94 / 94, exit 0, 85 s | Yes |
| Rendering, PDF, Indic, QR | 19: 17 pass, 2 fail (P3), exit 1 | 19: 17 pass, 2 fail, exit 1. A5 420 × 594.96 pt, A4 594.96 × 841.92 pt | Yes, the same two tests with the same measurements |
| Browser and HTTP (E2E) | 41 / 41, exit 0 | 41 / 41, exit 0, 222 s (a11y 6, browser 8, fonts 4, journey 12, smoke 11). Run by the main-audit session with `next start` on port 3100, on this HEAD build, using a new database `aamantra_audit` (migrated and seeded from empty) and a separate `LOCAL_DATA_DIR` | Yes |
| Build | exit 0 | exit 0 | Yes |
| Function contents and size | 44 / 44 | 44 / 44, exit 0 | Yes |
| Types / lint / `npm audit` | 0 / 0 / none | 0 / 0 / 0 vulnerabilities | Yes |
| Lifecycle tests | 19 | 16 tests plus 3 parametrised = 19, all pass | Yes |
| Replay tests | 5 | 4 tests plus 1 run for each of the 2 sources = 5, all pass | Yes |

Not re-checked: "18 of the 19 lifecycle tests failed on the old code" (that needs the old code) and the
canary run.

**Where the reports disagree on tests.** The consolidated report says "all pass except the two P3
tests" and "local automated verification complete: yes, with P3 failing". That matches the test report.
The two reports do not contradict each other on any test number.

### M3. "20 local commits ahead of `origin/main`"

| Check | Result |
|---|---|
| Commits `09b1b07..e1af0e0` | **20.** The claim was true when the reports were written |
| `origin/main` now | `e1af0e0`, the same as `main`. `git ls-remote` shows GitHub's `refs/heads/main` = `e1af0e0` |
| When | Reflog: `origin/main@{2026-12-24 10:39:45 +0530}: update by push`, 43 minutes after the reports were committed |
| Push safeguard | `remote.origin.pushurl` is disabled again. **The `.git/hooks/pre-push` hook is gone.** The hooks folder was last changed at 10:39, the same minute as the push |
| Who pushed | Neither audit session (both started later). The other session reports a push attempt at 10:03 |

So the following statements are **now false**:
- `FINAL-ENGINEERING-REPORT.md` §F: "all work is in local commits ahead of `origin/main`, which is still at `09b1b07`" and "Nothing was pushed";
- `COMPLETION-ROADMAP.md`: "nothing has been pushed", and prerequisite 6;
- `GIT-PUSH-SAFEGUARD.md`, layer 2 (the hook), which is no longer installed.

Nothing was deployed: there is no hosting project. **PO:** please confirm the push was yours. Also say
whether you want the hook put back, or the safeguard document changed to describe the push URL alone.

### M4. Bundle reduction, 292 MB to 95 MB

| Check | Result |
|---|---|
| After (HEAD build) | **Confirmed.** Largest function 94.8 MB (`c/[id]/share`, `admin/review/[id]`). Rendering routes 93.7 to 94.8 MB, the rest about 18 MB. `check:bundle` exit 0, 44 functions |
| Before | Recorded only in commit `d886369` and the consolidated report. I rebuilt with both guards temporarily removed (reverted with `git checkout` and rebuilt from HEAD afterwards): rendering routes **379 MB**, other pages 299 to 303 MB, 7,122 files from `.data` in every function, `check:bundle` exit 1 |
| Why 379 and not 292 | The "before" size is however large the developer's `.data` folder is at build time, so it is not a fixed number. `.data` is 205 MB today, 195 MB of it the local database, and it has grown since 23 Dec |

Verdict: the reduction is real and the 95 MB figure is exact. The 292 MB figure was correct on 23 Dec,
but depends on the machine. The report should say "every function carried the whole local `.data`
folder", not quote a fixed size.

### M5. Local-data build isolation and its regression coverage

- **The fix:** two independent guards.
  - `src/lib/local-data.ts` marks both path joins `turbopackIgnore`.
  - `next.config.ts` lists `./.data/**/*` (and `docs`, `test`, `poc`) under `outputFileTracingExcludes`.
- **Who uses the path:** only `email/send.ts` (the outbox) and `media/storage.ts` (the local adapter),
  both through `localDataDir`. Nothing else under `src` or `app` builds a `.data` path.
- **Regression check:** `scripts/check-bundle.ts` fails a build that traces any `.data`, `.git`, `docs`,
  `test`, `poc`, `scripts` or `.env` file, or that exceeds 250 MB. **I confirmed it catches the
  regression:** exit 1 with both guards removed, exit 0 at HEAD.
- **Gaps:**
  - It is a manual step after `npm run build`. It is not part of any test suite and there is no CI, so
    nothing enforces it.
  - It can only find `.data` files that exist. On a clean checkout or a build host with no `.data` folder
    it passes even if both guards are removed, so it proves nothing there.
  - `DEPLOYMENT.md` mentions it but does not make it a required step.

### M6. Admin takeover fix (SECURITY-AUDIT #6)

- **The fix holds.**
  - `app/api/auth/[...all]/route.ts` is an allow-list: one GET, four POSTs, everything else 404.
  - `auth.ts` also lists the dangerous paths under `disabledPaths`.
  - Codes are verified only in `verifySecondFactor`, limited to 10 per 5 minutes per user.
  - A takedown needs a fresh code.
  - `journey.test.ts:136-155` proves, with an email-code session after enrolment, that 7 second-factor
    endpoints and 6 account endpoints answer 404 and leak no secret.
- **Gap 1: the remaining open endpoint is untested.** `POST /api/auth/two-factor/enable` stays open,
  because enrolment needs it. With `allowPasswordless: true`, Better Auth asks for no password. I read
  the installed library (1.7.30): it refuses `enable` with `TOTP_ALREADY_ENABLED` when a verified
  record exists, so an enrolled admin cannot be given a new secret. But that protection comes from the
  library, and the test does not call `enable` after enrolment. A library upgrade could reopen the
  takeover without any test failing. **Recommended:** one assertion in `journey.test.ts`, that `enable`
  after enrolment is refused and returns no `totpURI`.
- **Gap 2: enrolment, not yet documented.** Before an admin enrols, whoever controls the admin's
  email can enrol their own authenticator. Unverified records are also overwritten by a new `enable`.
  This is how email-bootstrapped enrolment works, but neither report nor `SECURITY-AUDIT.md` says so.
  **Recommended:** enrol every admin before the beta, and record it as a residual risk.

### M7. Restore cannot resurrect deleted or taken-down invitations (SECURITY-AUDIT #14, D50)

**Confirmed for what the tests cover.** `replay.test.ts` takes two real PostgreSQL copies, makes the
changes after the copy, and replays them through the operator command from the old database and from
the log. Both copies end equal to the lost database. The following stay as they should:
- deleted and purged celebrations;
- standing and lifted takedowns;
- unpublishing and held photos;
- account deletion and restore;
- revoked review links.

Re-run here: all 5 tests pass. Every action the replay changes is written somewhere in the app: I
compared the keys of `CHANGES` with every `audit({ action })` call. The run stops at the first failure
and refuses a damaged log.

**Limits that neither report states:**

1. **The guarantee depends on a person.** Nothing in the code stops a restored database from serving
   traffic before `db:replay --apply` has run. The control is runbook rule D50.
2. **Not replayed, only recorded:**
   - `slug.change`: after a restore the link the owner retired is active again. That is a privacy
     concern if the link was changed to cut off people who had it.
   - `publish.withdraw`: a submission the creator withdrew is back in the admin queue and could be
     approved.
   - `publish.reject`: a rejected version is back in the queue.

   None of these is a deleted or taken-down invitation, but each brings back something the user or
   admin had ended.
3. **Log source and rolled-back changes.** `audit.ts` writes the log line before the commit, and the
   runbook notes that this may wrongly *delete*. It also works the other way: a rolled-back
   `celebration.restore`, `admin.takedown_lift`, `publish.republish` or `account.restore` line would be
   applied, and would bring content back. That is unlikely (it needs a failure after the audit row, inside
   the same transaction), but the runbook should say so.
4. **The log source does not exist yet.** If the old database is lost (the usual reason to restore),
   the log drain (B5, not provisioned) is the only source of events.
5. **Not exercised by the drill:** `admin.legal_hold` and its lift (implemented, and the same as
   `setLegalHold`), `media.remove`, `publish.republish`. A provider point-in-time restore is not done,
   as both reports say.

### M8. Locking of version approval (SECURITY-AUDIT #7 and #9)

**Confirmed sound.**
- Every state change goes through `withCelebrationLock`. It takes `SELECT … FOR NO KEY UPDATE` on the
  celebration and re-reads the state under the lock.
- `approve` and `reject` take the reviewed `versionId` from the admin's screen. Under the lock,
  `assertReviewed` refuses if:
  - the invitation was taken down;
  - it was deleted, or its owner is deleting their account;
  - nothing is pending;
  - `pendingVersionId` is not that version (CONFLICT, "submitted a newer version while you were
    reviewing").
- Versions are immutable (a database privilege test), so reading the version before the lock is safe.
- Public photos are prepared before the lock under a separate advisory lock, and `settlePublicState`
  removes them if the approval then fails.
- Tests, all passing in the re-run:
  - approve and reject act only on the reviewed version;
  - two admins approving at once publish exactly once;
  - a takedown racing the owner and the admin always wins;
  - concurrent submissions get distinct version numbers.

No gap found. One note: `republish` checks under the lock twice (before and after copying the photos)
but does not bind to a version. That is correct, because it can only bring back the already-approved
`liveVersionId`.

### M9. Claims made in one report but not the other

**Only in the consolidated report:**

| Claim | Check |
|---|---|
| "Engineering complete for the beta scope, except P3", with A6 to A9 deliberately left | A6 to A9 match `COMPLETION-ROADMAP.md`. **But** §D says "Known code defects: P3 only", while A9 ("Patrika: corner marks appear only on the last printed page") is a known rendering defect in a candidate design. Both reports should list it as a known defect, even if it waits for Gate 2 |
| 292 MB to 95 MB | M4: 95 MB exact, the "before" size depends on the machine |
| 20 commits local, `origin/main` at `09b1b07`, nothing pushed | M3: **false since 10:39:45** |
| 16 security findings fixed; no independent test | Agrees with `SECURITY-AUDIT.md` (16 rows). M6 and M7 add gaps it does not list |
| Fonts 72.5 KB English, 336 KB Marathi; "accept 340 KB" | Consistent: 336 KB is measured, 340 KB is the proposed budget (`FONT-BUDGET.md`) |
| #19 is recorded as both decided and open | Stated in both reports; still needs the PO |
| Gate 1 OPEN, P PDF group FAIL; the six states | Consistent with the test results |

**Only in the test report:**

| Claim | Check |
|---|---|
| A full integration run failed with "render timeout" after 618 s with 0.7 GB free; "do not run the server and the integration suite together" | Not in the consolidated report. Re-run here with the server stopped: 85 s. About 0.9 GB was free at the start, so this still applies |
| A test failed for lack of `EMAIL_REPLY_TO` and was corrected | Not in the consolidated report; minor |
| Canary run (76 tests, 1 failure on purpose) | Not in the consolidated report; not re-run |
| The full "not tested / blocked" list (Blob, Resend, serverless Chromium, multi-instance caches, devices, load, `next dev`) | The consolidated report gives a shorter version ("None verified") |
| "Every suite ran on the final application code" | True: no code change after `213aaff` |

**In neither report:** the push and the missing hook (M3), the gaps in M5 to M7, and that the 292 MB
figure depends on the machine.

### M10. Verdict

- The two reports agree with each other and with the code on every test number, the security fixes,
  the open decisions and Gate 1. The consolidated report **does not supersede** the test report. It
  summarises it and leaves out the run failures, the memory warning and the canary.
- **Both are out of date on git:** the 20 commits are on GitHub, and half of the push safeguard is gone.
- **Corrections needed:**
  1. §F of the engineering report and the roadmap, to record the push (M3).
  2. List A9 as a known defect (M9).
  3. Give the bundle "before" size as machine-dependent (M4).
- **Recommended additions** (not needed to accept the reports; their priority is the PO's choice):
  1. A test that `two-factor/enable` is refused after enrolment (M6).
  2. Enrol admins before the beta (M6).
  3. Replay `slug.change` and `publish.withdraw`, or document them (M7).
  4. Note the log-source caveat in both directions in the runbook (M7).
  5. Run `check:bundle` where `.data` exists, as part of the release steps (M5).

## N. Remediation, 24 Dec 2026

Added after sections A to M, which are unchanged and describe the code as it was at `e1af0e0`. The product
owner authorised this work. It was done and tested by the same AI system that wrote the code, so it is **not**
an independent confirmation.

**This section does not change the verdict in section A, does not declare engineering complete, and does not
accept Gate 1. P3 still fails. Production is not approved.**

### N1. Finding by finding

| Finding | Before | After | Regression test | Fails without the fix? | Status |
|---|---|---|---|---|---|
| **F-1** `APP_ENV` | Missing setting meant local mode; `/dev/outbox` public | No default. Missing, misspelt, or `local` on a host or public address: `/api/ready` 503, no sign-in, no code written or shown | `env.test.ts` (4 new), `test/e2e/config.test.ts` (6) | Yes: 0 of 6 pass on the old build | **Fixed** |
| **F-1b** new, found during the fix | `next build` stored the developer's outbox in the build. A correct production configuration served 33 sign-in codes and 50 synthetic addresses through page prefetching | The page is never prerendered; `check:bundle` refuses a build that holds outbox content | `config.test.ts`, `check:bundle` | Yes: both fail on the old build | **Fixed** |
| **F-2** consent | Previews, downloads, photos and uploads worked without consent | Refused with 412 in the routes, and again in the services | `route-guards.test.ts` (3), `consent.test.ts` (5), `journey.test.ts` | Yes: 4 of 5 fail with the service check removed | **Fixed** |
| **F-3** second factor | No test | 10 variants of the enrolment request are refused for an enrolled admin; no secret returned; the record is unchanged | `journey.test.ts` | Yes: with the library's check removed in a disposable copy, the request answers 200 and the test fails | **Test added; no gap found** |
| **F-4** restore | Link changes, withdrawals and rejections not replayed; a rolled-back restore in the log could be applied | All replayed from both sources. Unconfirmed "brings back" events are not applied, and the command exits 1 | `replay.test.ts` (6, was 5) | Yes: 3 of 6 fail with the old code | **Fixed**, with the limits in N3 |
| **D34** goldens | None | 28 reference images: 4 languages of typography, 4 designs × 6 surfaces | `npm run test:visual` (38, of which 9 are deliberate mistakes that must be noticed) | Yes: names set 2% looser changed all 24 design images, and all 24 tests failed | **Built**; the images are not approved by a native reader or the designer |
| **D54** CI | None | `.github/workflows/ci.yml`: 7 jobs on every push to `main` | `ci.test.ts` (3) | Not applicable | **Built, partially verified:** never run on GitHub; see N3 |
| **A6** interface text | 628 fixed texts in 55 screen files | 590 entries in `src/ui/en`; none left in the screens | `ui-text.test.ts` (3) | Yes: the check lists any text put back | **Done.** 0 of 1,543 texts on 32 pages changed |
| **F-5** first enrolment | Open | The deployment runbook says to enrol admins before inviting anyone | None | Not applicable | **Not fixed:** a procedure, outside the authorised scope |
| **P3** page size | Fails | Fails, same measurements | `npm run test:pdf` | It fails now | **Not fixed**; needs the print evidence |

### N2. Test results after the last code change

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

### N3. What is still limited

- **CI has never run on GitHub.** That needs a push. Its commands were run from a clean clone on this Windows
  computer. The Linux jobs (package installation, the database container, Chrome on Linux) are untested.
- **The CI run will be red while P3 is open**, on purpose. The job "Everything except print" shows the rest.
- **CI checks the newest commit of each push**, not each commit inside it. The staging deployment that D54
  puts after CI is not built, because nothing may be provisioned.
- **Goldens are bound to Windows and Chrome 160.0.8195.19.** GitHub's Windows Server may smooth letters
  slightly differently from this computer; the comparison allows for that, but it is unproven. A golden shows
  that nothing changed, not that it was right.
- **Goldens are pictures of the page layout.** They do not check the PDF file itself.
- **Restore from the log only:** the exact new link name is lost (a fresh link is made and all shared links
  redirect to it), an admin's rejection reason is replaced by a neutral sentence, and a rolled-back *deletion*
  can still be replayed. The old database has none of these limits.
- **Consent does not apply** to admin pages, family review links or guest pages, by design ⚖️.
- **Interface text:** English only, as approved for the beta. Error messages from the server and email texts
  are not in the catalogue; they were never in screen components. Some sentences with a link or date inside
  are stored in parts, which a translator would have to rework.

### N4. Git and the push safeguard

- The safeguard is active again and was tested (`GIT-PUSH-SAFEGUARD.md`).
- Section K is out of date in one point: sections A to L were committed as `fdabf88` and pushed at 12:37:56,
  not by a Claude session. The descriptions of F-1 and F-2 are therefore public. Nothing is deployed, so no
  running system is exposed.
- The remediation is in local commits on `main` only.

## O. Second round, 24 Dec 2026 (evening)

Added after sections A to N, which are unchanged. Written and tested by the same AI system that wrote the code, so it is
**not** an independent confirmation. **It does not declare engineering complete, does not accept Gate 1 and does not
approve the beta or production. P3 still fails.**

**Corrections to section N:** the commits it calls local were pushed at 19:59 the same day, so CI *has* run once on GitHub, and
the safeguard had been removed again ([INCIDENT-2026-12-24-PUSHES.md](INCIDENT-2026-12-24-PUSHES.md)).

### O1. Result by item

| Item | Before | After | Tests | Status |
|---|---|---|---|---|
| **F-4** recovery | A lost log line or an empty export still gave exit code 0. A rolled-back deletion or purge in the log was applied for real. Order depended on server clocks. Nothing compared the result with the old database | One rule: the old database decides, the log is second best, doubt counts as closed. Audit events are numbered (migration `0003`) and confirmed after commit. Gaps and unexplained differences stop the restore | `replay.test.ts` 9 (was 6) | **Fixed locally.** Limits in O3 |
| **F-5** first admin | A runbook instruction | Until a listed admin has finished two-step verification: no sign-in for others, no creating, submitting or downloading, no admin decision. Checked in sign-in, pages, routes and services | `first-admin.test.ts`: 2 service, 1 browser | **Fixed for the first admin.** Further admins: decision O-2 |
| **F-6** new: review links | Kept working after a takedown and after the owner asked to delete the account | End in both cases | `consent.test.ts` (+1; failed before the fix) | **Fixed** |
| **Consent matrix** | None | [CONSENT-MATRIX.md](CONSENT-MATRIX.md): every page, route, action and service. Scope unchanged | `consent-matrix.test.ts` 3 | **Done.** 6 questions open |
| **D54** every commit | Only the newest commit of a push | Every commit of a push | `ci.test.ts` 4 (was 3) | **Checks: built, not proven on GitHub. Staging part: not built** (O4) |
| **Push incident** | Actor unknown | VS Code Sync on this computer, account `blazedglimmer`. The person is not established | | **Documented** |
| **P3** | Fails | Fails, same measurements | `test:pdf` | **Open** |

**Each safeguard was switched off once in a disposable copy, and its tests failed:** unconfirmed purges, gap check and comparison
(3 of 9 fail); ordering and late lines (2 of 9); opening check (2 of 2); admin check in the services (2 of 2).

### O2. Test results

On commit `87c8750`, on this Windows computer, production build. No test was skipped. The suites were run in parts, with the same files
as the npm scripts.

| Suite | Exit | Tests | Pass | Fail |
|---|---|---|---|---|
| `npm run typecheck`, `npm run lint`, `npm audit` (0 vulnerabilities) | 0 | | | |
| `test:unit` | 0 | 92 | 92 | 0 |
| `test:integration` | 0 | 106 | 106 | 0 |
| `test:e2e` | 0 | 48 | 48 | 0 |
| `test:visual` | 0 | 38 | 38 | 0 |
| `test:pdf` | **1** | 19 | 17 | **2 (P3:** A5 420 × 594.96 pt, A4 594.96 × 841.92 pt**)** |
| `build`, `check:bundle` | 0 | 44 functions | 44 | 0 |

One failure on the way: the first version of the browser test for F-5 asked for a new sign-in code before trying the old
one, which cancels the old one. The test was wrong, not the product.

### O3. Recovery: what is still limited

- **Log only:** events after the last exported line cannot be noticed. The replay prints the time of that line, and a person compares it.
- **Both sources:** text approved after the backup is lost, so an invitation can be online with its previous approved text. The replay
  lists them (decision O-1).
- **`--despite-gaps`** exists for lines that are lost for good. The exit code stays 1.
- **Not done:** a drill with a hosting provider's own restore. It needs an account.

### O4. D54: requirement and evidence

**The register says "every commit on `main` passes CI and deploys to an isolated staging environment". Checking only the newest commit
of a push did not satisfy it.** ADR-025 describes the mechanism as "CI runs on every push", which is where the shortcut came from.
Now each commit of a push gets all seven jobs. A push of 10 commits starts 71 jobs.

| | Verified on this computer | Verified on GitHub (run 51604895498, commit `1bd978b`, 14:29 UTC) |
|---|---|---|
| Types, lint, unit tests; `npm audit` | Yes | **Yes, Linux** |
| Reference images | Yes | **Yes, Windows Server:** 38 tests, so the images also hold on another machine |
| Integration, build, journeys, accessibility | Yes | **No.** The job stopped at "Install the pinned Chrome" |
| PDF output | Yes, fails on P3 | **No.** Stopped at the same step, so its red was **not** P3 |
| Chrome on Linux | No | **Failed:** the installer's `--install-deps` needs root. Corrected here, not proven |
| One run per commit | The list of commits: yes | **No** |

Nothing was pushed to try the correction. Expect the next run to be red in "PDF output" (P3), and treat any other red as new.
The **staging deployment** in D54 is not built: provisioning is not authorised.

### O5. Decisions for the product owner

| # | Question | Recommendation |
|---|---|---|
| **O-1** | After a restore, should invitations that show an older approved text stay online until the owner has looked? | Stay online, and tell the owners the same day |
| **O-2** | An admin added **later** can still be enrolled by whoever reads that person's email. Should an enrolled admin have to approve them? | Yes, before a second admin is added. Not built: it goes beyond the first admin |
| **O-3** | Two instructions contradict each other: "do not block pushes" (19:56) and "keep the safeguard enabled" (22:28). The later one was followed | Say which one stands |
| **O-4** | Accept D54 without the staging deployment for now? | Yes, until hosting is authorised; record it as open |
| **C-1 to C-6** | Consent questions, five of them ⚖️ | In [CONSENT-MATRIX.md](CONSENT-MATRIX.md) |

### O6. Blockers

- **P3**, and with it Gate 1: print-shop evidence.
- **People:** native readers, designer, real phones, counsel ⚖️, an independent security test.
- **Accounts:** hosting, database restore drill, file store, email, log drain, serverless Chromium.
- **A push**, which only the product owner can authorise: the proof that CI works on Linux.
