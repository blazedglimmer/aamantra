# Open questions and risks

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

This is the single list of what is still undecided, unverified or risky. When an item closes:
1. Record the outcome here, with the date.
2. Update the document that owns the topic.
3. Update the decision register in [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md).

**How unresolved items are written (2.2):**
- Every unresolved item has five fields:
  - the question;
  - the recommended answer;
  - why it matters;
  - what happens if it is postponed;
  - whether it blocks the **next milestone**.
- **Gate 0 was decided on 14 Dec 2026** (#3, #5, #6, #7, D42; see §6). The next milestone is **Gate 1** (PoC, Wed 20 Jan 2027, approved calendar in [MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md)). The rendering PoC was authorised on 14 Dec 2026 (§6). The full gate list is in [MVP-SCOPE-AND-ROADMAP §14](MVP-SCOPE-AND-ROADMAP.md).
- A recommendation here is **not** a decision. It stays PENDING until the product owner (or the named specialist) decides.

## 1. Product-owner decisions

### 1.1 Decisions #1–#21
Settle these early in implementation:
- **at Gate 0 (W0):** #3, #5, #6, #7 (**decided 14 Dec 2026**), plus D42. The other Revision 2.2 recommendations are decided by their need-by dates (§1.2);
- **by W2–W3:** #11, #2, #13, #18;
- **before W7 (Gate 4):** #1.

| # | Question | Recommended answer | Why it matters | If postponed | Blocks next milestone? | Needed by | Status |
|---|---|---|---|---|---|---|---|
| 1 | Share URL: `aamantra.quenori.com/i/{slug}` or a dedicated share domain? Who hosts DNS? Resend sender-domain records? | **A short dedicated share domain owned by Quenori**, auto-renewed, registered for several years, DNS in the same account as the main domain. Compared on brand consistency, QR permanence, readability, DNS ownership, redirects and renewal risk ([SYSTEM-ARCHITECTURE §6.1](SYSTEM-ARCHITECTURE.md)) | Printed QR codes and shared links can never change (D17) | Gate 4 cannot use the canonical URL; no QR can be printed; OG URLs are provisional | No (Gate 0, Gate 1). **Yes for Gate 4** | W7 | PENDING PRODUCT OWNER DECISION |
| 2 | Data residency: Neon Singapore, or Postgres hosted in India? ⚖️ | Neon Singapore unless counsel advises otherwise. Neither option is presented as legally mandatory. Compared on latency (S4), backup location, operations, support and cost | Database provisioning; possible compliance exposure | Foundations (WP2) start on a throwaway branch; migration cost grows with data | No (Gate 0). **Yes for Gate 3** | W3 | PENDING PRODUCT OWNER DECISION; PENDING SPECIALIST VALIDATION |
| 3 | Beta customer languages | English + Marathi | Packs, fixtures, reviewers and PoC corpus | Reviewer recruitment and the PoC corpus slip, and with them Gate 1 | **Yes (Gate 0)** | W0 | **DECIDED 14 Dec 2026:** English + Marathi content; English builder UI; Hindi and Gujarati validated at engine level (L1) only, which is not beta approval |
| 4 | Hosting parameters ⚖️: 3-year minimum, free annual renewal, 30-day restore, 12-month shutdown notice, 180-day takedown preservation | As written in [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) (canonical), including the 2.2 wording fixes | Terms, privacy notice and lifecycle jobs are built on it | Counsel cannot draft the terms; Gate 5 waits | No (Gate 0). Yes for Gate 5 | Before Gate 5 | PENDING PRODUCT OWNER DECISION; PENDING SPECIALIST VALIDATION |
| 5 | Creative directions to prototype (A, C, D vs G) and designer budget (≈ 30–40 days) | As proposed | Prototypes and Gate 2 | The designer can't start; Gate 2 slips week for week | **Yes (Gate 0)** | W0 | **DECIDED 14 Dec 2026:** (a) prototype A, C, D (standalone and as a shared element) and G; (b) one contract with SOW 1 committed (≈ 16 days, cap 18) and SOW 2 as an option (≈ 17 days, cap 22), day rate pending quotation ([MVP-SCOPE-AND-ROADMAP §10.1](MVP-SCOPE-AND-ROADMAP.md)). The final two designs stay #20 at Gate 2 |
| 6 | Team model (Roadmap A or B) and target beta date | Roadmap A unless budget allows a second engineer | Calendar | No committed dates for reviewers, print shops or counsel | **Yes (Gate 0)** | W0 | **DECIDED 14 Dec 2026:** Roadmap A. Gate 1 on 20 Jan 2027; every later gate +1 week; beta target 17–28 May 2027, committed by 30 Jun 2027, confirmed or revised at Gate 2 ([MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md)) |
| 7 | Beta packs (Marathi; Custom/secular) and reviewer recruitment (2 Marathi, 1 Hindi, 1 Gujarati) | As proposed | PoC group N and packs | Gate 1 lacks native review | **Yes (Gate 0)** | W0–W1 | **DECIDED 14 Dec 2026:** both packs. Reviewers: 3 Marathi (one is a reserve), 1 Hindi, 1 Gujarati. Each round delivers a signed checklist and a defect log. Disagreement rule: any shaping error flagged by either Marathi reviewer is a defect; style questions go to the designer, and the PO decides. Prints are reviewed physically. Hindi and Gujarati reviews validate future languages only |
| 8 | Credit line on guest pages: yes/no and wording; fixed for published invitations | No credit line in the beta. This keeps the option open, since adding one later is allowed only for new invitations | Charter point 2: it can never change for published invitations | Must be fixed before the first beta publish | No | Before the first beta publish | PENDING PRODUCT OWNER DECISION |
| 9 | Beta: 30–50 families; cities (e.g. Pune, Mumbai); recruitment channel | As proposed | Gate 5 | Beta start waits for recruitment | No | W18 | PENDING PRODUCT OWNER DECISION |
| 10 | RSVP fake door in beta | Yes (creator-facing) | Measures demand for V1.1 | Built without it; one less signal | No | W14 | PENDING PRODUCT OWNER DECISION |
| 11 | Counsel: who, scope (§4), budget | Engage at W2 with a deadline of W16, scope = §4 | Every ⚖️ item; Gate 5 | Gate 5 waits; the photo-upload procedure (#19) can't be written | No (Gate 0). Yes for Gate 5 | W2 | PENDING PRODUCT OWNER DECISION |
| 12 | Quenori SSO and billing integration | Later | Payments | None before payments | No | Before payments | DEFERRED |
| 13 | Monthly infrastructure budget and alert thresholds | e.g. $100/mo during beta | Spend alerts (D35) | Alerts configured with a placeholder | No (Gate 0). Yes for Gate 3 config | W3 | PENDING PRODUCT OWNER DECISION |
| 14 | Google sign-in at beta (needs OAuth verification) or email OTP only | Email OTP first | Auth configuration | Email OTP only at beta | No | W8 | PENDING PRODUCT OWNER DECISION |
| 15 | Tolerance for PDF text extraction (group X) | Decide on PoC data | PoC sign-off | Gate 1 can't close group X | No (Gate 0). **Yes for Gate 1** | Gate 1 | PENDING PRODUCT OWNER DECISION |
| ~~16~~ | ~~Keep "exports require a published version"~~ | — | — | — | — | — | **Retired in 2.2**: replaced by D39 draft exports (RECOMMENDED) and #17 |
| 17 (2.2) | Draft exports (D39): watermark? Monetise later? | **No watermark, no charge** in the beta. A draft PDF has no QR, and the UI says so | Families print before or without publishing; the fairness charter | Built without a watermark; adding one later is a small change | No | W14 | PENDING PRODUCT OWNER DECISION |
| 18 (2.2) | Approval before publication (D52): the reviewer checklist and the wording of the turnaround ("usually within 24 h") | Checklist: identity/impersonation, other people's names and consent, abusive wording, addresses, link targets, photos (stricter list). Wording: "usually within 24 hours", founder working hours, no guarantee | Creator expectations; consistent review | Placeholder wording in the builder; admin queue built with a draft checklist | No (Gate 0). Yes for Gate 5 | W3 (draft), Gate 5 (final) | PENDING PRODUCT OWNER DECISION |
| 19 (2.2) | If counsel's procedure for suspected illegal content is not ready, does the beta open **without photo uploads**, or wait? | **Open without photo uploads** (text-only invitations, design-art images), and enable uploads once the procedure exists | Uploads without a procedure would leave the reviewer without lawful steps ⚖️ | Decided at Gate 5 under time pressure | No (Gate 0). Yes for Gate 5 | W18 | **DECIDED 13 Dec 2026:** without a counsel-approved procedure, the closed beta operates without photo uploads |
| 20 (2.2) | The two MVP design experiences (D42) | Decide at Gate 2 with the weighted criteria ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)) | Design implementation starts after Gate 2 | WP6 starts without a design; the beta slips | No (Gate 0). **Yes for Gate 2** | Gate 2 (19 Feb 2027) | PENDING PRODUCT OWNER DECISION |
| 21 (2.2) | Inactivity deletion of never-published drafts ⚖️ | Keep drafts while the account exists; consider deletion after a long inactivity period (e.g. 24 months) with notice to the account email, subject to counsel | Storage limitation; the availability promise excludes drafts | No deletion job at beta; drafts kept | No | Before the Launch review | PENDING PRODUCT OWNER DECISION; PENDING SPECIALIST VALIDATION |

### 1.2 Revision 2.2 recommendations awaiting approval
These stay RECOMMENDED until the product owner approves each one (condition 1 of the Revision 2.2 approval). **Need-by dates (PO decision 14 Dec 2026):**
- D42 was accepted at Gate 0.
- D39 and D47 are tested in the PoC and decided at the Gate 1 review.
- D40 is tested in the PoC; it is decided only provisionally at Gate 1, and finally after Gate 3 (T5–T10) and the security review.
- D41, D43–D46 and D48–D52 are decided at the Gate 1 review, before WP2 schema work. Details: [ARCHITECTURE-DECISION-RECORDS §2](ARCHITECTURE-DECISION-RECORDS.md).

| ID | Question | Recommended answer | Why it matters | If postponed | Blocks next milestone? |
|---|---|---|---|---|---|
| D39 | Can owners export before publishing? | Yes: streamed draft exports, no QR, no stored file (ADR-021) | Printing can't wait for approval | Printing would be blocked by D52 | Authorised for **testing** in the PoC (14 Dec 2026), not accepted. Decided at the Gate 1 review |
| D40 | How do guest pages avoid `'unsafe-inline'`? | Cached Route Handler with our own HTML and a strict CSP (ADR-022) | XSS defence on the highest-traffic surface | M1–M4 aren't run at Gate 1 | Authorised for **testing** (14 Dec 2026), not accepted. Provisional decision at Gate 1; final after Gate 3 and the security review |
| D41 | Which uploads are accepted? | JPEG/PNG/WebP by magic bytes, size and pixel limits, always re-encoded | Decompression bombs, polyglots, metadata leaks | WP5 has no contract | No (Gate 0). Yes for Gate 3 (S3) |
| D42 | What are the "two designs"? | Two experiences differing in lead element and structure; weighted criteria | Gate 2 needs a decidable rule | Gate 2 may end inconclusive | **ACCEPTED 14 Dec 2026** (definition only; the final pair is #20 at Gate 2) |
| D43 | How are views counted? | Page views + approximate sessions (`sessionStorage`); no unique visitors | Honest H3 metric without tracking | H3 metric undefined | No |
| D44 | How does a pre-sign-in draft reach the account? | One-time idempotent import via `clientDraftId` | No lost drafts, no duplicates | Schema field missing at Gate 3 | No (Gate 0). Yes for Gate 3 schema |
| D45 | How do bilingual invitations work? | Separate fields per language; required set; no machine translation | Builder and IDoc shape | Builder (WP5) can't start | No (Gate 0). Yes for WP5 |
| D46 | How is the archive delivered? | Two phases; streamed ZIP | Reliability without workers | Built in WP7 regardless | No |
| D47 | What does the renderer load? | HTML via `setContent()`, interception, no credentials (ADR-021) | One engine; isolation | PoC group D undefined | Authorised for **testing** (14 Dec 2026), not accepted. Decided at the Gate 1 review |
| D48 | How long do review links last? | 30 days, renewable, revocable | Exposure of unpublished drafts | Links never expire | No |
| D49 | How is immutability enforced beyond triggers? | Separate migrate/app roles; privileges denied; TRUNCATE trigger | Integrity of published versions and audit | Gate 3 lacks privilege tests | No (Gate 0). Yes for Gate 3 |
| D50 | What happens on a database restore? | Replay deletions from the AuditLog before going live | Deleted data must not return | Restore drill incomplete at Gate 5 | No |
| D51 | Where do uploads live before approval? | Private store; copy approved web variants to a public store (ADR-023) | Unvalidated files never public | WP2 creates the wrong stores | No (Gate 0). Yes for Gate 3 (S3) |
| D52 | Does publication need approval in the beta? | Yes, every publish and republish (ADR-023) | Text and photos can both harm | Beta would rely on review after publication | No (Gate 0). Yes for Gate 4 journey and Gate 5 |

## 2. Material risks

1. **Indic rendering:** with the chosen fonts, no host may pass the Marathi visual and native-review criteria. That would mean +2–4 weeks for a font swap, the pinned container or commissioned font fixes.
2. **Creative study:** the result may be inconclusive. The pre-agreed decision rule caps the delay at 1 extra week.
3. **Solo capacity:** the plan depends on the designer, reviewers and counsel being available. **(2.2) The ≤ 1 week of slack is now effectively used** by the Revision 2.2 additions, so any further addition moves the beta date ([MVP-SCOPE-AND-ROADMAP §7, §13](MVP-SCOPE-AND-ROADMAP.md)).
4. **Legal:** the policy wording, children's data, consent records, log retention, takedown preservation, residency and (2.2) the CSAM and reviewer procedures stay open until counsel reviews them ⚖️.
5. **Market coverage:** an English + Marathi beta tests Maharashtra. Gujarati and Hindi demand is only collected by an onboarding question until their packs ship.
6. **Sign-in:** email OTP may put off some creators. Phone OTP is deferred (SMS needs DLT registration ⚖️).
7. **Cost inputs:** unconfirmed (S7):
   - Flat Rate eligibility once media moves to R2;
   - pricing above its 150M-request tier;
   - Singapore/Mumbai regional prices.

   This affects when to move to R2 and the 1M-scale bill, not the launch.
8. **(2.2) `react-dom/server` in a Route Handler:** `renderToStaticMarkup` inside a Route Handler is not documented for the Next.js 16 react-server bundle layer. If test M1 fails, nothing is adopted automatically: the alternatives and their residual risks are documented ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)) and the product owner decides (approval condition 4).
9. **(2.2) Takedown lag on public media:** public Blob objects can be cached by the CDN and browsers. A short cache max-age is proposed for the beta (1 h; the minimum is 60 s), and S3 measures delete-to-404. A browser copy can't be recalled. If the lag is too long, guest images are served from the private store through our route, at a higher cost.
10. **(2.2) Unconfirmed Blob token option:** a maximum-size option on the client-upload token was not confirmed in the docs read. The size is re-checked server-side regardless, so the risk is wasted bandwidth, not acceptance of oversized files.
11. **(2.2) Approval bottleneck:** approval before publication depends on the founder's availability. At beta volume (≈ 100–200 submissions, ≈ 5 minutes each ⚠️) this is practical. Draft exports keep printing unblocked.

## 3. Technical spikes and validations

| ID | Question | Expected answer (fallback) | Why it matters | If postponed | Blocks next milestone? | Gate |
|---|---|---|---|---|---|---|
| S1 | Does a Chromium host pass the rendering PoC, including group D (draft path and isolation)? ([INVITATION-RENDERING-ENGINE](INVITATION-RENDERING-ENGINE.md)) | Vercel Function + `@sparticuz/chromium` passes (Browser Run, then the container) | Every PDF/PNG/OG output | No production rendering code | **Yes (Gate 1)** | Gate 1 |
| S2 (re-scoped 2.2) | Does the guest-page Route Handler design work under Next.js 16 with Cache Components? **M1–M4** (build with `renderToStaticMarkup`, no inline code, caching with 0 DB queries, print parity) at Gate 1; **T5–T10** (invalidation, metadata, CSP runtime, no-JS + Lighthouse, share-domain rewrite, creator nonce) at Gate 3 ([SYSTEM-ARCHITECTURE §6.3](SYSTEM-ARCHITECTURE.md)) | Passes (if not: documented alternatives, PO decides; no automatic fallback) | Guest-page CSP and caching | Guest-page architecture undecided; WP6 blocked | **Yes (Gate 1** for M1–M4); Gate 3 for T5–T10 | Gate 1, Gate 3 |
| S3 (extended 2.2) | Do two Blob stores give real isolation? Tests: the private store is unreachable without auth; token ownership checks hold; the max-size token option exists 🔍; finalize validation limits work (magic bytes, 12,000 px, 40 MP, animation reject); the sweeper deletes stale raw objects; delete-to-404 latency on the public store; `sharp` bundle, memory, metadata stripping, iPhone HEIC via browser re-encode | Passes (fallback: S3/R2 private bucket with presigned PUT behind the same adapter) | No unvalidated file is ever public | WP5 upload work blocked | No (Gate 1). **Yes for Gate 3** | Gate 3 |
| S4 | What is Neon Singapore's latency from Vercel functions, and which function region (sin1 next to the DB, or bom1 next to users)? | sin1 functions, acceptable latency | Builder responsiveness; decision #2 | Region chosen by guess | No (Gate 1). Yes for Gate 3 | Gate 3 |
| S5 | How does WhatsApp cache previews and re-fetch after republish? (part of PoC group I) | Re-fetches eventually; republish changes the OG URL | Share previews | Preview bugs found in beta | **Yes (Gate 1)** | Gate 1 |
| S6 | Does each prototype meet the low-end Android budget (LCP, INP, JS size)? | Yes, with CSS-only motion | Guest experience | Design chosen without performance data | No (Gate 1). Yes for Gate 2 | Gate 2 |
| S7 | Vercel pricing confirmations: Flat Rate eligibility once media moves; tiers above 150M requests; whether Blob deliveries bill as CDN requests; sin1/bom1 rates; log-drain pricing | As estimated in [INFRASTRUCTURE-AND-COST-MODEL](INFRASTRUCTURE-AND-COST-MODEL.md) | When to move to R2 | Scale costs remain estimates | No | Before the R2 decision (not beta-blocking) |
| S8 (extended 2.2) | Does the auth and data layer work: Better Auth (email OTP, TOTP 2FA, allowlist hook) on Prisma 7 with the Neon driver adapter; pooled vs direct URLs; SQL-only objects clean under `prisma migrate diff`; **(2.2) the role split** (`aamantra_migrate` / `aamantra_app`), with privilege tests passing and Prisma running under the restricted role? | Works | Integrity and immutability (D49) | Foundations not closed | No (Gate 1). **Yes for Gate 3** | Gate 3 |
| S9 | Do OTP emails reach Indian inboxes from the chosen sender domain? | Yes, with SPF/DKIM/DMARC | Sign-in | Sign-in failures at beta | No (Gate 1). Yes for Gate 3, Gate 5 | Gate 3, Gate 5 |
| V1 (2.2) | Can Chromium render the compositions with JavaScript disabled? | Yes (CSS-only compositions) | Renderer isolation (D47) | JS stays on, with interception still enforced | No (part of Gate 1 group D) | Gate 1 |
| V2 (2.2) | What are the archive streaming limits (time, memory) for ≈ 120–150 MB? | Fits a streamed response | Archive reliability (D46) | Found in beta | No | WP10 (before Gate 5) |

## 4. Legal and specialist review register
Every item below is a question for Indian counsel, or (where marked) for the security reviewer. Nothing in the planning documents that depends on one of them should be relied on until the specialist answers. Every row is **PENDING SPECIALIST VALIDATION**. The "working assumption" is what the plan builds on until then, not a legal conclusion.

| Topic | Question | Working assumption (not legal advice) | Why it matters (affects) | If postponed | Blocks next milestone? |
|---|---|---|---|---|---|
| DPDP Act and Rules timelines | Obligations and dates for a small fiduciary: consent-manager provisions from 13 Nov 2026, most duties from 13 May 2027 | Beta runs before most duties apply; build to the duties anyway | Beta vs public launch readiness | Launch readiness unknown | No (Gate 5) |
| Notice and consent | Privacy notice content, languages (English/Marathi), consent records and their retention | Notice in both languages; ConsentRecord kept | ConsentRecord, onboarding | No notice at beta | No (Gate 5) |
| Storage limitation | Is "≥ 3 years after the last event + free annual renewal" compatible? Is deletion after unanswered renewals enough? | Yes, with the reminders sent at 60/30/7 days | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md), D27 | Policy can't be published | No (Gate 5) |
| Guests' data | Names of family members entered by the creator (data principals who are not users), memorial entries | Publish attestation plus takedown on request | Publish attestation, takedown | Attestation wording unfinished | No (Gate 5) |
| Children | Age attestation (18+ creators); children's names/photos in invitations | Allowed with attestation; no special processing | Onboarding, content rules | Content rules unfinished | No (Gate 5) |
| Erasure timing | The 30-day restore window; backups ageing out; pseudonymous audit/consent retention; slug tombstone hashes | As in [DATABASE-DESIGN §7](DATABASE-DESIGN.md) | Deletion jobs | Retention values are placeholders | No (Gate 5) |
| Breach reporting | 72 hours (DPDP) and 6 hours (CERT-In); runbook contacts | Both timelines in the runbook | [SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md) | Runbook incomplete | No (Gate 5) |
| CERT-In logs | 180-day ICT logs kept in India: which logs, where | India-region log retention (D38) | D38 | Retention may be wrong | No (Gate 5) |
| IT Rules | Grievance officer, response timelines, takedown process, 180-day preservation | As in [SECURITY-AND-PRIVACY §5.2](SECURITY-AND-PRIVACY.md) | Admin, [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) | Grievance process not published | No (Gate 5) |
| Residency | Is Singapore hosting acceptable? | Yes, unless counsel advises otherwise | Decision #2 | Provisioning on a guess | No (Gate 0). Yes for Gate 3 |
| Content rules and CSAM | Obligations for an invite-only beta vs public launch; hash scanning | Hash matching required before uploads open beyond the closed beta | D22, D41 | Wider uploads blocked | No (Gate 5 / Launch review) |
| (2.2) CSAM handling, preservation and reporting | What must a reviewer do on suspecting illegal content: stop viewing, preserve, report to whom and how fast, and what must never be done (download, forward)? | Stop, mark HELD, no download, escalate per counsel's written procedure | Reviewer safety and legal duty; PO decision #19 | Beta runs without photo uploads (#19, decided) | No (Gate 0). **Yes for photo uploads at Gate 5** |
| (2.2) Reviewer procedure | Is the approval checklist and rejection/appeal process adequate under the IT Rules for a closed beta? | Checklist per #18; reasons shown; appeal by email | D52 | Placeholder procedure | No (Gate 5) |
| (2.2) HELD retention | How long can HELD media be kept, who may access it, and when is it deleted? | Kept access-restricted, not viewed, until counsel's procedure says otherwise | MediaAsset HELD state | HELD rows accumulate without a rule | No (Gate 5) |
| (2.2) Audit-log retention | How long should the AuditLog (pseudonymous) be kept? | A fixed period with a deletion job (value from counsel) | [SECURITY-AND-PRIVACY §4](SECURITY-AND-PRIVACY.md) | Kept indefinitely until decided | No (Gate 5) |
| (2.2) Inactivity deletion | May never-published drafts be deleted after inactivity, and with what notice? | See PO decision #21 | Drafts outside the availability promise | Drafts kept while the account exists | No |
| (2.2) Guest-page CSP (security reviewer) | Is the guest and creator CSP adequate; what residual risk does each alternative carry if S2 fails? | As in [SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md) | D40 | Unreviewed policy at beta | No (Gate 5) |
| Trademark | "Aamantra" clearance in relevant classes | — | Brand | Brand risk grows with use | No |
| SMS DLT | Registration if phone OTP is added later | Not needed while OTP is email-only | D11 deferral | None | No |
| GST (CA) | Reverse charge / OIDAR on foreign SaaS; later, on our own pricing | — | [INFRASTRUCTURE-AND-COST-MODEL §13](INFRASTRUCTURE-AND-COST-MODEL.md) | Tax exposure on vendor bills | No |
| Policy wording | "Guarantee", "free renewal guaranteed", the 12-month shutdown notice: binding effect and drafting | Wording as drafted, to be reviewed | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md), charter | Policy page can't be published | No (Gate 5) |

## 5. Other open questions (non-blocking)

- **Traditional date line:** entered manually in the MVP. Panchang calculation comes later, if ever.
- **Pack wording:** written originally by reviewers, never copied from competitors.
- **Photos of other people:** covered by the publish attestation (people pictured consent) ⚖️. Children's photos ⚖️.
- **Screen readers:** support for Devanagari with TalkBack (Marathi) and VoiceOver, checked in WP10.

## 6. Decision log
| Date | Item | Outcome | Decided by |
|---|---|---|---|
| 13 Dec 2026 | Architecture plan Revision 2.1 | Approved; planning documents generated | Product owner |
| 13 Dec 2026 | Revision 2.2 plan (product decisions and technical risk closure), with three review changes: private quarantine, controlled publication, guest-page acceptance test | Plan approved; documents updated to Revision 2.2. **Revision 2.2 itself awaits product-owner review**; its recommendations (D39–D52) are not yet accepted | Product owner (plan); Revision 2.2 pending |
| 13 Dec 2026 | Revision 2.2 | **Approved as the planning and architecture baseline, with conditions:** (1) D39–D52 stay RECOMMENDED until approved individually; (2) no application implementation; only Gate 0 preparation, then the rendering PoC once the required PO decisions are made and the PoC start is approved; (3) M1–M4, group D and the other validations stay mandatory, never silently waived; (4) if the static guest page fails, no automatic `'unsafe-inline'` fallback: alternatives and residual risks documented, PO approves; (5) without a counsel-approved image procedure the beta runs without photo uploads; (6) technical, specialist and PO approval stay distinct; (7) scope, estimates and accepted decisions change only with a documented reason and PO approval | Product owner |
| 13 Dec 2026 | PO decision #19 | Decided by condition 5: no counsel-approved procedure → no photo uploads in the closed beta | Product owner |
| 13 Dec 2026 | PO decision #16 ("exports require a published version") | Retired, replaced by D39 (RECOMMENDED) and decision #17 | Revision 2.2 (approved as baseline 13 Dec 2026) |
| 14 Dec 2026 | Gate 0 decisions #3, #5, #6, #7 | #3: English + Marathi. #5: prototypes A, C, D, G; designer SOW 1 (cap 18 days) + SOW 2 option (cap 22 days); day rate pending quotation. #6: Roadmap A; Gate 1 on 20 Jan 2027; later gates +1 week; beta target 17–28 May 2027, committed by 30 Jun 2027. #7: both packs; 3 Marathi (one reserve), 1 Hindi, 1 Gujarati, with the deliverables and disagreement rule | Product owner |
| 14 Dec 2026 | D42 and design approvals | D42 **ACCEPTED** (definition of the two experiences). Prototype authorisation (#5) and the final selection (#20, Gate 2) stay separate decisions | Product owner |
| 14 Dec 2026 | D39, D40, D47 | Authorised for **testing** in the PoC; **not accepted**. D39 and D47 decided at the Gate 1 review; D40 provisional until Gate 3 and the security review | Product owner |
| 14 Dec 2026 | Gate 0 exit criterion | "D39–D52 decided at W0" replaced by need-by dates (§1.2) | Product owner |
| 14 Dec 2026 | Gate 1 criteria | Corrections approved: WP1 at 10–12 working days including group D and M1–M4; M3 adds 0 composition renders (latency recorded only); the M4 method with a mandatory signed human review; the clarifications listed in [INVITATION-RENDERING-ENGINE §6.1](INVITATION-RENDERING-ENGINE.md) | Product owner |
| 14 Dec 2026 | PoC spending | Approved as listed in [INFRASTRUCTURE-AND-COST-MODEL §14](INFRASTRUCTURE-AND-COST-MODEL.md): Vercel Pro from PoC day 1; Cloudflare free plan (Workers Paid only on its trigger); Google Cloud deferred. **Ceilings:** $50 for cloud services; ₹60,000 ⚠️ for reviewers, printing, courier and devices (or quotes + 15%, whichever is lower); designer SOW 1 cap 18 days × the agreed rate | Product owner |
| 14 Dec 2026 | PoC spending clarifications | **Approved.** A dedicated Vercel team for the PoC so that a spend pause can never reach Quenori production projects; separate Vercel and Cloudflare controls; the combined $50 tracked independently in a ledger; documented behaviour near each limit ([INFRASTRUCTURE-AND-COST-MODEL §14.1](INFRASTRUCTURE-AND-COST-MODEL.md)). The ₹60,000 covers reviewers, printing, courier and devices; designer SOW 1 is capped separately at 18 days × the agreed rate; SOW 2 stays an unapproved option outside the current authorisation | Product owner |
| 14 Dec 2026 | PoC environment safety | Requirements approved ([INVITATION-RENDERING-ENGINE §8.1](INVITATION-RENDERING-ENGINE.md)), including teardown within 7 days of the Gate 1 decisions | Product owner |
| 14 Dec 2026 | Start of the rendering PoC | **Authorised.** Scope: the documented Gate 1 criteria only. Permissions: create the isolated `poc/rendering` branch (never merged to `main`); install the approved dev dependencies on that branch only; set up local tools; create separate PoC infrastructure and accounts; synthetic data and licensed test assets only; no access to production databases, credentials, media or customer data; no commit, push or deployment beyond the isolated PoC environment without asking; neither spending ceiling exceeded; existing production services preserved. Stops at the Gate 1 report | Product owner |
