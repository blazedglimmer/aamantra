# Security and privacy

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. Scope and posture
- **The MVP launches as an invite-only closed beta** of 30–50 families. That keeps the abuse surface small, but the controls that are cheap now and costly to retrofit are in place from day one:
  - admin 2FA;
  - an invite allowlist;
  - takedown with preservation;
  - India-region log retention;
  - deletion semantics that never orphan data;
  - (2.2) private quarantine for uploads and admin approval before anything becomes public.
- **An allowlisted creator account does not remove upload or content risk.** Being invited says nothing about what a person uploads or writes, so the beta controls do not rely on it.
- **Before public launch (Launch review):** automated CSAM scanning, an external pen test and bot protection.
- **Legal status:** every legal statement here is ⚖️ pending Indian counsel review; the questions are listed in [OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md).

**Decisions:**
- D11: authentication and admin 2FA;
- D15: privacy defaults;
- D21: minimal admin;
- D22: closed-beta abuse controls;
- D35: spend alerts without auto-pause;
- D37: deletion semantics;
- D38: India log retention;
- (2.2) D40: guest-page CSP; D41/D51: upload policy and quarantine; D43: view counting; D47: renderer isolation; D48: review-link expiry; D49: DB role privileges; D50: restore replay; D52: controlled publication.

**This document is the canonical source** for the CSP and security baseline (§2), view counting (§3), and controlled publication, moderation and takedown (§5).

## 2. Security baseline

**Closed beta (class 1):**
- **Sign-in:**
  - Email OTP, rate-limited per IP and per email (firewall rules).
  - Cookies: httpOnly, Secure, SameSite=Lax.
  - Creator sessions: 30 days, rolling.
- **Beta allowlist:** HMACs of invited emails (no plaintext emails), held in Vercel Edge Config or an environment variable (decided in WP2, 🔍 limits). Checked before an OTP is sent.
- **Admins:**
  - Admin emails come from environment config.
  - TOTP 2FA is mandatory; sessions last ≤ 12 hours; re-authentication before a takedown.
  - Every action is audited.
- **Authorization:**
  - Every server function calls `requireUser()` and then `requireRole(celebrationId, 'OWNER')`.
  - No client-supplied ID is trusted without a membership check.
  - Same-celebration references are checked twice: in the module and by DB triggers ([DATABASE-DESIGN §6](DATABASE-DESIGN.md)).
- **Input:**
  - Zod on every Server Action and route.
  - Length limits on `LocalizedText`; a link allow-list (map hosts; YouTube/Vimeo later).
  - No raw HTML; React escaping everywhere.
- **Uploads (2.2, D41/D51):**
  - Raw uploads go only to the **private** Blob store; nothing unvalidated is ever publicly reachable.
  - The token is issued after session, allowlist, ownership, count and rate checks, with a server-chosen random key.
  - The server checks size, file signature, header dimensions and decoded pixels (≤ 40 MP), then re-encodes and strips all metadata.
  - SVG, animated images and PDFs are never accepted.
  - Public copies exist only after admin approval.
  - Full flow and limits: [MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md) (canonical).
- **Private media route (2.2):**
  - creator previews, the family review link and the admin queue read photos through an authenticated route;
  - the owner, review-token or admin check runs inside the handler (not only in `proxy.ts`), with `Cache-Control: private, no-cache` and `X-Content-Type-Options: nosniff`.
- **Renderer isolation (2.2, D47; PENDING TECHNICAL VALIDATION in the PoC):**
  - Chromium receives HTML via `page.setContent()`;
  - request interception allows only our font/asset files and fulfils images from the private store on the server side; every other request is blocked;
  - no cookies, credentials or storage tokens are given to the browser;
  - JavaScript is disabled in the renderer if the PoC passes with CSS-only compositions;
  - `/internal/render/*` is development-only, and if kept it requires a short-lived, version-bound HMAC token, `noindex`, never cached publicly.
- **Family review link (2.2, D48):**
  - an HMAC token that includes `reviewTokenVersion` and an expiry (**30 days**, renewable by the owner with one click);
  - read-only, `noindex`;
  - revocable at once by bumping the version.
- **Guest pages:**
  - Unlisted, with `noindex` and `X-Robots-Tag`; random slug suffix; address precision.
  - Only aggregate counting; no third-party scripts.
  - Nothing is publicly visible until an admin approves it during the beta (§5).

**Content Security Policy (canonical; 2.2, D40 + ADR-022):**
- **Why it changed:** Revision 2.1 accepted `script-src 'self' 'unsafe-inline'` on guest pages, because Next.js nonces force dynamic rendering. Revision 2.2 does **not** accept `'unsafe-inline'`; it is now the documented fallback only.
- **Facts from the bundled Next.js 16.5 guide** (`content-security-policy.md`):
  - nonces force dynamic rendering, disable static optimisation and CDN caching, and are incompatible with Partial Prerendering;
  - SRI (`experimental.sri`) is experimental, build-time only, and does not remove the App Router's inline RSC/hydration scripts.

  So a normal static App Router page cannot drop `'unsafe-inline'`.
- **Guest pages (RECOMMENDED; PENDING TECHNICAL VALIDATION in spike S2):**
  - static HTML we render ourselves, served by a cached Route Handler at `/i/[slug]` ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md));
  - external CSS, one external island script, no inline script, no inline styles.
  - Policy:

    `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' <public-media-origin> data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests`
  - plus `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, and a `Permissions-Policy` that turns off camera, microphone, geolocation and similar features.
- **Creator app and admin (RECOMMENDED; PENDING TECHNICAL VALIDATION, test T10):**
  - a nonce plus `'strict-dynamic'`, generated per request in `proxy.ts`; these routes render dynamically (no PPR shell);
  - `style-src` with the nonce; `frame-ancestors 'none'`;
  - no third-party scripts except PostHog from its own origin, if kept.
- **If S2's must-pass tests fail:** no fallback is adopted automatically (approval condition 4, 13 Dec 2026). The engineer documents the alternatives with their residual risks, and the product owner decides on the security reviewer's advice:
  - a normal static Next.js page with `script-src 'self' 'unsafe-inline'`, keeping every other directive above (residual risk: any injected inline script runs);
  - SRI once it is stable;
  - a dynamic guest page with a per-request nonce (no CDN caching; higher cost and a database or cache read per view);
  - fixing the failing part of the Route Handler design and re-running the test.
- **Verification:**
  - CSP Evaluator and a header test in CI;
  - Playwright runs with zero CSP violations, plus a `report-to` endpoint during the beta;
  - an injection test through every `LocalizedText` field;
  - a manual review by the security reviewer.
- **Status:** PENDING TECHNICAL VALIDATION (S2) and PENDING SPECIALIST VALIDATION (security reviewer).

**Database role privileges (2.2, D49; RECOMMENDED):**
- An immutability trigger alone does not guarantee immutability: a privileged role can disable or bypass it, and TRUNCATE does not fire row triggers.
- The runtime role therefore has:
  - no UPDATE or TRUNCATE on InvitationVersion;
  - no DELETE or TRUNCATE on Slug and AuditLog;
  - no DDL.
- Migrations use a separate migration role that the application never holds.
- Version DELETE happens only in the pruning and purge code paths.
- Details: [DATABASE-DESIGN §6](DATABASE-DESIGN.md).
- **Secrets:**
  - Separate per environment.
  - The slug pepper, render-token key and review-link key are distinct.
  - A rotation runbook exists.
- **Abuse:**
  - A report button on every guest page.
  - Takedown in < 5 minutes, preserved for 180 days under legal hold ⚖️.
  - Limits, plus the invite-only beta.
- **Logs:**
  - No content or personal data in application logs; Sentry scrubbing on.
  - Platform logs drained to an India-region store and kept 180 days ⚖️.
- **Data:**
  - Deletion follows [DATABASE-DESIGN §7](DATABASE-DESIGN.md).
  - Restoring from Neon PITR is drilled once before beta.
  - (2.2, D50) A restore must replay the purge and deletion events recorded in AuditLog before it goes live, so deleted data is not brought back.
- **Supply chain:** lockfile; dependency audit in CI.
- **Incidents:** a runbook with CERT-In (6 h) and DPDP (72 h) reporting steps ⚖️.

**Before public launch (Launch review):**
- automated CSAM hash scanning ⚖️;
- an external pen test;
- bot protection on OTP;
- DPDP readiness (May 2027);
- Google OAuth verification (if decision #14 says so).

## 3. Privacy defaults (D15)
- **Guest pages:**
  - unlisted and `noindex` (meta tag and `X-Robots-Tag`);
  - slugs carry a random suffix, so they can't be guessed;
  - not listed anywhere, with no public search.
- **Address precision** per venue: exact, area, city or hidden. Homes default to **area**. There is deliberately no database default, so a missing value can't expose a home address.
- **Photos:** EXIF (including GPS) is removed in the browser and again on the server. No originals are kept.
- **Links:** an allow-list (map hosts now; YouTube/Vimeo later). No arbitrary links on guest pages.
- **Guests:** no accounts, no cookies for tracking, no third-party scripts.
- **View counting (canonical; 2.2, D43; RECOMMENDED):**
  - **Page views:** one beacon per page load to `/api/beacon`. It carries the invitation and an event type only: no identifiers, no IP address stored, no user agent stored.
  - **Approximate sessions:** the first view in a browser tab session sets a flag in `sessionStorage`, which is cleared when the tab closes. It is never persistent and never sent as an ID; the beacon only says "first view in this session". The daily total of those beacons is `sessions`.
  - **Shares and downloads:** aggregate daily counters.
  - **Bots:** known bot and link-preview user agents (including WhatsApp's preview fetcher) are filtered out before counting, and the user agent is not stored.
  - **What we cannot know:** true unique visitors cannot be measured without tracking people, so we do not claim to. Dashboards say "approximate sessions", and hypothesis H3 uses that measure.
  - **No guest analytics vendor.** Only daily aggregates are stored (`DailyInvitationStats`).
- **Creators' personal data:** the account email, the content they enter (which includes other people's names: ⚖️ data principals who are not users), consent records, and pseudonymous audit entries.
- **Analytics:** PostHog covers only the creator-side builder funnel, never guest pages.

## 4. Data lifecycle and retention
- **The customer-facing policy** is in [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) ⚖️:
  - minimum availability;
  - free annual renewal;
  - the archive;
  - owner and account deletion;
  - takedowns;
  - shutdown.
- **How it is enforced in data:** [DATABASE-DESIGN §7](DATABASE-DESIGN.md), covering soft delete, a 30-day restore window, purges that delete files first, slug tombstones (a keyed hash, never reused) and legal holds.
- **Kept after deletion, with pseudonymous IDs:** AuditLog and ConsentRecord entries, for periods counsel sets ⚖️. The audit-log retention period is **PENDING SPECIALIST VALIDATION**; a deletion job runs once it is set. Backups age out within Neon's restore window 🔍 ⚖️.
- **Never-published celebrations** sit outside the availability promise. They exist while the account exists. Deleting inactive drafts is **PENDING PRODUCT OWNER DECISION** (#21) and **PENDING SPECIALIST VALIDATION** ⚖️.

## 5. Abuse, takedown and grievances

### 5.1 Controlled publication in the closed beta (canonical; 2.2, D52 + ADR-023; RECOMMENDED)
**Rule:** during the closed beta, **every** invitation needs **admin approval before it becomes publicly available**, on first publish and on every republish. A config flag (`PUBLICATION_REQUIRES_APPROVAL`) is on for the beta.

**Why every invitation, not only those with photos:**
- text can also cause harm: someone else's name, impersonation, abusive wording, a home address shown at the wrong precision;
- an allowlisted account does not remove that risk;
- at 30–50 families, ≈ 100–200 submissions over the beta at about 5 minutes each ⚠️, review stays practical, and it also gives quality feedback;
- invitations with photos get a stricter checklist.

**Flow:**
1. **The creator presses Publish:**
   - the confirmation explains that the invitation will be reviewed, usually within 24 hours during the founder's working hours (wording **PENDING PRODUCT OWNER DECISION**, #18);
   - the publish attestation is recorded as before.
2. **The server:**
   - creates the immutable InvitationVersion;
   - sets `Invitation.pendingVersionId` and `reviewState = PENDING`;
   - reserves the slug;
   - writes an audit entry and emails the admin.
3. **The creator sees "Awaiting approval":**
   - the share link, QR code and WhatsApp share stay hidden until approval;
   - **draft exports without a QR code remain available**, so printing is never blocked ([MEDIA-AND-EXPORT-ARCHITECTURE §4](MEDIA-AND-EXPORT-ARCHITECTURE.md)).
4. **Admin review queue** (admin app, TOTP 2FA):
   - shows the rendered version in every content language and all its photos, which are displayed from the private store and never downloaded;
   - a written checklist covers names and impersonation, abusive or unlawful wording, address precision for homes, photos of people, and children in photos;
   - the decision is **Approve** or **Reject** with a reason code and a note.
5. **Approve:**
   - `liveVersionId = pendingVersionId`, `status = PUBLISHED`;
   - the web variants are copied to the public store and the OG export is rendered and stored ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md));
   - the cache tags are invalidated;
   - the creator is emailed the share link; `admin.approve` is audited.
6. **Reject:**
   - the version never goes live, and `reviewState = REJECTED` with the reason shown to the creator;
   - the creator edits and resubmits;
   - rejected versions follow normal version pruning, and their photos are never copied publicly;
   - `admin.reject` is audited.
7. **Suspected illegal content** (for example, possible child sexual abuse material):
   - the reviewer stops, does not download, copy or forward anything, marks the photos **HELD** and rejects the version without describing the content to the creator;
   - they escalate according to the counsel-approved procedure.

   That procedure, and any preservation or reporting duty, is **PENDING SPECIALIST VALIDATION** ⚖️. Nothing in this document is a legal conclusion.

**What guests see:**
- **First publish awaiting approval:** a neutral "This invitation isn't available yet" page, with no names, no OG image and `noindex`.
- **Republish awaiting approval:** the **previously approved version stays live** until the new one is approved.
- **Rejected:** the same neutral page if nothing was ever approved; otherwise the last approved version.

**Blocks Gate 5:** a counsel-reviewed reviewer procedure for suspected illegal content (**PENDING SPECIALIST VALIDATION**). If it is not ready, **the closed beta operates without photo uploads** (PO decision #19, decided 13 Dec 2026).

**After the beta:** whether approval continues, for example only for invitations with photos or by risk score, is **DEFERRED** to the Launch review. CSAM hash matching and counsel's advice remain preconditions for opening uploads more widely.

### 5.2 Reports and takedown after publication
- **Reports:** every guest page has a "Report" link, and reports land in the admin queue.
- **Takedown** (admin with 2FA, audited, target < 5 minutes):
  - the page shows a "removed" page (HTTP 410) at once (`updateTag`);
  - the public photo copies and the public OG image are deleted;
  - content is preserved in the private store with restricted access for 180 days, or longer if ordered ⚖️;
  - the owner is told the reason where lawful and can appeal by email to the grievance officer;
  - after the hold, the content is purged if the takedown stands.
- **Cached copies:** link-preview images already fetched by WhatsApp and copies already in a guest's browser cannot be recalled; a short public cache max-age limits the CDN side ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)).
- **Grievance officer** and response timelines under the IT Rules ⚖️; the appeal route is published in the terms.
- **Limits** (`limits.ts`) and firewall rate limits cap uploads, renders, OTP and report submissions.

## 6. Logging and incident response
- **Application logs:** no content or personal data; Sentry scrubbing on.
- **Platform logs:** drained to an India-region store and kept 180 days from the closed beta (D38) ⚖️. The drain and bucket are chosen in WP2; drain pricing 🔍.
- **Incident runbook:**
  - CERT-In reporting within 6 hours;
  - DPDP personal-data breach reporting within 72 hours ⚖️;
  - contacts, evidence preservation, customer notice templates.
- **Restore drill:** a Neon point-in-time restore is rehearsed before the beta (WP10).

## 7. Closed beta versus public launch
| Control | Closed beta (Gate 5) | Public launch (Launch review) |
|---|---|---|
| Invite-only allowlist | Required | Removed |
| Admin TOTP 2FA, audit log, takedown + legal hold | Required | Required |
| Report button, link allow-list, limits, firewall rate limits | Required | Required |
| Private upload quarantine and validation (2.2) | Required | Required |
| Admin approval before public availability (2.2) | Required for every invitation | DEFERRED to the Launch review |
| Counsel-reviewed procedure for suspected illegal content (2.2) ⚖️ | Required, otherwise photo uploads off (#19, decided) | Required |
| Guest-page CSP without `'unsafe-inline'` (2.2) | Required if S2 passes; otherwise the alternative the product owner approves | Required, or the PO-approved alternative with its recorded risk |
| India-region log retention (180 days) ⚖️ | Required | Required |
| Security review (2–3 days) | Required | — |
| External pen test | — | Required |
| Automated CSAM hash scanning ⚖️ | Not yet: replaced in the beta by approval before publication, the private quarantine and the reviewer procedure (counsel to confirm) | Required before uploads open beyond the closed beta |
| Bot protection on OTP | Firewall rate limits | Turnstile or Vercel bot protection 🔍 |
| DPDP readiness ⚖️ | Notice, consent records, deletion in place | Full obligations from 13 May 2027 |
| Google OAuth verification | Only if PO decision #14 chooses Google at beta | If Google sign-in is offered |

## 8. Legal items
All questions for counsel are tracked in the legal review register ([OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md)). The ones that most affect this document:
- storage limitation and the availability policy;
- other people's names in invitations;
- children's data, and CSAM handling, preservation and reporting (2.2);
- the reviewer procedure and the retention of HELD items (2.2);
- audit-log retention (2.2);
- erasure timing and backups;
- breach reporting;
- CERT-In logs;
- IT Rules takedown and preservation;
- residency (PO decision #2).

**Residency comparison for decision #2 (2.2; PENDING PRODUCT OWNER DECISION and PENDING SPECIALIST VALIDATION ⚖️).** Neither option is presented as legally required. That is counsel's question.

| Criterion | Neon Singapore (default) | Postgres hosted in India (e.g. a managed provider in Mumbai) |
|---|---|---|
| Latency from Vercel functions | Lowest with sin1 functions; measured in S4 | Lowest with bom1 functions; measured in S4 if chosen |
| Backup location | Neon-managed, in the same region (Singapore) 🔍 | Depends on provider; can be kept in India |
| Operations | Serverless: branching (used for CI and the restore drill), scale to zero, PITR built in | Usually a fixed instance: more maintenance; branching may not exist |
| Support | Neon plans | Varies by provider |
| Cost | Within [INFRASTRUCTURE-AND-COST-MODEL §3](INFRASTRUCTURE-AND-COST-MODEL.md) | Likely higher at small scale (no scale to zero) ⚠️ |
| Migration later | Possible with `pg_dump`; cost grows with data | — |

**Recommendation:** Neon Singapore, unless counsel advises India hosting. India-region log retention (D38) is kept either way.
