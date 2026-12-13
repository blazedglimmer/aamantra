# Security and privacy

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. Scope and posture
- **The MVP launches as an invite-only closed beta** of 30–50 families. That keeps the abuse surface small, but the controls that are cheap now and costly to retrofit are in place from day one:
  - admin 2FA;
  - an invite allowlist;
  - takedown with preservation;
  - India-region log retention;
  - deletion semantics that never orphan data.
- **Before public launch (G4):** automated CSAM scanning, an external pen test and bot protection.
- **Legal status:** every legal statement here is ⚖️ pending Indian counsel review; the questions are listed in [OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md).

**Decisions:**
- D11: authentication and admin 2FA;
- D15: privacy defaults;
- D21: minimal admin;
- D22: closed-beta abuse controls;
- D35: spend alerts without auto-pause;
- D37: deletion semantics;
- D38: India log retention.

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
- **Uploads:**
  - The token is scoped to a content type (JPEG/PNG/WebP; HEIC is re-encoded in the browser), ≤ 15 MB, and a per-celebration path prefix.
  - The server sniffs the bytes; `sharp` re-encodes and strips metadata.
  - Paths are random and unguessable; SVG is never accepted.
- **Internal render routes:** `/internal/render/*` requires an HMAC token that is short-lived and bound to a version. Responses are `noindex` and never cached publicly.
- **Family review link:** an HMAC token that includes `reviewTokenVersion`. Read-only, `noindex`, revocable.
- **Guest pages:**
  - Unlisted, with `noindex` and `X-Robots-Tag`; random slug suffix; address precision.
  - Only aggregate counting; no third-party scripts.
  - **CSP:** nonces would force dynamic rendering, so static pages use `script-src 'self' 'unsafe-inline'`, together with `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'` and tight `img-src`/`connect-src`. SRI hashing is experimental and to be revisited. The security reviewer confirms this setup.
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
- **Supply chain:** lockfile; dependency audit in CI.
- **Incidents:** a runbook with CERT-In (6 h) and DPDP (72 h) reporting steps ⚖️.

**Before public launch (G4):**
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
- **Guests:**
  - no accounts, no cookies for tracking, no third-party scripts;
  - the view counter stores daily aggregates only;
  - "unique" views are flagged by the guest's own browser, and no identifiers are stored.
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
- **Kept after deletion, with pseudonymous IDs:** AuditLog and ConsentRecord entries, for periods counsel sets ⚖️. Backups age out within Neon's restore window 🔍 ⚖️.

## 5. Abuse, takedown and grievances
- **Reports:** every guest page has a "Report" link, and reports land in the admin queue.
- **Takedown** (admin with 2FA, audited, target < 5 minutes):
  - the page shows "unavailable" at once;
  - content is preserved with restricted access for 180 days, or longer if ordered ⚖️;
  - the owner is told the reason where lawful;
  - after the hold, the content is purged if the takedown stands.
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
| Control | Closed beta (G3) | Public launch (G4) |
|---|---|---|
| Invite-only allowlist | Required | Removed |
| Admin TOTP 2FA, audit log, takedown + legal hold | Required | Required |
| Report button, link allow-list, limits, firewall rate limits | Required | Required |
| India-region log retention (180 days) ⚖️ | Required | Required |
| Security review (2–3 days) | Required | — |
| External pen test | — | Required |
| Automated CSAM hash scanning ⚖️ | Not yet (invite-only; counsel to confirm) | Required |
| Bot protection on OTP | Firewall rate limits | Turnstile or Vercel bot protection 🔍 |
| DPDP readiness ⚖️ | Notice, consent records, deletion in place | Full obligations from 13 May 2027 |
| Google OAuth verification | Only if PO decision #14 chooses Google at beta | If Google sign-in is offered |

## 8. Legal items
All questions for counsel are tracked in the legal review register ([OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md)). The ones that most affect this document:
- storage limitation and the availability policy;
- other people's names in invitations;
- children's data;
- erasure timing and backups;
- breach reporting;
- CERT-In logs;
- IT Rules takedown and preservation;
- residency (PO decision #2).
