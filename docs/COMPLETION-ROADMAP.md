# Completion roadmap

Written 19 Dec 2026, from [PRODUCT-TRACEABILITY.md](PRODUCT-TRACEABILITY.md). Every item names its
traceability ID.

**Status: Gate 1 is OPEN and P3 is FAIL.** Nothing here has been deployed or provisioned, and
nothing has been pushed.

Markers: ⚖️ = counsel needed; **PO** = product owner decision.

## A. Engineering work (can be done locally, no outside dependency)

| # | Item | IDs | Priority | Size |
|---|---|---|---|---|
| A1 | Browser tests that click through the UI for: the new-celebration form, submit, admin Approve, PNG download, edit and republish, unpublish and delete | workflow steps 3, 10, 11, 16, 18, 19 | P1 | M |
| A2 | Test the local-backup restore offer (a save that fails, then a reload) | BLD-3 | P1 | S |
| A3 | Side-by-side bilingual check view on the review step | BLD-8 | P2 | M |
| A4 | Two-phase archive export (D46); measure streaming at 150 MB | DAT-1 | P2 | M |
| A5 | Assert the portrait PNG preset (size, determinism) | OUT-2 | P2 | S |
| A6 | Move UI strings out of components before any UI translation | L10N-1 | P3 | L |
| A7 | Blurhash placeholders, once a design uses them | MED-5 | P3 | S |
| A8 | Optional: preload the shared Devanagari face on the landing page, to avoid Chrome's occasional duplicate download | PERF-1 | P3 | S |
| A9 | Patrika: corner marks repeat only on the last printed page (design note for Gate 2) | DSG-2 | P3 | S |
| A10 | Update Prisma when it drops the vulnerable `effect` version (CLI only, not shipped) | SECURITY-AUDIT #5 | P2 | S |

## B. External integration (needs accounts, money or deployment, so not started)

These are not started because the brief forbids provisioning and spending. Each one needs your
authorisation.

| # | Item | IDs | What it needs |
|---|---|---|---|
| B1 | Hosting project; cron schedule live (`vercel.json` is declared); India region | OPS-2 | Hosting account, region choice |
| B2 | Private and public Blob stores; exercise the real upload adapter | MED-1 | Storage provisioning |
| B3 | Real email through Resend: sender domain, DNS records | EML-3, ACC-2 | Account and domain, **plus your explicit authorisation to send** |
| B4 | Error tracking: connect a DSN (the transport and scrubbing are tested against a local stub) | OPS-1 | Sentry project |
| B5 | Log drain kept in India for 180 days ⚖️ | OPS-3 | Provider and counsel |
| B6 | Spend alerts and caps | OPS-4 | Hosting account |
| B7 | Bot protection on OTP (for example Turnstile) before public launch | SEC-9 | Account |
| B8 | Edge firewall rules in addition to the app's shared limiter | SEC-4 | Hosting |
| B9 | Re-run of the Gate 1 measurements on the cloud hosts (bom1) | Gate 1 M3, P | Deployment |
| B10 | Share domain DNS and redirects, after decision #1 | OUT-3 | **PO #1** |

## C. Human validation (automated tests cannot replace these)

| # | Activity | IDs | State |
|---|---|---|---|
| C1 | Physical print validation: 2 shops and 1 home printer, frozen files | PRT-2, P3 | **Approved 14 Dec 2026, not started.** Needs the city and a sending channel; quotes come first, within ₹60,000 |
| C2 | Marathi native-speaker review: content, time phrasing, subset output, seal key text | CNT-4, L10N-2, PERF-1, DSG-2 | Not started |
| C3 | Hindi and Gujarati engine-level review | L10N-2 | Not started |
| C4 | Designer sign-off and the Gate 2 study (A, C, D = Mudra, G = Patrika control) | DSG-2, GST-3 | Not started |
| C5 | Devices: entry-level Android LCP, HEIC conversion, native share, WhatsApp preview | PERF-2, MED-4, SHR-1, OUT-2 | Not started |
| C6 | PDF viewer compatibility | PRT-2 | Not started |
| C7 | Hosting validation (after B1) | OPS-* | Not started |
| C8 | Independent security review or penetration test | SEC-8 | Not started; the internal audit is not a substitute |
| C9 | Assistive technology: TalkBack and VoiceOver with Devanagari, 200 % zoom, keyboard-only walk-through | A11Y-1 | Not started; automated axe checks pass |
| C10 | Counsel ⚖️: terms and privacy texts, reviewer procedure (gates photo uploads), log retention, audit-log retention, inactive drafts (#21) | ACC-4, ADM-1, OPS-3, OPS-5 | Depends on #11 (counsel engagement) |

## D. Product decisions (see [PRODUCT-DECISION-BRIEF.md](PRODUCT-DECISION-BRIEF.md))

| # | Decision | Blocks |
|---|---|---|
| D-1 | **#1** canonical share domain | QR URLs in published exports, share links, B10 |
| D-2 | **#19** photo uploads: the planning docs record it as decided 13 Dec 2026, the brief lists it as open. Please confirm which applies | MED-9, workflow step 5 |
| D-3 | **#20** final two beta designs (at Gate 2, after C4) | DSG-3 |
| D-4 | Accept the revised font budget for Marathi pages (340 KB), or pick an option in FONT-BUDGET.md | PERF-1 |
| D-5 | How to resolve P3, after the print evidence (C1) | PRT-1, Gate 1 |
| D-6 | Event time zone: keep IST, or tie times to the venue | CNT-6 |
| D-7 | Still open from earlier: #10 RSVP fake door, #14 Google sign-in, #17 watermark, #11 counsel | BETA-1, ACC-3, OUT-4, C10 |

## Deployment prerequisites (in order)

1. **Decisions:** #1 (domain) and the #19 confirmation; then counsel engaged (#11) for the ⚖️ items.
2. **Accounts, authorised and budgeted by you:**
   - hosting (B1);
   - storage (B2);
   - email (B3);
   - error tracking (B4);
   - log drain (B5);
   - spend caps (B6).
3. **Secrets in the host's environment, never in git.** The full list is in `.env.example`:
   - `DATABASE_URL`
   - `BETTER_AUTH_SECRET`
   - the separate keys: `SLUG_PEPPER`, `REVIEW_LINK_KEY`, `RENDER_TOKEN_KEY`, `ADMIN_STEPUP_KEY`
   - `CRON_SECRET`
   - `BETA_ALLOWLIST_KEY` and `BETA_ALLOWLIST_HMACS`
   - the Blob tokens
   - `RESEND_API_KEY`
   - `SENTRY_DSN`
   - `SHARE_BASE_URL`
4. **Database:** run the migrations, then apply `prisma/sql/grants.sql` with separate roles (D49).
5. **Gate 1:** re-run on the cloud hosts (B9); the physical print results (C1); your P3 decision
   (D-5).
6. **Pushing:** the local push safeguard (`docs/GIT-PUSH-SAFEGUARD.md`) must be lifted deliberately
   by you before any push.
