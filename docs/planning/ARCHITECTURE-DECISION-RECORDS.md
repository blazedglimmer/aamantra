# Architecture decision records

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted; D53 accepted 14 Dec 2026 from Gate 1 PoC evidence; D54 single-branch delivery decided by the PO 14 Dec 2026, design pending Gate 3 validation; other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. How to read this document
- **§2, the decision register,** lists every architecture decision (D1–D54; D24 was merged into D20). For each it gives:
  - its status;
  - the reason and its priority;
  - the gate that validates it;
  - what was deferred, and the trigger that would bring it back.
- **"(2.1)"** marks rows corrected in the final consistency review. **"(2.2)"** marks rows added or refined in Revision 2.2.
- **§3, the ADRs,** record the decisions that shape the system, with context and consequences.
- **Status vocabulary** (the same in every document; [README](README.md#conventions)):
  - **ACCEPTED**: approved by the product owner (Revision 2.1 approval, 13 Dec 2026). Still validated at the gate named.
  - **RECOMMENDED**: proposed in Revision 2.2 and **not yet approved**. It becomes ACCEPTED only when the product owner approves Revision 2.2 or decides the item separately.
  - **PENDING PRODUCT OWNER DECISION**: needs a product-owner decision ([OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md)).
  - **PENDING TECHNICAL VALIDATION**: depends on a spike or PoC result not yet obtained.
  - **PENDING SPECIALIST VALIDATION**: needs Indian counsel (⚖️) or the security reviewer.
  - **DEFERRED**: deliberately not decided now; the trigger or gate is named.
  - **Superseded**: replaced by a later decision, which is linked.
- **A row can carry two statuses.** For example, a mechanism can be ACCEPTED while a detail is PENDING TECHNICAL VALIDATION; each part is named.
- **When a decision changes:** add a new ADR or update the status line, update the register row, and log it in [OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md). Never edit history silently.

## 2. Decision register

- **Priority:**
  - **P0:** decide or validate before product code.
  - **P1:** in the MVP.
  - **P2:** during the MVP if cheap.
  - **P3:** only when a measurable trigger fires ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)).
- **Gates** ([MVP-SCOPE-AND-ROADMAP §14](MVP-SCOPE-AND-ROADMAP.md)):
  - **Gate 0:** product decisions (W0; decided 14 Dec 2026).
  - **Gate 1:** PoC exit, including guest-page tests M1–M4 (20 Jan 2027; baseline W2).
  - **Gate 3:** foundations exit, with spikes S2 (T5–T10), S3, S4 and S8 (12 Feb 2027; baseline W5).
  - **Gate 2:** creative direction (19 Feb 2027; baseline W6).
  - **Gate 4:** walking skeleton, the full journey on a real phone (26 Feb 2027; baseline W7).
  - **Gate 5:** closed-beta go/no-go (target 17–28 May 2027; committed by 30 Jun 2027).
  - Dates come from the approved calendar ([MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md)).
  - **Launch review:** public-launch decision, from beta results.
- **"(2.1)"** marks a row corrected in the final consistency review (Revision 2.1, December 2026).

| ID | Status | Final decision | Reason | Pri | Validation → gate | Deferred / trigger |
|---|---|---|---|---|---|---|
| D1 | ACCEPTED | One IDoc → web, PDF A5, PDF A4, PNG story 1080×1920, PNG portrait 1080×1350, OG 1200×630 | One source, every format; the number of presets drives design effort | P0 | PoC ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)); prototypes → Gate 1, Gate 2 | 5×7 card, per-event cards, square PNG, press PDF |
| D2 | ACCEPTED | Chromium renders all Indic PDF/PNG/OG; never Satori or react-pdf | HarfBuzz shaping in Chromium. The alternatives (Satori, react-pdf): **does not apply Marathi letterforms and misplaces some marks** (rationale wording updated by PO decision 14 Dec 2026 from PoC V3 evidence; previously "the alternatives break Indic text") | P0 | PoC groups V, P, N, R, I → Gate 1 | — |
| D3 | ACCEPTED; host PENDING TECHNICAL VALIDATION (Gate 1) | The PoC chooses the host: Vercel Function + `@sparticuz/chromium` (preferred, no new vendor), Browser Run, or a Playwright container (control). Exports render on request with a status row and a cache; the OG image renders inside publish, with a static fallback. (2.2) The renderer takes HTML, not a URL (D47); with D52, "publish" means admin approval | Volumes are small; fewest vendors | P0 | PoC group O (p95, failures, cost) → Gate 1 | The hosts not selected |
| D4 | ACCEPTED, refined by D51 (two stores) | Vercel Blob with direct client upload and a `finalizeUpload` step (`sharp`). No originals kept: a master ≤ 3600 px plus 3 WebP widths. Snapshots store asset IDs, never URLs | One vendor; Vercel delivery + Blob stay under $250/mo below ≈ 30–40K celebrations/yr. Flat Rate excludes media-majority traffic, so Blob is costed on-demand | P1 | Spike S3; A4 print of masters → Gate 3, Gate 1 | R2 on its own media domain (trigger), AVIF, CSAM scanning |
| D5 | ACCEPTED | No native video; an optional YouTube/Vimeo facade is a "Could" | Largest per-view cost ([INFRASTRUCTURE-AND-COST-MODEL §8](INFRASTRUCTURE-AND-COST-MODEL.md)) | P3 | Beta demand → Launch review | Stream, video uploads |
| D6 | ACCEPTED for the route and cache tags; page mechanism PENDING TECHNICAL VALIDATION (D40, S2) | (2.1) Static guest pages at the internal route `/i/[slug]` (`ensureStatic`, `use cache`, `cacheTag`, `updateTag`). A dedicated share domain maps `/{slug}` by host rewrite. (2.2) Recommended mechanism: a cached Route Handler serving our own HTML (D40); `page.tsx` with `ensureStatic` is one alternative, PO approval required | Reliability and cost; no collisions with app routes | P0 | S2 M1–M4 → Gate 1; T5–T10 → Gate 3; walking skeleton → Gate 4 | Personal links |
| D7 | ACCEPTED | (2.1) 15 domain tables (plus Better Auth's CLI-generated tables: 4 core + `twoFactor`) with the FKs, triggers, CHECK constraints and delete rules in [DATABASE-DESIGN](DATABASE-DESIGN.md) | Future-ready where retrofitting is costly; no empty tables | P0 | Fixtures F1–F6 + constraint test suite → Gate 3 | Deferred list in [DATABASE-DESIGN §2](DATABASE-DESIGN.md) |
| D8 | ACCEPTED | Section saves with a revision check; unsaved edits kept in `localStorage`; "reload latest" on conflict | One editor in MVP | P1 | Kill-tab and flaky-network tests → Gate 5 | Offline queue, merge UI |
| D9 | ACCEPTED, refined by D44 | Names-first flow; the pre-sign-in draft lives only in the browser | No anonymous accounts to manage | P1 | Sign-in drop-off → Launch review | Anonymous sessions (trigger: > 25% drop-off) |
| D10 | ACCEPTED, refined by D42 | Two designs from the winning direction (or one each from the top two) | Quality over quantity | P1 | Prototype study → Gate 2 | Design 3+ |
| D11 | ACCEPTED; Google sign-in PENDING PRODUCT OWNER DECISION (#14) | (2.1) Better Auth email OTP first, Google once verified; TOTP 2FA required for admin accounts | Lean sign-in; admins can take pages down | P1 | Spike S8; OTP deliverability → Gate 3, Gate 5 | Phone/WhatsApp OTP |
| D12 | ACCEPTED | No workflow engine: status rows, idempotent handlers, a Cron sweeper and a purge job; `after()` only for best-effort work | Every job fits in one function call | P1 | Stuck-job rate < 0.5% → Launch review | Workflow SDK (trigger) |
| D13 | ACCEPTED | No Redis | — | P3 | — | Upstash (trigger) |
| D14 | PENDING PRODUCT OWNER DECISION (#2); PENDING SPECIALIST VALIDATION ⚖️ | Neon Singapore by default; Postgres in Mumbai if residency is required ⚖️ | Residency is a PO/counsel call | P0 (PO) | Spike S4 (latency) → Gate 3 | — |
| D15 | ACCEPTED | Privacy defaults: unlisted + noindex, random slug suffix, address precision, link allow-list, metadata stripped | Cheap, high value | P1 | Privacy checklist → Gate 5 | — |
| D16 | ACCEPTED | Config limits checked at write time, plus `policyVersion` and a monthly cost review | Fair grandfathering without ledgers | P1 | Limit tests → Gate 5 | Plans, grants, ledger (with payments) |
| D17 | PENDING PRODUCT OWNER DECISION (#1) | (2.1) The canonical share URL is fixed before the first printed QR; QR codes and OG metadata encode it. The media domain is independent of it | Printed QR codes are permanent | P0 (PO) | Decision #1 → before Gate 4 | — |
| D18 | ACCEPTED; beta languages PENDING PRODUCT OWNER DECISION (#3) | (2.1) Language levels: engine-validated mr/hi/gu/en; customer content en + mr at beta; builder UI en. Hindi and Gujarati open to customers only when their packs pass native review | Reviewed content is the moat; don't launch unreviewed languages | P1 | PoC (engine) → Gate 1; Marathi review → Gate 5 | Hindi/Gujarati content, Marathi UI |
| D19 | ACCEPTED | CSS/SVG motion only, no WebGL; motion rules come from the prototypes | Performance on low-end phones | P1 | Low-end Android test → Gate 5 | — |
| D20 | ACCEPTED, refined by D43 | A first-party aggregate view counter, plus PostHog's free tier for the builder funnel. Requests per view are monitored, not a KPI (absorbs former D24) | North Star with minimal tooling | P2 | → Gate 5 | — |
| D21 | ACCEPTED | Minimal admin: lookup, unpublish/takedown, report queue; every action audited | — | P1 | Takedown < 5 min → Gate 5 | Dashboards |
| D22 | ACCEPTED, refined by D41 and D52 | (2.1) Invite-only closed beta (config allowlist) with a report button, takedown, link allow-list and limits. Automated CSAM scanning and an external pen test happen before public launch ⚖️. (2.2) An allowlisted creator does not remove upload risk; the beta adds the upload policy (D41), private quarantine (D51) and approval before publication (D52) | Small abuse surface in an invite-only beta | P1 | Counsel → Gate 5; public-launch checklist → Launch review | Automated scanning, Web Risk |
| D23 | ACCEPTED | QR on PDFs plus QR downloads | The print ↔ digital bridge | P1 | Printed scan test (group R) → Gate 1, Gate 5 | — |
| D25 | ACCEPTED | A Membership table (OWNER only) and a signed, read-only family review link | Families review more than they co-edit | P1/P2 | Beta interviews → Launch review | Co-editing |
| D26 | ACCEPTED | Prototype Akshar, Utsav Line and Mudra against a conventional control; decide on evidence | Avoids cliché | P0 | Study ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)) → Gate 2 | — |
| D27 | PENDING PRODUCT OWNER DECISION (#4); PENDING SPECIALIST VALIDATION ⚖️ | (2.1) Availability policy: online for ≥ 3 years after the last event, then a free annual renewal; archive, deletion and takedown rules in [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) ⚖️ | Honest and bounded; never degraded by pricing | P1 | Counsel; comprehension test → Gate 5 | Renewal flow (before the first expiry), static-HTML archive |
| D28 | ACCEPTED | No originals; a re-encoded master | Storage and EXIF risk | P1 | A4 print → Gate 1 | — |
| D29 | ACCEPTED | No font subsetting at launch; 2 weights per script; per-script `unicode-range` | Effort vs benefit | P3 | Font bytes and LCP → Launch review | hb-subset (trigger) |
| D30 | ACCEPTED | RSVP deferred; a creator-facing fake door in beta | Not part of the proposition | P3 | Fake-door rate → Launch review | RSVP, guest list |
| D31 | ACCEPTED | No music | Licensing | P3 | Prototype signal → Gate 2 | Music |
| D32 | ACCEPTED | Manual address plus a pasted Maps link | No API cost | P1 | Venue-step completion → Launch review | Places autocomplete (trigger) |
| D33 | ACCEPTED | Seven modules and plain functions; no repository, DI or event bus | No premature abstraction | P0 | Code review → Gate 3 | — |
| D34 | ACCEPTED | Typography goldens plus one snapshot per design surface in CI | The critical check without the full matrix | P1 | CI → Gate 5 | Full matrix |
| D35 | ACCEPTED | Spend alerts with a webhook; Vercel's auto-pause switched off | A pause would take guest pages offline | P1 | Config check → Gate 5, then quarterly | — |
| D36 | ACCEPTED | (2.1) Keepsake compaction (internal): final downloads are kept without expiry and print masters deleted; the page is unchanged | ≈ 70% less long-term storage | P3 | Storage > $150/mo | — |
| D37 | ACCEPTED; retention periods PENDING SPECIALIST VALIDATION ⚖️ | (2.1, new) Deletion semantics: soft delete → purge after 30 days (files first; slugs retired as hashes). Takedowns preserved for 180 days; legal hold ⚖️ | Consistent deletion; no orphaned files; no slug reuse | P1 | Purge tests on a Neon branch → Gate 5 | — |
| D38 | ACCEPTED; PENDING SPECIALIST VALIDATION ⚖️ | (2.1, new) India-region log retention (180 days) from the closed beta ⚖️ | Cheap; avoids a possible compliance gap | P1 | Counsel → Gate 5 | — |
| D39 | RECOMMENDED; authorised for PoC testing only (14 Dec 2026), decided at the Gate 1 review; watermark/monetisation PENDING PRODUCT OWNER DECISION (#17) | (2.2) **Draft exports:** PDF/PNG of an unpublished draft, rendered from HTML built server-side and streamed straight to the owner. No public URL, no stored file, no QR, no watermark (recommended); rate-limited and audited. Supersedes "exports require a published version" (former PO decision #16) | Families print before or without publishing; nothing to clean up | P1 | PoC group D → Gate 1; draft-export journey → Gate 4 | Watermark or paid tier (only by #17) |
| D40 | RECOMMENDED; authorised for PoC testing only (14 Dec 2026), provisional decision at Gate 1, final after Gate 3 and the security review; PENDING TECHNICAL VALIDATION (S2 M1–M4, T5–T10); PENDING SPECIALIST VALIDATION (security reviewer) | (2.2) **Guest-page CSP:** guest HTML is rendered by us (the Aamantra HTML builder, D53; `renderToStaticMarkup` until 14 Dec 2026) and served by a cached Route Handler at `/i/[slug]`, with no inline script or style and a strict CSP (`script-src 'self'`). The creator and admin apps use nonce + `'strict-dynamic'`. `'unsafe-inline'` is one alternative, only with PO approval ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)) | App Router static pages require inline scripts; nonces would make guest pages dynamic | P0 | M1–M4 → Gate 1; T5–T10 → Gate 3; security review → Gate 5 | SRI (experimental), once stable |
| D41 | RECOMMENDED; PENDING TECHNICAL VALIDATION (S3) | (2.2) **Upload policy:** JPEG/PNG/WebP only, checked by magic bytes. ≤ 15 MB, ≤ 12,000 px per side, ≤ 40 MP decoded. No SVG, GIF/animation, PDF or server-side HEIC. Always re-encoded, metadata stripped. 30 photos per celebration, plus a rate limit. REJECTED and HELD states | Decompression bombs, polyglots, metadata leaks | P0 | S3 (extended) → Gate 3 | CSAM hash matching before uploads open beyond the beta ⚖️ |
| D42 | **ACCEPTED 14 Dec 2026** (the definition); the final pair is PENDING PRODUCT OWNER DECISION (#20, Gate 2) | (2.2) **Two MVP design experiences** differing in the lead element (names vs time/place) and page structure; Mudra prototyped also as a shared identity element; weighted criteria ([UX-AND-DESIGN-DIRECTION §4.1, §5](UX-AND-DESIGN-DIRECTION.md)) | Clarifies D10 so Gate 2 has a decidable rule | P1 | Study → Gate 2 | Design 3+ |
| D43 | RECOMMENDED | (2.2) **Views:** page views per load; "approximate sessions" flagged in `sessionStorage` (never persistent, never sent as an ID); aggregate share/download counts; known bots filtered. True unique visitors are not measured | Honest metric without tracking guests | P2 | → Gate 5 | — |
| D44 | RECOMMENDED | (2.2) **Draft handoff:** pre-sign-in drafts are local only ("Saved on this device only"). Sign-in at the first upload, export, publish or "save to my account". One-time idempotent import via `Celebration.clientDraftId`; always a new celebration, never a merge | Refines D9 without anonymous accounts | P1 | Kill-tab and sign-in tests → Gate 5 | Anonymous sessions (D9 trigger) |
| D45 | RECOMMENDED | (2.2) **Bilingual authoring:** 1 or 2 content languages plus a primary; separate fields per language; names, celebration label, event and venue names are required in each chosen language; no machine translation, no silent mixing ([PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md)) | Families write each language themselves | P1 | Builder tests; Marathi review → Gate 5 | Transliteration suggestions |
| D46 | RECOMMENDED; limits PENDING TECHNICAL VALIDATION (WP10) | (2.2) **Archive in two phases:** "prepare" renders missing exports with status rows; "download" streams a ZIP (STORE) from stored objects through an owner-checked route. No stored ZIP, no signed URL | ≈ 120–150 MB worst case fits a streamed response | P1 | Load test → Gate 5 | Background worker + stored ZIP (> 500 MB or > 2% failures) |
| D47 | RECOMMENDED; authorised for PoC testing only (14 Dec 2026), decided at the Gate 1 review; JS-off renderer PENDING TECHNICAL VALIDATION | (2.2) **Renderer input and isolation:** Chromium receives HTML (`page.setContent()` or a Browser Run `html` body), not a URL. Request interception allows only our asset origin and fulfils images from the private store. No cookies or credentials; JS disabled if the PoC allows. `/internal/render` becomes dev-only | One engine for draft and published exports; no token-gated render routes | P0 | PoC group D → Gate 1 | — |
| D48 | RECOMMENDED | (2.2) **Review link:** stateless signed link with 30-day expiry, renewable by the owner; `reviewTokenVersion` revokes all links | Bounded exposure of unpublished drafts | P1 | Expiry and revocation tests → Gate 5 | — |
| D49 | RECOMMENDED | (2.2) **DB role privileges:** `aamantra_migrate` owns the schema; `aamantra_app` has no UPDATE/TRUNCATE on InvitationVersion and no DELETE on Slug or AuditLog; optional `aamantra_retention` for purge jobs; a TRUNCATE statement trigger ([DATABASE-DESIGN §6](DATABASE-DESIGN.md)) | Immutability that doesn't depend on a trigger alone | P0 | Privilege tests → Gate 3 | — |
| D50 | RECOMMENDED | (2.2) **Restore replay:** a PITR restore replays recorded purges and deletions from the AuditLog before it goes live | Deleted data must not come back | P1 | Restore drill → Gate 5 | — |
| D51 | RECOMMENDED; PENDING TECHNICAL VALIDATION (S3: max-size token option, delete-to-404 latency) | (2.2) **Two-store quarantine:** `media-private` (private Blob, verified GA on 13 Dec 2026) holds raw uploads, masters and all variants; `media-public` holds only web variants of approved versions, copied on approval. Private media is served through our own authenticated route ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)) | Unvalidated or unapproved files are never public | P0 | S3 (extended) → Gate 3 | S3/R2 private bucket if Blob fails the spike |
| D52 | RECOMMENDED; checklist and SLA wording PENDING PRODUCT OWNER DECISION (#18); reviewer procedure PENDING SPECIALIST VALIDATION ⚖️ | (2.2) **Controlled publication in the closed beta:** every publish and republish needs admin approval before it is public (`PUBLICATION_REQUIRES_APPROVAL`). The previously approved version stays live during a republish review ([SECURITY-AND-PRIVACY §5.1](SECURITY-AND-PRIVACY.md)) | Text and photos can both harm; review is practical at beta volume | P0 | Approval queue live → Gate 5 | Approval after the beta: DEFERRED to the Launch review |
| D53 | **ACCEPTED 14 Dec 2026** (PO, from Gate 1 PoC evidence); host-A re-run PENDING TECHNICAL VALIDATION (cloud) | (Gate 1) **Composition renderer:** server-safe compositions are rendered to HTML by Aamantra's own framework-independent element builder (`h()`), with explicit escaping, a URL allowlist and refusal of `on*`, `style`, `<script>` and `<style>`. Used for the guest page, print composition, host-A renderer route and builder preview. No `react-dom/server` in Route Handlers; no hidden imports or bundler workarounds; React is a test oracle only (ADR-024) | Next.js 16.5.1 refuses `react-dom/server` in a Route Handler (M1); a `page.tsx` fails M2 (inline RSC scripts) | P0 | S2 M1–M4 → Gate 1 (local pass; host A pending) | React's renderer, if a future Next.js supports it in Route Handlers (trigger) |
| D54 | **ACCEPTED 14 Dec 2026** (PO): one Git branch, `main`, and an isolated staging environment. Mechanism (build-once vs rebuild, protected promotion workflow) PENDING TECHNICAL VALIDATION | (Gate 1) **Single-branch delivery:** every commit on `main` passes CI and deploys to an isolated staging environment (own Vercel project, Neon project, Blob stores and secrets; synthetic data only). Production deploys only by promoting a verified `main` SHA after explicit PO approval. No feature, development, staging, release or hotfix branches; no per-PR previews | PO policy: one branch. Keeps production under explicit control while every change is tested on a production-like environment | P1 | Gate 3 (CI, staging deploy and a promotion dry-run that stops before production) | Per-PR preview environments (superseded); revisit only if the PO changes the branch policy |

## 3. Architecture decision records

### ADR-001 One source (IDoc) for all outputs
- **Status:** ACCEPTED; validate at Gate 1 and Gate 2. **Register:** D1.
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
- **Status:** ACCEPTED; validate at Gate 1. **Register:** D2.
- **Context:**
  - Devanagari and Gujarati need full OpenType shaping (conjuncts, reph, pre-base matras, `locl`).
  - `next/og` (Satori) bundles no HarfBuzz shaping engine.
  - `@react-pdf/renderer` mis-shapes Indic text.
  - **PoC evidence (V3, 14 Dec 2026):** both alternatives do not apply Marathi letterforms and misplace some marks. Neither passes the Marathi language to its shaper, so Marathi is drawn with Hindi letterforms; Satori also misplaces stacked marks. Chromium is correct when `lang="mr"` is set.
- **Decision:**
  - All Indic PDF/PNG/OG output is rendered by headless Chromium from HTML/CSS compositions.
  - Satori and react-pdf are never used for Indic text. They are negative controls in the PoC.
- **Consequences:**
  - We need a Chromium host (ADR-003), functions with ≈ 3 GB memory, and determinism controls: pinned fonts, waiting for fonts and images.
- **Validation:** PoC groups V, P, N, R and I ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)).

### ADR-003 The rendering PoC chooses the Chromium host
- **Status:** ACCEPTED; decided at Gate 1. **Register:** D3.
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

### ADR-004 Media storage: Vercel Blob, no originals, asset IDs (updated in 2.2)
- **Status:** ACCEPTED; validate at Gate 3 (spike S3) and Gate 1 (A4 print of masters). The two-store change is **RECOMMENDED** (D51, ADR-023). **Register:** D4, D28, D51.
- **Decision:**
  - Direct client upload to Vercel Blob, then a `finalizeUpload` step with `sharp`.
  - (2.2) Uploads go to a **private** store; only approved web variants are copied to a public store (ADR-023).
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
- **Status:** ACCEPTED for the route, the cache tags and the invalidation rules. (2.2) The `page.tsx` mechanism below is now **one documented alternative** if spike S2 fails a must-pass test; it is not adopted without the product owner's approval (condition 4). The recommended mechanism is ADR-022. Validate at Gate 1 (M1–M4), Gate 3 (T5–T10) and Gate 4. **Register:** D6, D40.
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
- **Status:** ACCEPTED; validate at Gate 3. **Register:** D7, D25.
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
- **Status:** ACCEPTED; validate at Gate 5. **Register:** D8, D9.
- **Decision:**
  - Each section saves through a Server Action carrying the celebration's revision.
  - A conflict returns "reload latest". Unsaved edits are kept in `localStorage`.
  - Drafts started before sign-in live only in the browser. (2.2) Handoff at sign-in: a one-time, idempotent import keyed by `clientDraftId` (D44, RECOMMENDED).
- **Revisit when:**
  - co-editing ships, or > 1% of sessions see save failures (offline queue and merge);
  - sign-in drop-off > 25% (anonymous sessions).

### ADR-008 Authentication: email OTP, admin 2FA, invite-only beta
- **Status:** ACCEPTED; validate at Gate 3 (S8, S9) and Gate 5. Google sign-in: **PENDING PRODUCT OWNER DECISION** (#14). **Register:** D11, D22.
- **Decision:**
  - Better Auth email OTP; Google once OAuth verification is done.
  - **TOTP 2FA mandatory for admins.**
  - An invite-only beta allowlist of HMACed emails held in config (no table).
  - No phone OTP yet: SMS needs DLT registration ⚖️.
- **Revisit when:** phone/WhatsApp OTP becomes possible, or sign-in drop-off is high.

### ADR-009 No workflow engine or Redis in the MVP
- **Status:** ACCEPTED; validate at Launch review. **Register:** D12, D13.
- **Decision:**
  - Status rows, idempotent handlers, a Cron sweeper and a purge job.
  - `after()` only for best-effort work.
  - No Redis.
- **Revisit when:**
  - there are more than 3 multi-step job types, jobs routinely run longer than 60 s, fan-out is needed, or the stuck-job rate exceeds 0.5% (Vercel Workflow SDK);
  - hot counters exceed 50 writes/s or rate limits outgrow the firewall (Upstash).

### ADR-010 Database region and residency
- **Status:** PENDING PRODUCT OWNER DECISION (#2) ⚖️. **Register:** D14.
- **Recommended decision:** Neon in Singapore (Neon has no Mumbai region). If counsel or customers require Indian residency, use Postgres hosted in Mumbai.
- **Validation:** spike S4 (latency from Vercel functions) at Gate 3.

### ADR-011 Privacy defaults
- **Status:** ACCEPTED; validate at Gate 5. **Register:** D15.
- **Decision:**
  - Unlisted + `noindex` pages; random slug suffixes; address precision with homes defaulting to area.
  - A link allow-list; metadata stripped from photos.
  - No guest tracking beyond aggregate counts ([SECURITY-AND-PRIVACY §3](SECURITY-AND-PRIVACY.md)).

### ADR-012 Limits and policy versioning
- **Status:** ACCEPTED; validate at Gate 5. **Register:** D16.
- **Decision:**
  - Limits live in `limits.ts` and are checked at write time.
  - Each celebration stores the `policyVersion` in force at creation; later policies apply only if they are more generous.
  - No plans, entitlements or usage ledger before payments.
- **Revisit when:** payments launch.

### ADR-013 Availability policy: minimum availability + free annual renewal (updated in 2.1)
- **Status:** PENDING PRODUCT OWNER DECISION (#4) ⚖️. **Register:** D27.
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
- **Validation:** counsel review and a comprehension test with beta families (Gate 5).

### ADR-014 Canonical share URL and QR permanence
- **Status:** PENDING PRODUCT OWNER DECISION (#1). **Register:** D17.
- **Context:** printed QR codes can never be changed.
- **Decision:**
  - The canonical share URL is fixed before the first printed QR.
  - QR codes and OG metadata encode it.
  - The media domain is independent of it.
- **Options:** (a) `aamantra.quenori.com/i/{slug}`; (b) a dedicated share domain serving `/{slug}`.
- **Needed by:** Gate 4 (26 Feb 2027; baseline W7).

### ADR-015 Creative direction chosen by evidence
- **Status:** shortlist and designer budget **DECIDED 14 Dec 2026** (#5: prototype A, C, D, G; designer SOW 1 + SOW 2 option). The final direction is decided at Gate 2 (#20). **Register:** D10, D26, D42.
- **Decision:**
  - Prototype Akshar, Utsav Line and Mudra against a conventional control with English and Marathi families.
  - The pre-agreed decision rule picks the lead ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)).
  - The MVP ships two designs from the result.
  - The choice is recorded as a new ADR at Gate 2.
- **(2.2) Refined by D42 (ACCEPTED 14 Dec 2026):**
  - the two designs must differ in their lead element and page structure;
  - Mudra is also tested as a shared identity element;
  - the weighted criteria in [UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md) decide;
  - the final pair is PO decision #20.

### ADR-016 Module boundaries
- **Status:** ACCEPTED; validate at Gate 3 (code review). **Register:** D33.
- **Decision:**
  - Seven modules (auth, celebrations, content, rendering, media, publishing, admin) plus `lib/`.
  - Each exposes `index.ts` and imports `server-only`.
  - Prisma is called directly inside module functions.
  - No repository layer, DI container or event bus.
  - A lint rule forbids deep cross-module imports.

### ADR-017 Spend controls without auto-pause
- **Status:** ACCEPTED; validate at Gate 5, then quarterly. **Register:** D35.
- **Context:** when a budget is reached, Vercel Spend Management pauses production deployments by default, which would take every guest page offline.
- **Decision:**
  - Spend management set to alerts only, plus a webhook at 50/80/100% of the budget (PO decision #13).
  - Each vendor's own usage alerts.
  - A monthly cost review.

### ADR-018 Infrastructure is added only on measurable triggers
- **Status:** ACCEPTED; reviewed monthly. **Register:** class 3 components in the infrastructure classification ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)).
- **Decision:** components such as R2, Browser Run, the Workflow SDK, Redis, Stream, font subsetting, Places autocomplete and usage ledgers are added only when their trigger fires ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)). Each addition gets a short ADR.

### ADR-019 Language support levels (new in 2.1)
- **Status:** ACCEPTED. Beta customer languages: **PENDING PRODUCT OWNER DECISION** (#3, proposed English + Marathi). **Register:** D18.
- **Decision:**
  - **L1 (engine-validated):** Marathi, Hindi, Gujarati, English.
  - **L2 (customer content):** English and Marathi at beta.
  - **L3 (builder UI):** English.
  - A language reaches customers only after its pack and wording pass review by 2 native reviewers, both designs pass text fit, print samples are reviewed and CI goldens exist (≈ 2 engineer-weeks plus review ⚠️).
- **Consequences:** the `Locale` enum holds all four; which ones customers see is a config flag, so releasing a language needs no migration.

### ADR-020 Deletion, purge and slug-tombstone semantics (new in 2.1)
- **Status:** ACCEPTED; validate at Gate 5 (purge tests on a Neon branch). Retention periods ⚖️. **Register:** D37 (and D38 for logs).
- **Decision:**
  - **Soft delete:** the page goes offline at once; restore within 30 days.
  - **Purge:** export files, then export rows, then media files, then media rows; then retire slugs; then delete the celebration.
  - **Files are protected:** rows that own files use RESTRICT, so the database refuses to orphan files.
  - **Retired slugs** keep only an HMAC and are never deleted or reissued.
  - **Takedowns** are preserved under legal hold (180 days or as ordered ⚖️).
  - **Account deletion** purges owned celebrations, then memberships, then the user.
  - **Records that must survive** (AuditLog, ConsentRecord) keep pseudonymous IDs.
- **Consequences:** deletion is consistent everywhere ([DATABASE-DESIGN §7](DATABASE-DESIGN.md)) and is tested in CI.

### ADR-021 Draft exports without publishing (new in 2.2)
- **Status:** RECOMMENDED. The renderer's isolation and JS-off mode are PENDING TECHNICAL VALIDATION (PoC group D, Gate 1). Watermark and monetisation are PENDING PRODUCT OWNER DECISION (#17). **Register:** D39, D47. Supersedes former PO decision #16 ("exports require a published version").
- **Context:**
  - Families often need a PDF for the printer, or for elders' approval, before they publish anything. In 2.1 they could only get one by publishing.
  - In the closed beta, publishing now waits for admin approval (ADR-023), which would block printing.
- **Decision:**
  - The owner requests a draft export. The server assembles the IDoc from the current draft and renders the print-shell HTML in the same function.
  - That HTML goes to Chromium through `page.setContent()`, or as a Browser Run `html` body.
  - The PDF or PNG **streams straight back** as a download. No public URL, no stored snapshot and no stored file, so there is nothing to clean up.
  - **Draft exports:** full resolution, **no QR code** (no public URL exists yet), **no watermark** (recommended), counted against the render rate limit, audited.
  - **Published exports** use the same engine and HTML input. They are cached as ExportArtifact rows with a QR code and are produced only after approval.
  - **Renderer isolation:**
    - request interception allows only our asset origin;
    - images are fulfilled server-side from the private store;
    - no cookies or credentials;
    - JavaScript is disabled if the PoC passes with CSS-only compositions.
  - The token-gated `/internal/render` routes become a **dev-only** debugging aid.
- **Consequences:**
  - One engine and one input type for every export.
  - Draft exports cost renders but no storage.
  - A draft PDF printed before publishing has no QR code, and the UI says so.
- **Revisit when:** PO decision #17 introduces a watermark or a paid tier, or renders per celebration exceed the rate limit regularly.

### ADR-022 Guest-page CSP through a cached Route Handler (new in 2.2)
- **Status:** RECOMMENDED; PENDING TECHNICAL VALIDATION. Spike S2's must-pass tests M1–M4 run at Gate 1 and T5–T10 at Gate 3 ([SYSTEM-ARCHITECTURE §6.3](SYSTEM-ARCHITECTURE.md)). The final policy is PENDING SPECIALIST VALIDATION by the security reviewer. **Register:** D40, D6. If any must-pass test fails, nothing is adopted automatically: the alternatives (including ADR-005's `page.tsx` mechanism with `'unsafe-inline'`) are documented with their residual risks and the product owner decides (condition 4).
- **Context** (verified in the bundled Next.js 16.5 docs, 13 Dec 2026):
  - Nonce-based CSP forces dynamic rendering and is incompatible with PPR.
  - SRI is experimental, and it does not remove the App Router's inline RSC and hydration scripts.
  - So a static App Router page cannot drop `'unsafe-inline'` from `script-src`.
  - `route.ts` and `page.tsx` cannot share a segment. Route Handlers do not use layouts, `next/font`, `next/image` or the Metadata API.
- **Decision:**
  - **`/i/[slug]` is a Route Handler.** It returns HTML that we render from server-safe compositions (no hooks, no `'use client'`) with the Aamantra HTML builder (ADR-024, PO decision 14 Dec 2026). *(Originally: with `renderToStaticMarkup`; superseded because Next.js 16.5.1 refuses `react-dom/server` in a Route Handler.)*
  - **Caching:** a `use cache` helper caches the HTML string for each version and locale, with `cacheLife('max')` and `cacheTag('inv:{id}','slug:{slug}')`.
  - **`<head>`:** the shell template writes it (title, description, `og:*`, canonical, `noindex`, `lang`/`dir`). `og:image` is the stored OG export on the public media origin.
  - **Assets:**
    - CSS in external hashed files;
    - fonts by `@font-face` from `'self'`;
    - islands in one external hashed ES module;
    - images from the public store with `srcset`;
    - no inline `<script>`, `<style>`, `style=""` or `on*`.
  - **Guest CSP:** `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' <media-origin> data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests`.
  - **Creator and admin apps:** nonce + `'strict-dynamic'` set in `proxy.ts`. These routes are dynamic anyway.
  - **Status pages:**
    - unknown slug → 404;
    - awaiting approval → neutral "not available yet" page;
    - taken down → 410;
    - redirect slugs → 308.
  - **Two shells, one composition:** the web shell links external assets. The print shell inlines CSS and fonts, has no scripts, and is used for exports.
- **Consequences:**
  - Guest pages execute no inline code.
  - We maintain our own `<head>` and asset pipeline, which Next.js normally provides.
  - `renderToStaticMarkup` inside a handler was undocumented (test M1). **14 Dec 2026:** M1 failed as specified (build error); replaced by ADR-024, with which M1–M3 pass locally (host runs pending).
  - A CSP header test runs in CI, and Playwright checks for zero violations.
- **Revisit when:** Next.js supports static pages with hashed or SRI inline scripts in a stable release, or a must-pass test fails.

### ADR-023 Media quarantine and controlled publication (new in 2.2)
- **Status:** RECOMMENDED. Storage behaviour is PENDING TECHNICAL VALIDATION (spike S3 extended, Gate 3: max-size token option, delete-to-404 latency). The checklist and SLA wording are PENDING PRODUCT OWNER DECISION (#18). The reviewer procedure for suspected illegal content and HELD retention are PENDING SPECIALIST VALIDATION ⚖️. Without a counsel-approved procedure the closed beta runs **without photo uploads** (PO decision #19, decided 13 Dec 2026). **Register:** D41, D51, D52; updates ADR-004 and D22.
- **Context:**
  - In 2.1, uploads went to a public Blob store, and the plan was to review invitations within 24 h *after* publication.
  - An allowlisted creator does not remove the upload or content risk.
  - A public Blob object is cached by the CDN and browsers (up to 1 month by default, at least 60 s), so a later deletion cannot recall copies.
  - Text can harm too: names of other people, impersonation, abusive wording, home addresses.
  - Verified in the Vercel docs on 13 Dec 2026:
    - private Blob stores are GA (`@vercel/blob` ≥ 2.3);
    - privacy is set per store;
    - client uploads support `access:'private'`;
    - private blobs are served through our own Function.
- **Decision:**
  - **Two stores:**
    - `media-private` holds raw uploads, masters, every variant before approval and print sources;
    - `media-public` holds only validated web variants of **approved** versions, plus approved OG/PNG exports for guests.
  - **Upload:**
    - the token route authenticates, checks ownership, count, rate and content types, and creates the `MediaAsset` row with a server-chosen random key;
    - `finalizeUpload` validates the size, magic bytes and pixel limits, re-encodes and strips metadata, and deletes the raw object;
    - failures become REJECTED; suspected illegal content becomes HELD;
    - a sweeper cleans up stale raw objects.
  - **Private delivery:** creator previews, the review link and the admin queue go through an authenticated media route with `Cache-Control: private, no-cache`. Exports get images by renderer interception.
  - **Controlled publication** (`PUBLICATION_REQUIRES_APPROVAL`, on for the closed beta):
    - Publish creates the immutable version and sets `pendingVersionId` and `reviewState = PENDING`;
    - the admin approves or rejects with a reason;
    - approval sets `liveVersionId`, copies the web variants to `media-public`, renders the OG image and invalidates the cache;
    - during a republish review the previously approved version stays live;
    - a first publish awaiting approval shows guests a neutral page.
  - **Takedown, unpublish and delete:**
    - the HTML goes at once;
    - public copies are deleted and `publicVariants` is cleared;
    - the public store's cache max-age is short during the beta (proposed 1 h);
    - delete-to-404 is measured, and if it is too slow guest images are served from the private store through our route.
- **Consequences:**
  - No unvalidated or unapproved file is ever public.
  - Creators wait for approval, usually within 24 h. Draft exports (ADR-021) keep printing unblocked.
  - The admin app gains an approval queue.
  - The schema gains `pendingVersionId`, `ReviewState`, review fields, `MediaStatus` REJECTED/HELD and `publicVariants` ([DATABASE-DESIGN](DATABASE-DESIGN.md)).
- **Revisit when:**
  - **at the Launch review**, whether approval continues after the beta (DEFERRED);
  - CSAM hash matching and counsel advice are preconditions for uploads beyond the closed beta;
  - if Vercel Blob fails S3, an S3/R2 private bucket with presigned PUT sits behind the same adapter.

### ADR-024 Framework-independent composition renderer (new at Gate 1, 14 Dec 2026)
- **Status:** ACCEPTED 14 Dec 2026 (PO decision from Gate 1 PoC evidence). M1–M4 parts 1–3 pass locally; the host-A run and the signed M4 review are pending. **Register:** D53; updates ADR-022 and D40.
- **Context:**
  - M1 as written required the guest Route Handler to import React's `renderToStaticMarkup`. Next.js 16.5.1 refuses that at build time.
  - The documented alternatives fail the guest-page goals: a `page.tsx` emits 14 inline RSC scripts per page, failing M2, and the dev and prod HTML differ (M1). Nonce CSP needs dynamic rendering and still uses inline scripts. A separate rendering service adds a deployable and a network hop.
  - Hiding the import from the bundler (`turbopackIgnore`) works, but relies on unsupported behaviour. It was never adopted.
- **Decision:**
  - The composition is written once, framework-independently (`createComposition({ h, Fragment })`), and bound in production to the Aamantra HTML builder. It is used for every surface: guest page, print composition, renderer route and builder preview.
  - **Builder rules:**
    - text and attribute values are escaped as React escapes them (`& < > " '`);
    - URL attributes accept only same-origin paths or allowlisted origins;
    - `on*` attributes, `style` attributes, `<script>` and `<style>` are refused;
    - only `h()` can create trusted markup, which is tracked privately, so it cannot be forged.
  - Strict CSP unchanged (no `'unsafe-inline'`).
  - React stays only as a **test oracle**: the same composition bound to React must parse to the same DOM.
- **Consequences:**
  - **Aamantra owns and maintains its HTML escaping and element-generation layer** (the accepted trade-off). It is about 90 lines of code, guarded by a security regression suite: escaping equivalence, hostile input in every user-controlled field, the URL policy, the tag and attribute policy, and forgery attempts.
  - Output is smaller than React's (no image-preload `<link>` elements are inserted), so M4 parity is measured on the builder's output, never inherited from React results.
  - Renderer is about 3–4× faster than React per composition (local measurement, indicative).
- **Revisit when:** a stable Next.js release supports `react-dom/server` in Route Handlers, or the builder needs features beyond static markup.

### ADR-025 Single-branch delivery: staging from `main`, approved promotion (new at Gate 1, 14 Dec 2026)
- **Status:** ACCEPTED 14 Dec 2026 (PO policy). The mechanism details are PENDING TECHNICAL VALIDATION at Gate 3. **Register:** D54. Supersedes the per-PR preview environments in SYSTEM-ARCHITECTURE §7 (Revision 2.2).
- **Context:**
  - The PO set a single-branch policy: all work happens on `main`.
  - The 2.2 design gave each pull request a Neon branch and a Vercel preview, which assumes feature branches.
  - Production must stay separately controlled and needs explicit approval.
- **Decision:**
  - **Branches.** One Git branch, `main`. No feature, development, staging, release or hotfix branches, and pull requests are not part of the flow. Unfinished work is not wired up, or sits behind a server-side flag.
  - **Staging.** CI runs on every push to `main`, and a green commit deploys automatically to **staging**.
    - Staging is fully isolated from production: separate Vercel project, Neon project (never a branch of the production database), Blob stores, email sender (sandbox), renderer token and secrets.
    - It is access-protected, noindex, and holds synthetic data only.
  - **Testing.** Staging is tested by the end-to-end journey, the CSP check, rendering goldens and smoke tests. The result is recorded against the commit SHA.
  - **Production.** Production never deploys from a push. Git deployments are off for the production project.
    - The PO approves a release by naming a verified SHA.
    - A manually started, approver-gated workflow migrates (expand steps only), deploys **that SHA** and runs the production smoke checks.
  - **Rollback and hotfixes.** Rollback redeploys the previous approved SHA. Hotfixes follow the same path.
  - **Tags.** A Git tag may label a released commit; tags are not branches.
- **Consequences:**
  - **One staging environment** shows one commit at a time. Parallel previews of unfinished work are no longer available; local runs cover that.
  - **`main` must always be releasable.** CI blocks deployment, not the commit, so a red commit is fixed forward on `main`.
  - **Recurring cost.** A second Vercel project and a second Neon project add small recurring costs. These are not yet estimated (INFRASTRUCTURE §3).
  - **Two builds.** Rebuilding per project means staging and production builds are equivalent, not identical. The build-once option is decided at Gate 3.
  - **Database branches still allowed.** CI may still use short-lived Neon **database** branches inside the staging project, for migration and constraint tests (DATABASE-DESIGN §6).
- **Validate at Gate 3:**
  - Git deployments can be switched off per project, and an approver-gated workflow is available (🔍);
  - a promotion dry-run that stops before production;
  - staging secrets are unreadable from production, and the reverse.
- **Revisit when:** the PO changes the branch policy.
