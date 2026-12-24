# Aamantra — implementation record

Status on 24 Dec 2026: **local implementation, not production-ready.** Gate 1 is **OPEN**. P3 (PDF
page size ±0.1 pt) **FAILS** and is reported by `npm run test:pdf`. Nothing has been deployed
or provisioned. Commits up to `fdabf88` are on GitHub; later ones are local. All test data is synthetic.

Planning documents in `docs/planning/` remain the source of truth; this file records what was
built against them and what is still missing. Test evidence is in [TEST-REPORT.md](TEST-REPORT.md).
Requirement-by-requirement status: [PRODUCT-TRACEABILITY.md](PRODUCT-TRACEABILITY.md). Remaining
work: [COMPLETION-ROADMAP.md](COMPLETION-ROADMAP.md). Open decisions:
[PRODUCT-DECISION-BRIEF.md](PRODUCT-DECISION-BRIEF.md).

## 1. What exists, by module

Legend: **Implemented**: built and exercised by automated tests locally. **Implemented, untested
path**: code exists, but no environment here could exercise it. **Scaffolded**: placeholder or
partial. **Not built**: absent.

| Module (brief) | State | Notes |
|---|---|---|
| A. Authentication and accounts | Implemented | Email one-time codes (Better Auth emailOTP: 6 digits, 10 min, 5 attempts); invite-only beta through HMACs of invited addresses; first-use consent step (notice texts are ⚖️ drafts); display name; account deletion with 30-day grace and restore; sign-out. Admin: TOTP 2FA enrolment, plus a per-session step-up (12 h, bound to the session). |
| B. Dashboard | Implemented | List, status chips, duplicate, delete with restore, recently deleted. |
| C. Guided builder | Implemented | Autosave after 2.5 s with a local backup in the browser and a restore offer; seven steps (basics, names, events and places, family, wording, design, photos) plus review/share; Zod validation per section; optimistic concurrency (revision check) on every save; live preview of the saved draft; no-account local builder with idempotent import on sign-in (D44). English UI. |
| D. Template registry | Implemented (4 candidates) | `akshar` and `utsav`, plus `mudra` (a seal generated from the celebration's data) and `patrika` (the conventional control), all `CANDIDATE_PENDING_GATE_2` (PO decision #20). Mudra and Patrika are offered only with `DESIGN_STUDY_ENABLED=true` (off). Sections can be shown, hidden and reordered within each design's rules. See [DESIGN-COMPARISON.md](DESIGN-COMPARISON.md). |
| E. Rendering | Implemented | Option B string builder (no React server rendering); escaping by construction; strict CSP; Chromium with JavaScript off and every network request blocked except data: URIs and the internal asset origin; byte-identical PNG output for identical input (tested). |
| F. Indic typography | Implemented, pending review | Marathi and English customer locales; Hindi and Gujarati at engine level only (fonts embed and shape in tests; not offered to customers). Wording packs and time-of-day periods are **PENDING NATIVE REVIEW**. |
| G. Public invitation pages | Implemented | `/i/<slug>` route handler: cached static HTML, one hashed same-origin script (language switch, countdown), strict CSP, `noindex`; language variants; calendar files; old links redirect; unpublished, removed, expired and gone states; report link. |
| H. PDF A4/A5 | Implemented, **P3 FAIL** | Chromium print path. Page boxes measure 420 × 594.96 pt (A5) and 594.96 × 841.92 pt (A4) against ISO 419.53 × 595.28 and 595.28 × 841.89, outside ±0.1 pt. Not relaxed; no post-processing. |
| I. PNG output | Implemented | Story 1080 × 1920, portrait, OG JPEG 1200 × 630; sRGB-tagged. |
| J. QR | Implemented | lean-qr 2.7.4, ECC Q, ≥ 20 mm, 4-module quiet zone, SVG and PNG; decoded with zxing-wasm (test-only). Only built for published invitations; drafts carry none (D39). |
| K. Sharing | Implemented | WhatsApp link, native share (feature-detected), copy link, change link (max 5), family review links (signed, revocable). |
| L. Media | Implemented, partly untested | Direct-to-store upload flow (initiate, upload with a server-scoped token, complete), a local adapter (tested) and a Vercel Blob adapter (**not exercised**); signature checks on bytes; sharp pipeline (limits, orientation, sRGB, WebP variants, all metadata stripped); dedupe per celebration; public copies only after approval, withdrawn on takedown; sweeps of stale and orphaned objects. Behind `PHOTO_UPLOADS_ENABLED` (PO #19). See [MEDIA-STORAGE-LIFECYCLE.md](MEDIA-STORAGE-LIFECYCLE.md). |
| M. Admin and moderation | Implemented | Review queue, approve/reject with reasons, takedown and restore, reports (anonymous, rate-limited), legal hold, media hold, lookup, audit log view. |
| N. Email | Implemented, partly untested | `EmailMessage` outbox: idempotency keys, retries with backoff, FAILED after the attempt limit with the body cleared, health in the admin system page; sign-in codes never stored. Development transport writes `.data/outbox`; Resend transport **not exercised** (no key; real sending not authorised). |
| O. Security | Implemented, not independently reviewed | See §5. |
| Maintenance jobs | Implemented, schedule declared, not deployed | `/api/cron/{sweeper,purge,prune}` behind `CRON_SECRET`; leased runner (no overlapping runs), `JobRun` records, health; OG retries; schedule in `vercel.json`. |
| Observability | Implemented, provider not connected | Scrubbed structured logs; error capture through a provider-neutral interface with a Sentry-compatible transport, off without `SENTRY_DSN` (tested against a local stub only); CSP violation reports to `/api/csp-report` (logged, nothing stored). |

## 2. Architecture as built

- **Next.js 16.5 App Router** with Cache Components, root `app/`. App pages render per request
  (`instant = false` and `headers()` in the root layout) so the per-request CSP nonce set by
  `proxy.ts` reaches every script. This is verified at runtime by `test/e2e/smoke.test.ts`.
- **Guest, preview and media routes are route handlers** with their own headers and are excluded
  from the proxy CSP. The guest page is cached (`"use cache"`, hours) and tagged per slug and
  invitation; publishing actions invalidate the tags.
- **Signed-out access** to private pages is answered by the proxy with a real 307. Request-time
  `redirect()`/`notFound()` inside pages stream with HTTP 200 under Cache Components, which is
  documented Next behaviour. Not-yours and not-there therefore both render the same not-found UI
  with `noindex`, and route handlers return real 404s.
- **Services** live in `src/modules/*`. Server Actions in `app/_actions/*` are thin wrappers that
  return typed results. Every service call checks object-level access (`requireRole`), giving the
  same NOT_FOUND for "does not exist" and "not yours".
- **Publishing:**
  - submitting freezes an immutable `InvitationVersion` snapshot;
  - approval makes it live, creates the slug, copies media to the public store and renders the OG image;
  - guests only ever see approved snapshots.
- **Database:** PostgreSQL 17 through Prisma 7 with the pg adapter.
  - The runtime role cannot TRUNCATE, cannot UPDATE or DELETE audit rows, cannot UPDATE versions and cannot DELETE slugs.
  - Triggers enforce same-celebration references and permanent slug hashes.
  - Local databases are created as UTF-8.
- **Rendering:** a pure composition (IDoc → HTML string) feeds three shells (web, preview, print)
  and the Chromium renderer. The renderer is a single local Chrome (`RENDERER=local`) or
  `@sparticuz/chromium` (`RENDERER=sparticuz`, **not exercised**).

## 3. Database schema

`prisma/schema.prisma` and `prisma/migrations/0001_init` contain the tables, constraints, triggers
and grants. Domain tables:
- Celebration, Membership, Principal and Person, FamilyGroup, Venue, Event;
- MediaAsset;
- Invitation, InvitationVersion, Slug, ReviewLink;
- ExportArtifact, DailyInvitationStats;
- Report, AuditLog, ConsentRecord.

Better Auth also adds User, Session, Account, Verification and TwoFactor.
`test/integration/db.test.ts` verifies the guarantees as the runtime role.

## 4. Dependencies added for the application

| Package | Why |
|---|---|
| better-auth 1.7.30 | Email-code sign-in, sessions, TOTP 2FA, built-in rate limits and origin checks |
| @prisma/client, @prisma/adapter-pg, prisma 7.10.1, pg | Database access and migrations |
| zod 4 | Input validation for every write |
| sharp | Image pipeline (decode limits, metadata stripping, WebP variants), sRGB tagging |
| puppeteer-core | Driving Chromium for PDF and PNG output (and the browser tests) |
| @sparticuz/chromium | Serverless Chromium for host A (unexercised) |
| lean-qr 2.7.4 | QR generation (PoC decision) |
| @vercel/blob 3 | Production storage driver (unexercised) |
| resend | Production email transport (unexercised) |
| server-only | Keeps server modules out of client bundles |
| embedded-postgres (dev) | Local PostgreSQL 17 without Docker |
| zxing-wasm (dev, test-only) | Independent QR decoding in tests |
| axe-core 4.14.1 (dev, test-only) | Automated accessibility rules in the browser tests |

## 5. Security measures and findings

Measures in place:
- nonce CSP on app pages, and strict per-route CSPs on guest, preview and media routes;
- `frame-ancestors`, `nosniff`, Referrer-Policy, Permissions-Policy and COOP headers;
- `noindex` everywhere;
- origin checks on auth POSTs;
- shared rate limits in PostgreSQL (sign-in, renders, uploads, reports, admin);
- the auth route is an allow-list; second-factor codes are checked in one place;
- HSTS on every response;
- HMAC allow-list;
- signed review links and step-up cookies;
- timing-safe comparisons;
- cron behind a ≥ 32-character secret;
- uploads decoded by sharp with pixel limits; SVG and non-images rejected;
- no third-party requests from guest pages or renders;
- secrets only in `.env.local`, which is git-ignored.

Findings fixed during this work:
1. The builder preview was blank because the app CSP overrode the preview route's headers.
2. Sandboxed sample iframes could not load same-origin CSS.
3. A hydration mismatch on the share page.
4. Database encoding (WIN1252) could not store Devanagari.

Open findings and limits:
- **No independent security review or penetration test has been done.**
- Request-time not-found and forbidden responses on pages carry HTTP 200 with `noindex`. Content is not leaked; tests assert identical output for not-yours and not-there.
- Marathi guest pages load 336 KB of fonts against a 200 KB target (it was 4.2 MB of files): a product decision, see [FONT-BUDGET.md](FONT-BUDGET.md).

## 6. Launch blockers (in addition to Gate 1)

1. Gate 1 items: P3 page-size failure; print shop, native reviewer, device, viewer and hosting validation.
2. PO decision #1: the share domain (`SHARE_BASE_URL`). Until it is set, QR codes and published exports are refused outside local.
3. PO decision #20: the designs (both candidates), and #19: photo uploads.
4. The Vercel Blob upload adapter has never run against a real store.
5. Edge firewall and bot protection in front of the shared (PostgreSQL) rate limiter.
6. Deploying the declared cron schedule.
7. Connecting an error-tracking DSN.
8. ⚖️ Counsel review of Terms, Privacy notice, consent wording, retention and takedown procedure. Nothing here claims legal compliance.
9. Native-speaker review of wording packs, dates and times; font budget decision.
10. Provisioned infrastructure, verified sender domain, backups, and exercising the unexercised drivers (Blob, Resend, serverless Chromium). This needs approval and spending, neither of which has been authorised.

## 7. Local commands

```bash
npm install
cp .env.example .env.local        # then fill the local secrets (see comments in the file)
npm run db:start                  # local PostgreSQL 17 on 127.0.0.1:54329 (keep running)
npm run db:migrate
npm run db:seed                   # synthetic users and invitations (local only)
npm run dev                       # or: npm run build && npm start
# sign in as creator@example.test or admin@example.test; codes appear at /dev/outbox
npm run typecheck && npm run lint
npm run check:bundle              # after a build: what each server function would ship
npm run db:replay                 # restore replay, see docs/runbooks/BACKUP-AND-RESTORE.md
npm run test:unit                 # no services needed
npm run test:integration          # needs db:start; each file uses its own aamantra_test_<file> database, three files at a time
npm run test:pdf                  # needs a local Chrome; FAILS on P3 by design until P3 is resolved
npm run test:visual               # reference images (D34); needs Chrome for Testing 160.0.8195.19 on Windows
npm run goldens:update            # accept the current drawing as the new reference: look at every image first
npm run test:e2e                  # needs a seeded, running server (npm start); BASE_URL picks the port (default :3000);
                                  # ADMIN_EMAILS=admin@example.test,setup-admin@example.test for the seed, the server and the tests
```

## 8. Deployment prerequisites (not done)

Step by step: [runbooks/DEPLOYMENT.md](runbooks/DEPLOYMENT.md), [runbooks/OPERATIONS.md](runbooks/OPERATIONS.md),
[runbooks/BACKUP-AND-RESTORE.md](runbooks/BACKUP-AND-RESTORE.md).

- Approval for infrastructure and spending.
- A hosting project and a production database with migrate and app roles (`prisma/sql/grants.sql`).
- Two Blob stores (private and public) and a media origin.
- A Resend account with a verified domain.
- The share domain (PO #1).
- All secrets from `.env.example`, generated fresh.
- Cron configuration and error tracking.
- Chromium for the chosen renderer host.
