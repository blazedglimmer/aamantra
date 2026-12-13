# Architecture decision records

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. How to read this document
- **§2, the decision register,** lists every architecture decision (D1–D38; D24 was merged into D20). For each it gives:
  - the reason and its priority;
  - the gate that validates it;
  - what was deferred, and the trigger that would bring it back.
- **"(2.1)"** marks rows corrected in the final consistency review.
- **§3, the ADRs,** record the decisions that shape the system, with context and consequences.
- **Status vocabulary:**
  - **Accepted**: approved in the plan, still to be validated at the gate named.
  - **Proposed: pending product owner**: needs a product-owner decision (see [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md)).
  - **⚖️**: also needs counsel.
  - **Superseded**: replaced by a later ADR, which is linked.
- **When a decision changes:** add a new ADR or update the status line, update the register row, and log it in [OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md). Never edit history silently.

## 2. Decision register

- **Priority:**
  - **P0:** decide or validate before product code.
  - **P1:** in the MVP.
  - **P2:** during the MVP if cheap.
  - **P3:** only when a measurable trigger fires ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)).
- **Gates:**
  - **G1:** PoC exit (W2).
  - **F:** foundations exit, with spikes S2–S4 and S8 (W5).
  - **G2:** creative direction (W6).
  - **WS:** walking skeleton, the full journey on a real phone (W7).
  - **G3:** closed-beta go/no-go.
  - **G4:** public-launch decision, from beta results.
- **"(2.1)"** marks a row corrected in the final consistency review (Revision 2.1, December 2026).

| ID | Final decision | Reason | Pri | Validation → gate | Deferred / trigger |
|---|---|---|---|---|---|
| D1 | One IDoc → web, PDF A5, PDF A4, PNG story 1080×1920, PNG portrait 1080×1350, OG 1200×630 | One source, every format; the number of presets drives design effort | P0 | PoC ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)); prototypes → G1, G2 | 5×7 card, per-event cards, square PNG, press PDF |
| D2 | Chromium renders all Indic PDF/PNG/OG; never Satori or react-pdf | HarfBuzz shaping; the alternatives break Indic text | P0 | PoC groups V, P, N, R, I → G1 | — |
| D3 | The PoC chooses the host: Vercel Function + `@sparticuz/chromium` (preferred, no new vendor), Browser Run, or a Playwright container (control). Exports render on request with a status row and a cache; the OG image renders inside publish, with a static fallback | Volumes are small; fewest vendors | P0 | PoC group O (p95, failures, cost) → G1 | The hosts not selected |
| D4 | Vercel Blob with direct client upload and a `finalizeUpload` step (`sharp`). No originals kept: a master ≤ 3600 px plus 3 WebP widths. Snapshots store asset IDs, never URLs | One vendor; Vercel delivery + Blob stay under $250/mo below ≈ 30–40K celebrations/yr. Flat Rate excludes media-majority traffic, so Blob is costed on-demand | P1 | Spike S3; A4 print of masters → F, G1 | R2 on its own media domain (trigger), AVIF, CSAM scanning |
| D5 | No native video; an optional YouTube/Vimeo facade is a "Could" | Largest per-view cost ([INFRASTRUCTURE-AND-COST-MODEL §8](INFRASTRUCTURE-AND-COST-MODEL.md)) | P3 | Beta demand → G4 | Stream, video uploads |
| D6 | (2.1) Static guest pages at the internal route `/i/[slug]` (`ensureStatic`, `use cache`, `cacheTag`, `updateTag`). A dedicated share domain maps `/{slug}` by host rewrite | Reliability and cost; no collisions with app routes | P0 | Spike S2 → F; walking skeleton → WS | Personal links |
| D7 | (2.1) 15 domain tables (plus Better Auth's CLI-generated tables: 4 core + `twoFactor`) with the FKs, triggers, CHECK constraints and delete rules in [DATABASE-DESIGN](DATABASE-DESIGN.md) | Future-ready where retrofitting is costly; no empty tables | P0 | Fixtures F1–F6 + constraint test suite → F | Deferred list in [DATABASE-DESIGN §2](DATABASE-DESIGN.md) |
| D8 | Section saves with a revision check; unsaved edits kept in `localStorage`; "reload latest" on conflict | One editor in MVP | P1 | Kill-tab and flaky-network tests → G3 | Offline queue, merge UI |
| D9 | Names-first flow; the pre-sign-in draft lives only in the browser | No anonymous accounts to manage | P1 | Sign-in drop-off → G4 | Anonymous sessions (trigger: > 25% drop-off) |
| D10 | Two designs from the winning direction (or one each from the top two) | Quality over quantity | P1 | Prototype study → G2 | Design 3+ |
| D11 | (2.1) Better Auth email OTP first, Google once verified; TOTP 2FA required for admin accounts | Lean sign-in; admins can take pages down | P1 | Spike S8; OTP deliverability → F, G3 | Phone/WhatsApp OTP |
| D12 | No workflow engine: status rows, idempotent handlers, a Cron sweeper and a purge job; `after()` only for best-effort work | Every job fits in one function call | P1 | Stuck-job rate < 0.5% → G4 | Workflow SDK (trigger) |
| D13 | No Redis | — | P3 | — | Upstash (trigger) |
| D14 | Neon Singapore by default; Postgres in Mumbai if residency is required ⚖️ | Residency is a PO/counsel call | P0 (PO) | Spike S4 (latency) → F | — |
| D15 | Privacy defaults: unlisted + noindex, random slug suffix, address precision, link allow-list, metadata stripped | Cheap, high value | P1 | Privacy checklist → G3 | — |
| D16 | Config limits checked at write time, plus `policyVersion` and a monthly cost review | Fair grandfathering without ledgers | P1 | Limit tests → G3 | Plans, grants, ledger (with payments) |
| D17 | (2.1) The canonical share URL is fixed before the first printed QR; QR codes and OG metadata encode it. The media domain is independent of it | Printed QR codes are permanent | P0 (PO) | Decision #1 → before WS | — |
| D18 | (2.1) Language levels: engine-validated mr/hi/gu/en; customer content en + mr at beta; builder UI en. Hindi and Gujarati open to customers only when their packs pass native review | Reviewed content is the moat; don't launch unreviewed languages | P1 | PoC (engine) → G1; Marathi review → G3 | Hindi/Gujarati content, Marathi UI |
| D19 | CSS/SVG motion only, no WebGL; motion rules come from the prototypes | Performance on low-end phones | P1 | Low-end Android test → G3 | — |
| D20 | A first-party aggregate view counter, plus PostHog's free tier for the builder funnel. Requests per view are monitored, not a KPI (absorbs former D24) | North Star with minimal tooling | P2 | → G3 | — |
| D21 | Minimal admin: lookup, unpublish/takedown, report queue; every action audited | — | P1 | Takedown < 5 min → G3 | Dashboards |
| D22 | (2.1) Invite-only closed beta (config allowlist) with a report button, takedown, link allow-list and limits. Automated CSAM scanning and an external pen test happen before public launch ⚖️ | Small abuse surface in an invite-only beta | P1 | Counsel → G3; public-launch checklist → G4 | Automated scanning, Web Risk |
| D23 | QR on PDFs plus QR downloads | The print ↔ digital bridge | P1 | Printed scan test (group R) → G1, G3 | — |
| D25 | A Membership table (OWNER only) and a signed, read-only family review link | Families review more than they co-edit | P1/P2 | Beta interviews → G4 | Co-editing |
| D26 | Prototype Akshar, Utsav Line and Mudra against a conventional control; decide on evidence | Avoids cliché | P0 | Study ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)) → G2 | — |
| D27 | (2.1) Availability policy: online for ≥ 3 years after the last event, then a free annual renewal; archive, deletion and takedown rules in [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) ⚖️ | Honest and bounded; never degraded by pricing | P1 | Counsel; comprehension test → G3 | Renewal flow (before the first expiry), static-HTML archive |
| D28 | No originals; a re-encoded master | Storage and EXIF risk | P1 | A4 print → G1 | — |
| D29 | No font subsetting at launch; 2 weights per script; per-script `unicode-range` | Effort vs benefit | P3 | Font bytes and LCP → G4 | hb-subset (trigger) |
| D30 | RSVP deferred; a creator-facing fake door in beta | Not part of the proposition | P3 | Fake-door rate → G4 | RSVP, guest list |
| D31 | No music | Licensing | P3 | Prototype signal → G2 | Music |
| D32 | Manual address plus a pasted Maps link | No API cost | P1 | Venue-step completion → G4 | Places autocomplete (trigger) |
| D33 | Seven modules and plain functions; no repository, DI or event bus | No premature abstraction | P0 | Code review → F | — |
| D34 | Typography goldens plus one snapshot per design surface in CI | The critical check without the full matrix | P1 | CI → G3 | Full matrix |
| D35 | Spend alerts with a webhook; Vercel's auto-pause switched off | A pause would take guest pages offline | P1 | Config check → G3, then quarterly | — |
| D36 | (2.1) Keepsake compaction (internal): final downloads are kept without expiry and print masters deleted; the page is unchanged | ≈ 70% less long-term storage | P3 | Storage > $150/mo | — |
| D37 | (2.1, new) Deletion semantics: soft delete → purge after 30 days (files first; slugs retired as hashes). Takedowns preserved for 180 days; legal hold ⚖️ | Consistent deletion; no orphaned files; no slug reuse | P1 | Purge tests on a Neon branch → G3 | — |
| D38 | (2.1, new) India-region log retention (180 days) from the closed beta ⚖️ | Cheap; avoids a possible compliance gap | P1 | Counsel → G3 | — |

## 3. Architecture decision records

### ADR-001 One source (IDoc) for all outputs
- **Status:** Accepted; validate at G1 and G2. **Register:** D1.
- **Context:** Families should enter their content once. Every format must agree: web page, PDFs, PNGs, link preview.
- **Decision:**
  - At publish, the celebration is assembled into an immutable, versioned invitation document (the IDoc).
  - Every output is rendered from it: web, PDF A5, PDF A4, PNG story (1080×1920), PNG portrait (1080×1350), OG (1200×630).
- **Consequences:**
  - Every section declares which surfaces it supports.
  - Each design is composed for screen and for paper.
  - Each extra preset adds design effort, so the set stays at six.
- **Revisit when:** demand appears for 5×7 cards, per-event cards, a square PNG or a press-grade PDF.

### ADR-002 Chromium renders all Indic PDF, PNG and OG output
- **Status:** Accepted; validate at G1. **Register:** D2.
- **Context:**
  - Devanagari and Gujarati need full OpenType shaping (conjuncts, reph, pre-base matras, `locl`).
  - `next/og` (Satori) bundles no HarfBuzz shaping engine.
  - `@react-pdf/renderer` mis-shapes Indic text.
- **Decision:**
  - All Indic PDF/PNG/OG output is rendered by headless Chromium from HTML/CSS compositions.
  - Satori and react-pdf are never used for Indic text. They are negative controls in the PoC.
- **Consequences:**
  - We need a Chromium host (ADR-003), functions with ≈ 3 GB memory, and determinism controls: pinned fonts, waiting for fonts and images.
- **Validation:** PoC groups V, P, N, R and I ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)).

### ADR-003 The rendering PoC chooses the Chromium host
- **Status:** Accepted; decided at G1. **Register:** D3.
- **Options:**
  - **A:** a Vercel Function with `@sparticuz/chromium`. Preferred, because it adds no vendor.
  - **B:** Cloudflare Browser Run.
  - **C:** a pinned Playwright container on Cloud Run, as the control.
- **Decision:**
  - Choose **A** if it passes groups V, P, N, R, I and O; otherwise **B**. **C** is kept for a future press PDF.
  - Exports render on request, with a status row and a cache.
  - The OG image renders during publish, with a static fallback.
- **Consequences:** rendering goes through `renderToPdf()` / `renderToImage()`, so the host can change without touching designs.
- **Revisit when:**
  - renders fail > 1% or p95 > 15 s for 2 weeks (move to B);
  - a press PDF with CMYK or bleed is needed (C).

### ADR-004 Media storage: Vercel Blob, no originals, asset IDs
- **Status:** Accepted; validate at F (spike S3) and G1 (A4 print of masters). **Register:** D4, D28.
- **Decision:**
  - Direct client upload to Vercel Blob, then a `finalizeUpload` step with `sharp`.
  - Keep a master ≤ 3600 px plus three WebP variants; never keep originals.
  - Snapshots store asset IDs, never URLs.
  - All storage access goes through a storage adapter.
- **Consequences:**
  - One vendor at launch.
  - Delivery is billed on-demand, because Flat Rate excludes media-majority traffic.
  - A clean path to R2 exists ([MEDIA-AND-EXPORT-ARCHITECTURE §8](MEDIA-AND-EXPORT-ARCHITECTURE.md)).
- **Revisit when:**
  - Vercel CDN + Blob costs exceed $250/month for 2 months (move to R2 on its own media domain);
  - AVIF becomes worthwhile;
  - CSAM scanning is required (before public launch ⚖️).

### ADR-005 Static guest pages at `/i/[slug]` with cache tags
- **Status:** Accepted; validate at F (spike S2) and WS. **Register:** D6.
- **Context:**
  - Guest pages carry almost all traffic and must never go down.
  - A root-level `/[slug]` route collides with app routes.
- **Decision:**
  - The guest page is `app/(public)/i/[slug]/page.tsx` with `ensureStatic = 'navigation'`.
  - Data uses `use cache` + `cacheLife('max')` + `cacheTag('inv:{id}', 'slug:{slug}')`.
  - Server Actions call `updateTag`; Cron and route handlers call `revalidateTag(tag, { expire: 0 })`.
  - A dedicated share domain, if chosen, maps `/{slug}` with a host-based rewrite.
- **Consequences:**
  - Guest views never touch the database.
  - No per-guest personalisation in the MVP.
  - The rewrite must stay CDN-cached (S2).
- **Revisit when:** personal links or RSVP ship.

### ADR-006 Domain model and integrity constraints
- **Status:** Accepted; validate at F. **Register:** D7, D25.
- **Decision:**
  - 15 domain tables, with Celebration (the editable source) separate from Invitation (the published projection).
  - Invitation versions are immutable.
  - A Membership table holds roles (OWNER only in the MVP).
  - Text is `LocalizedText` JSON.
  - Integrity is enforced in the database: FKs, same-celebration triggers, CHECK constraints and partial unique indexes ([DATABASE-DESIGN](DATABASE-DESIGN.md)).
- **Consequences:**
  - Some constraints live in SQL migrations that Prisma does not model, so CI checks drift and runs a constraint test suite.
- **Revisit when:** new aggregates arrive (guests, RSVP, payments). Each gets its own ADR.

### ADR-007 Autosave and concurrency
- **Status:** Accepted; validate at G3. **Register:** D8, D9.
- **Decision:**
  - Each section saves through a Server Action carrying the celebration's revision.
  - A conflict returns "reload latest". Unsaved edits are kept in `localStorage`.
  - Drafts started before sign-in live only in the browser.
- **Revisit when:**
  - co-editing ships, or > 1% of sessions see save failures (offline queue and merge);
  - sign-in drop-off > 25% (anonymous sessions).

### ADR-008 Authentication: email OTP, admin 2FA, invite-only beta
- **Status:** Accepted; validate at F (S8, S9) and G3. Google sign-in: "Proposed: pending product owner" (#14). **Register:** D11, D22.
- **Decision:**
  - Better Auth email OTP; Google once OAuth verification is done.
  - **TOTP 2FA mandatory for admins.**
  - An invite-only beta allowlist of HMACed emails held in config (no table).
  - No phone OTP yet: SMS needs DLT registration ⚖️.
- **Revisit when:** phone/WhatsApp OTP becomes possible, or sign-in drop-off is high.

### ADR-009 No workflow engine or Redis in the MVP
- **Status:** Accepted; validate at G4. **Register:** D12, D13.
- **Decision:**
  - Status rows, idempotent handlers, a Cron sweeper and a purge job.
  - `after()` only for best-effort work.
  - No Redis.
- **Revisit when:**
  - there are more than 3 multi-step job types, jobs routinely run longer than 60 s, fan-out is needed, or the stuck-job rate exceeds 0.5% (Vercel Workflow SDK);
  - hot counters exceed 50 writes/s or rate limits outgrow the firewall (Upstash).

### ADR-010 Database region and residency
- **Status:** Proposed: pending product owner (#2) ⚖️. **Register:** D14.
- **Proposed decision:** Neon in Singapore (Neon has no Mumbai region). If counsel or customers require Indian residency, use Postgres hosted in Mumbai.
- **Validation:** spike S4 (latency from Vercel functions) at F.

### ADR-011 Privacy defaults
- **Status:** Accepted; validate at G3. **Register:** D15.
- **Decision:**
  - Unlisted + `noindex` pages; random slug suffixes; address precision with homes defaulting to area.
  - A link allow-list; metadata stripped from photos.
  - No guest tracking beyond aggregate counts ([SECURITY-AND-PRIVACY §3](SECURITY-AND-PRIVACY.md)).

### ADR-012 Limits and policy versioning
- **Status:** Accepted; validate at G3. **Register:** D16.
- **Decision:**
  - Limits live in `limits.ts` and are checked at write time.
  - Each celebration stores the `policyVersion` in force at creation; later policies apply only if they are more generous.
  - No plans, entitlements or usage ledger before payments.
- **Revisit when:** payments launch.

### ADR-013 Availability policy: minimum availability + free annual renewal (updated in 2.1)
- **Status:** Proposed: pending product owner (#4) ⚖️. **Register:** D27.
- **Context:** "Hosting forever" was an unbounded promise in cost, in maintenance and under storage-limitation law. "Kept as long as you want" contradicted removal after unanswered renewal notices.
- **Decision:**
  - At least 3 years online after the last event, then a free annual renewal.
  - Archive download at any time.
  - Owner and account deletion with a 30-day restore window.
  - Takedowns preserved for 180 days ⚖️.
  - At least 12 months' notice before any shutdown.
  - Full wording: [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md).
- **Consequences:**
  - The renewal flow must ship before the first expiry (≥ 3 years after the beta).
  - Storage grows over time, so keepsake compaction keeps its trigger.
- **Validation:** counsel review and a comprehension test with beta families (G3).

### ADR-014 Canonical share URL and QR permanence
- **Status:** Proposed: pending product owner (#1). **Register:** D17.
- **Context:** printed QR codes can never be changed.
- **Decision:**
  - The canonical share URL is fixed before the first printed QR.
  - QR codes and OG metadata encode it.
  - The media domain is independent of it.
- **Options:** (a) `aamantra.quenori.com/i/{slug}`; (b) a dedicated share domain serving `/{slug}`.
- **Needed by:** WS (W7).

### ADR-015 Creative direction chosen by evidence
- **Status:** Proposed: pending product owner (#5) for the shortlist and designer budget; decided at G2. **Register:** D10, D26.
- **Decision:**
  - Prototype Akshar, Utsav Line and Mudra against a conventional control with English and Marathi families.
  - The pre-agreed decision rule picks the lead ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)).
  - The MVP ships two designs from the result.
  - The choice is recorded as a new ADR at G2.

### ADR-016 Module boundaries
- **Status:** Accepted; validate at F (code review). **Register:** D33.
- **Decision:**
  - Seven modules (auth, celebrations, content, rendering, media, publishing, admin) plus `lib/`.
  - Each exposes `index.ts` and imports `server-only`.
  - Prisma is called directly inside module functions.
  - No repository layer, DI container or event bus.
  - A lint rule forbids deep cross-module imports.

### ADR-017 Spend controls without auto-pause
- **Status:** Accepted; validate at G3, then quarterly. **Register:** D35.
- **Context:** when a budget is reached, Vercel Spend Management pauses production deployments by default, which would take every guest page offline.
- **Decision:**
  - Spend management set to alerts only, plus a webhook at 50/80/100% of the budget (PO decision #13).
  - Each vendor's own usage alerts.
  - A monthly cost review.

### ADR-018 Infrastructure is added only on measurable triggers
- **Status:** Accepted; reviewed monthly. **Register:** class 3 components in the infrastructure classification ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)).
- **Decision:** components such as R2, Browser Run, the Workflow SDK, Redis, Stream, font subsetting, Places autocomplete and usage ledgers are added only when their trigger fires ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)). Each addition gets a short ADR.

### ADR-019 Language support levels (new in 2.1)
- **Status:** Accepted. Beta customer languages: "Proposed: pending product owner" (#3, proposed English + Marathi). **Register:** D18.
- **Decision:**
  - **L1 (engine-validated):** Marathi, Hindi, Gujarati, English.
  - **L2 (customer content):** English and Marathi at beta.
  - **L3 (builder UI):** English.
  - A language reaches customers only after its pack and wording pass review by 2 native reviewers, both designs pass text fit, print samples are reviewed and CI goldens exist (≈ 2 engineer-weeks plus review ⚠️).
- **Consequences:** the `Locale` enum holds all four; which ones customers see is a config flag, so releasing a language needs no migration.

### ADR-020 Deletion, purge and slug-tombstone semantics (new in 2.1)
- **Status:** Accepted; validate at G3 (purge tests on a Neon branch). Retention periods ⚖️. **Register:** D37 (and D38 for logs).
- **Decision:**
  - **Soft delete:** the page goes offline at once; restore within 30 days.
  - **Purge:** export files, then export rows, then media files, then media rows; then retire slugs; then delete the celebration.
  - **Files are protected:** rows that own files use RESTRICT, so the database refuses to orphan files.
  - **Retired slugs** keep only an HMAC and are never deleted or reissued.
  - **Takedowns** are preserved under legal hold (180 days or as ordered ⚖️).
  - **Account deletion** purges owned celebrations, then memberships, then the user.
  - **Records that must survive** (AuditLog, ConsentRecord) keep pseudonymous IDs.
- **Consequences:** deletion is consistent everywhere ([DATABASE-DESIGN §7](DATABASE-DESIGN.md)) and is tested in CI.
