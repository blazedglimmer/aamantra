# MVP scope and roadmap

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. Scope summary
- **The MVP** is an invite-only closed beta for 30–50 families. They create a wedding, engagement or custom celebration in **English and/or Marathi**, choose one of **two designs**, and publish:
  - a static guest page;
  - PDFs (A5, A4), PNGs (story, portrait) and QR codes;
  - a WhatsApp-ready share link.
- **In the closed beta, every publish and republish waits for admin approval** before guests can see it (D52, RECOMMENDED; [SECURITY-AND-PRIVACY §5.1](SECURITY-AND-PRIVACY.md)). Draft PDFs and PNGs without a QR code are available before publishing (D39, RECOMMENDED).
- **It must prove five hypotheses** (H1–H5, [PRODUCT-REQUIREMENTS §4](PRODUCT-REQUIREMENTS.md)).
- **The full in-scope feature list** is [PRODUCT-REQUIREMENTS §5](PRODUCT-REQUIREMENTS.md). This document covers what is **not** in the MVP, why, and how it gets built.

**Scope is frozen.** Any addition follows the slippage costs in §9 and needs a product-owner decision.

## 2. Not in the MVP

- **Guests and media:** RSVP, guest lists, personal links; native video, music.
- **Collaboration and money:** co-editing, offline editing; payments, plans, entitlements.
- **Later lifecycle work:**
  - the renewal flow: the first availability date is ≥ 3 years away, and the flow is built before then;
  - a static-HTML archive copy.
- **Languages:** Hindi and Gujarati customer content; a Marathi builder UI.
- **Inputs and formats:** phone/WhatsApp OTP; Google Places autocomplete; press-grade PDF, 5×7 and per-event cards.
- **Before public launch, not beta:** automated CSAM hash matching (required before uploads open beyond the closed beta) and an external pen test ⚖️.
- **Decided at the Launch review, not now:** whether admin approval before publication continues after the beta (DEFERRED).

## 3. Deferral evaluation

| Feature | Value to the proposition | Build + run cost | Risk of deferring | Decision | Future-ready hook built now |
|---|---|---|---|---|---|
| **RSVP** | Low–medium. Useful, but formal RSVP is not universal in Indian weddings ⚠️ | Medium: public form, bot defence, guest personal data and notices, notifications, dashboard | Some users expect it; competitors list it | **Defer to V1.1**; creator-facing fake door in beta | Section registry supports interactive islands; stable event IDs; IDoc `features.rsvp=false` |
| **Native video** | Low | High per-view cost; upload pipeline; moderation | Low | **Defer**; YouTube/Vimeo link if time allows | `MediaAsset.kind` already includes VIDEO; composition allows an embed reference |
| **Music** | Low–medium (emotional) | Licensing; autoplay UX | Low | **Defer**; test appetite in prototypes | Composition field `music: null` |
| **Collaboration** | Medium (families co-own the invitation) | Medium–high: invites, roles, conflicts | Medium | **Defer co-editing; ship the family review link** | `Membership` table + role enum; authorization already goes through membership |
| **Guest management** | Medium for V1.1 (personal greetings) | High: import, personal data, personal links | Low for MVP | **Defer** | IDoc can filter by audience later; no tables now |
| **Offline editing** | Low (autosave + local backup covers most cases) | High (sync, merge) | Low | **Defer** | Revision column; section-level saves |
| **Complex entitlements** | None until there is pricing | Medium | Low if policy is stamped | **Defer**; config limits + `policyVersion` | `policyVersion` columns; limits read through one `limits.ts` |
| **Advanced moderation** | Low in an invite-only beta | Medium (tooling, scanning) | Medium at public launch | **Defer until before the public launch** | `AbuseReport` table, takedown fields, legal hold, audit log |

## 4. Designed for the future, not implemented now

These cost little today and a lot to retrofit:
- **Content and language:** `LocalizedText` on every human-readable field; a `Locale` enum holding all four launch-plan languages, with customer availability set by config.
- **Data shape:**
  - Celebration ≠ Invitation; `Membership` with roles;
  - immutable versions and a slug registry that never reuses a slug;
  - asset IDs instead of URLs;
  - `policyVersion`, `availableUntil` and `legalHoldUntil`.
- **Rendering:** a section registry with per-surface support flags; tradition packs as data; an IDoc schema version.
- **Stable IDs** for people and events, for later RSVP and personal links.
- **Swappable providers:**
  - a `renderToPdf(html, preset)` / `renderToImage(html, preset)` interface, so the Chromium host can change (2.2: the input is HTML, not a URL; D47);
  - a storage adapter (`put`, `get`, `url`, `copy`, `delete`) over two stores (private and public; D51), so Blob can be swapped for S3/R2.

## 5. Critical path

Dates follow the approved calendar in §8.1 (PO decision 14 Dec 2026: every gate after Gate 1 moves by +1 week). Week numbers in this list and elsewhere in the documents are the original baseline.

0. **Product decisions** (Gate 0, W0; decided 14 Dec 2026).
1. **PoC** (Gate 1, Wed 20 Jan 2027, in W3), including the guest-page must-pass tests M1–M4 ([SYSTEM-ARCHITECTURE §6.3](SYSTEM-ARCHITECTURE.md)).
2. **Foundations** (Gate 3, 12 Feb 2027), running alongside **prototypes and the creative study** (Gate 2, 19 Feb 2027). Foundations now also cover CSP, upload quarantine and DB roles.
3. **Walking skeleton** (Gate 4, 26 Feb 2027).
4. **Builder** (W8–W10).
5. **Rendering and Design 1** (W11–W13).
6. **Publishing, exports and archive** (W14–W15).
7. **Design 2** (W15–W16).
8. **Admin, privacy and lifecycle** (W17–W18).
9. **QA and hardening** (W18–W19).
10. **Beta go/no-go** (Gate 5, 17–28 May 2027; committed by 30 Jun 2027).

**Human gates on the path:**
- native review at Gate 1 and Gate 5;
- the creative study at Gate 2;
- counsel sign-off at Gate 5, including the reviewer procedure for suspected illegal content (otherwise the beta runs without photo uploads; PO decision #19, decided).

## 6. Solo workload assumptions ⚠️

- **One full-time engineer**, ≈ 32–35 focused hours a week. The rest goes to email, coordination and research operations.
- **Claude Code drafts much of the code, but every diff is read, run and tested by the engineer.**
  - Reviewing and correcting takes ≈ 25–35% of engineering time.
  - Net speed-up ≈ 1.3–1.5× over unassisted work. This is an assumption, not a guarantee.
- **Claude Code does not replace** the designer, native reviewers, print shops, counsel or the security reviewer (§10).
- **Scope is frozen** at [PRODUCT-REQUIREMENTS §5](PRODUCT-REQUIREMENTS.md): English + Marathi content, an English builder UI, 2 designs. No RSVP, payments or video.
- **People are available** on the dates in §10.

## 7. Work breakdown (engineer-weeks, with Claude Code)

| WP | Work | ew |
|---|---|---|
| WP1 | PoC: corpus, render scripts A/B/C/N1/N2, automated checks V/P/X/I/O/**D**, guest-page tests **M1–M4**, device tests, report. **10–12 working days** (PO decision 14 Dec 2026; was 8–10), plus waiting for prints and reviewers | 2.0–2.4 |
| WP2 | Foundations: repo, Prisma schema + SQL migrations + constraint tests, DB roles (migrate/app) and privilege tests, Better Auth (OTP), env, CI (incl. CSP header test), Sentry, log drain, private + public Blob stores, spikes S2 (T5–T10), S3 (extended), S4, S8 | 2.0 |
| WP3 | Coded prototypes A, C, D, G with fixtures; PDFs/PNGs through the PoC renderer | 1.0 |
| — | Research support + builder skeleton (routing, checklist navigation, autosave framework) | 1.0 |
| WP4 | Walking skeleton: names → one event → design → preview → draft PDF/PNG → publish → admin approves → static guest page (Route Handler) → share, on a real phone | 1.0 |
| WP5 | Builder: every step, bilingual fields, validation, autosave/conflicts, local backup and draft handoff (`clientDraftId`), quarantine upload + finalize (private store, validation, re-encode, sweeper), mobile UX | 3.0 |
| WP6 | Rendering + Design 1: IDoc schema and assembler, section registry, web/print/image/OG compositions, static guest HTML with our own `<head>`, web and print shells, renderer interception, text-fit rules, typography goldens | 3.0 |
| WP7 | Publishing with approval (pending version; copy to public store on approval), draft and published exports, QR, share, dashboard, family review link (30-day expiry), two-phase archive, RSVP fake door | 1.5 |
| WP8 | Design 2 on every surface + goldens | 1.5 |
| WP9 | Admin (approval queue with checklist, lookup, takedown, legal hold, HELD media, reports, audit, TOTP 2FA), beta allowlist, deletion/purge/pruning/cleanup jobs, consent records, spend alerts, log-retention checks | 1.5 |
| WP10 | QA and hardening: device matrix, accessibility, performance budgets, print round 2, security-review fixes, render load test, backup/restore drill, runbooks | 1.5 |
| | **Total** | **≈ 19–19.5** |

- **Revision 2.2 additions are absorbed into the existing estimates.** These are draft exports, static guest HTML, quarantine with copy on approval, the approval queue and DB roles. The total stays ≈ 19 ew ⚠️.
- **This uses up the slack.** The ≤ 1 week of slack in §8 is now effectively consumed. Any further addition moves the beta date (§9, §13).

## 8. Roadmap A: solo engineer + contract designer
**Roadmap A was chosen** (PO decision 14 Dec 2026, #6). The table keeps the original baseline weeks. The approved calendar in §8.1 adds one week to every gate after Gate 1.

| Weeks | Engineer | Designer | Reviewers / others | Gate |
|---|---|---|---|---|
| W0 (prep) | Accounts, repo hygiene, PoC setup | Font shortlist | PO: decisions #3, #5, #6, #7 and the Revision 2.2 recommendations; recruit reviewers, print shops, participants | **Gate 0** |
| W1–W2 | WP1 PoC | Type tests | Reviewers: 2 Marathi, 1 Hindi, 1 Gujarati; print round 1; counsel engaged | **Gate 1** |
| W3–W4 | WP2 Foundations | Prototype designs A, C, D, G | PO: #2, #11, #13, #18 | — |
| W5 | WP3 Prototypes (code) | Prototype polish | Hindi/Gujarati stress-test review | **Gate 3** |
| W6 | Research support + builder skeleton | Study sessions | 12–20 participants, 2 print-shop owners; PO: #20 | **Gate 2** |
| W7 | WP4 Walking skeleton | Design Language v0.1 | PO: #1 (share URL) | **Gate 4** |
| W8–W10 | WP5 Builder | Design 1 specification | Marathi reviewers: packs and wording (W9–W10) | — |
| W11–W13 | WP6 Rendering + Design 1 | Design 1 QA; Design 2 specification | Marathi review: Design 1 text fit and print (W13) | — |
| W14–W15 | WP7 Publishing, exports, archive | Design 2 | PO: #10, #17 | — |
| W15–W16 | WP8 Design 2 | Design QA | Print round 2 (W16); counsel drafts due (W16) | — |
| W17–W18 | WP9 Admin, privacy, lifecycle | Final polish | Security review, 2–3 days (W17–W18); final Marathi review (W17) | — |
| W18–W19 | WP10 QA and hardening | Design QA | Counsel sign-off (incl. reviewer procedure); PO: #8, #9, #21 | — |
| W20 | Slack (≤ 1 week; effectively used by the 2.2 additions) | — | Beta families onboarded | **Gate 5** |

- **Estimate:** **18–20 weeks after the prep week**: 19 engineer-weeks of planned work plus ≤ 1 week of slack. **Since PO decision 14 Dec 2026, this becomes 19–21 weeks:** WP1 takes 10–12 days, and Gate 1 waits for physical prints. No slack absorbs the difference; the dates move (§8.1).
- **18 weeks** happens only if the work runs ahead of the breakdown.
- **Explicitly conditional** on §6 and §10.

### 8.1 Approved calendar (PO decision 14 Dec 2026, #6)
**Assumptions:**
- W1 starts Mon 4 Jan 2027.
- The designer, reviewers and print shops are booked by 31 Dec 2026.
- The PoC start is approved before 4 Jan 2027.
- Makar Sankranti (≈ 14–15 Jan ⚠️) may affect when reviewers are available.

| Gate | Original baseline | Approved date |
|---|---|---|
| Gate 0 Product decisions | W0 | **14 Dec 2026** (decided) |
| Gate 1 PoC | Fri 15 Jan 2027 (end of W2) | **Wed 20 Jan 2027** (range 19–22 Jan). PO review Thu 21 Jan. Remaining D-items decided by Fri 22 Jan |
| Gate 3 Foundations | Fri 5 Feb (end of W5) | **Fri 12 Feb 2027** |
| Gate 2 Creative direction | Fri 12 Feb (end of W6) | **Fri 19 Feb 2027**. Beta date confirmed or revised here |
| Gate 4 Walking skeleton | Fri 19 Feb (end of W7) | **Fri 26 Feb 2027** |
| Gate 5 Closed-beta go/no-go | 10–21 May (W19–W20) | **Target 17–28 May 2027. Committed by 30 Jun 2027** |

**PoC critical path** (working days; day 1 = Mon 4 Jan):

| Days | Work |
|---|---|
| 1–5 | Corpus and fixtures; render scripts; V/P/D automation; first renders |
| 6 (Mon 11 Jan) | Print files sent to both shops; screen outputs sent to reviewers |
| 6–10 | M1–M4, the link-preview tests (group I), the load test (group O); reviewers check the screen outputs |
| 8–9 | Prints ready ⚠️ |
| 10–11 | Prints couriered to remote reviewers ⚠️ |
| 11–12 | Physical print review and sign-off; report written |
| 13 (Wed 20 Jan) | Gate 1 report |

**Notes:**
- **Best case is Mon 18 Jan.** That needs both of these:
  - PoC preparation during the holiday W0, which needs the PoC start approved by about 21 Dec;
  - prints back within 2 days, with local reviewers.
- **No slack is left before the 17–28 May target.** Any one condition in §9 pushes the beta into June. The 30 June commitment keeps about 4–5 weeks of buffer.
- **The +1 week is a documented change** to the roadmap estimate (condition 7). It is not absorbed silently.
- **⚠️ Seasonal note (general observation):** recruit beta families with celebrations from June to October, not only weddings.

## 9. Conditions and slippage

| If… | Effect |
|---|---|
| The PoC fails for Marathi (font swap, pinned container, commissioned fixes) | +2–4 weeks |
| The designer is available less than the agreed profile (2–3 days a week until Gate 2; the agreed peak weeks after it), or SOW 2 is not taken up | +3–4 weeks |
| Native-review turnaround > 1 week per round | +1–2 weeks |
| Counsel deliverables arrive after W18 | The beta waits (Gate 5 needs sign-off) |
| Counsel's reviewer procedure for suspected illegal content is late | The beta runs without photo uploads (PO decision #19, decided) |
| Any further scope addition after Revision 2.2 | Moves the beta date, because the slack is already used |
| Scope is added | RSVP +2–3 weeks; each extra customer language +2 weeks + review; Marathi builder UI +1–1.5 weeks |
| Engineer illness or other disruption | No slack beyond 1 week; plan for 22–24 weeks if any one condition slips |

## 10. Work only people can do
Claude Code speeds up engineering. It does not replace any of this work.

| Role | What | When | Effort |
|---|---|---|---|
| Designer (contract) | Font selection, 4 prototypes, study, Design Language v0.1, 2 designs (web + print + image), print checks, design QA | W0–W19 | ≈ 33 person-days planned, cap 40. **2–3 days a week until Gate 2, then ≈ 1–2 days a week with named peak weeks.** Contract structure in §10.1 |
| Marathi reviewers (×2) | PoC corpus and outputs; packs and wording; Design 1 text fit and print; final review | W2, W9–10, W13, W17 | 4 rounds × 1–2 days each |
| Hindi and Gujarati reviewers (×1 each) | PoC L1 checks; prototype script stress test | W2, W5 | 1–2 days each |
| Print shops (×2) + home printer | Physical print checks | W2, W16 | 2 rounds |
| Indian counsel | [OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md) register: terms, privacy notice, policy wording, takedown and grievance process, DPDP / CERT-In / IT Rules | W2–W18 | Scope and budget: PO decision #11 |
| Security reviewer | Threat model + code review before beta; external pen test before public launch | W17–W18; Launch review | 2–3 days; pen test separately |
| Research participants | Creative study | W6 | 12–20 people + 2 print-shop owners |
| Product owner | Decisions ([OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md)), recruiting, moderating sessions, beta family recruitment and support | Throughout | Part-time, heavier at W0, W6, W19 |
| Chartered accountant | GST treatment | Before payments (not beta) | — |

### 10.1 Designer engagement (PO decision 14 Dec 2026, #5)
**One agreement with two statements of work (SOW). The day rate is pending a real quotation; no rate is assumed.**

| SOW | Weeks (approved calendar) | Days a week | Days | Deliverables |
|---|---|---|---|---|
| **SOW 1 (committed)** | W0 | ≈ 1 | 1 | Font shortlist (OFL only) |
| | W1–W3 | 2 | 4–5 | Type tests on the PoC fixtures; M4 human parity review; review of print round 1 |
| | W4–W5 | 3 | 6 | Prototype designs A, C, D (standalone and as a shared element) and G on fixtures F1–F3: mobile, A5 PDF, story PNG, OG |
| | W6 | 2 | 2 | Prototype polish; review of the Mudra seed sweep |
| | W7 | 2–3 | 2–3 | Study sessions; Gate 2 synthesis |
| | | | **≈ 16, cap 18** | Plus the handover package |
| **SOW 2 (option)** | W8 | 2 | 2 | Design Language v0.1 |
| | W9–W11 | 1 | 3 | Design 1 specification |
| | W12–W14 | 1.5 | 4–5 | Design 1 QA; Design 2 specification |
| | W15–W17 | 1.5–2 | 5 | Design 2; print round 2 |
| | W18–W20 | 1 | 3 | Final polish; design QA |
| | | | **≈ 17, cap 22** | |

**Contract terms:**
- **SOW 1 is paid at milestones:** fonts and type tests at Gate 1; prototype designs at the end of W6; study synthesis at Gate 2.
- **SOW 2 is an option.** Quenori takes it up within 5 working days of Gate 2. The weekly availability calendar is an annex. A reservation fee applies only if the designer asks for one.
- **Common terms:**
  - IP assigned to Quenori;
  - source files delivered at every milestone;
  - confidentiality;
  - OFL fonts only, unless the PO approves otherwise;
  - 4 weeks' notice either side ⚠️, with a handover obligation.

**If the designer becomes unavailable after Gate 2:**
- The SOW 1 handover package belongs to Quenori: source files, type specs, prototypes, study notes and the Design Language outline.
- A backup designer is identified during SOW 1, but not hired.
- The impact is +3–4 weeks (§9).
- Making Design 2 a variant of Design 1 because of availability is a scope change that needs PO approval.

## 11. Roadmap B: small team

- **W1–W2:** PoC (engineer 1) ‖ foundations (engineer 2) ‖ prototype designs.
- **W3–W4:** prototypes, study, Gate 2.
- **W5:** walking skeleton.
- **W5–W10:** builder (engineer 2) ‖ rendering and designs (engineer 1).
- **W10–W12:** publishing, admin, QA.
- **Gate 5:** at **W12–W14** as written. That date is not reconciled with the counsel deadline (W16) or the compressed review rounds, and it also needs a hire (≈ 3–6 weeks ⚠️). **Not chosen** (PO decision 14 Dec 2026, #6). Revisit only if Gate 1 or Gate 2 slips by ≥ 2 weeks.
- **The floor is set by human review rounds** (native review, print, counsel). They don't compress with more engineers.

## 12. Sequential versus parallel work

- **Must be sequential:**
  - PoC → any production rendering code;
  - Gate 2 → design implementation;
  - schema and migrations → builder;
  - decision #1 → the first printed QR code;
  - counsel sign-off → beta invitations.
- **Can run in parallel:**
  - designer prototypes ‖ foundations;
  - counsel ‖ engineering from W2;
  - reviewer recruiting ‖ PoC;
  - pack content (PO + reviewers) ‖ builder.

## 13. Roadmap risks

| Risk | Mitigation |
|---|---|
| PoC failure | Starts W1; stop-and-escalate rule ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)) |
| Designer availability | Contract signed at W0 with dates |
| Reviewer delays | Recruit 3 Marathi reviewers for 2 slots |
| Counsel delay | Engaged at W2 with deadline W16 |
| Scope creep | Frozen scope; additions follow §9 costs |
| Over-trusting generated code | Mandatory review; tests and CI gates; security review |
| Vendor price changes | Quarterly review ([INFRASTRUCTURE-AND-COST-MODEL §12](INFRASTRUCTURE-AND-COST-MODEL.md)) |
| Slack used up by the Revision 2.2 additions | Any new addition needs a PO decision with its date impact; cut candidates agreed in advance (for example, the RSVP fake door) |
| Guest-page Route Handler fails a must-pass test (M1–M4) | Gate 1 does not pass. Alternatives are documented with residual risks and the PO decides (condition 4); schedule impact depends on the choice ⚠️ |
| Admin approval becomes a bottleneck in the beta | ≈ 5 minutes per submission at beta volume ⚠️; PO decision #18 sets the wording and checklist |

## 14. Validation gates
Revision 2.2 numbers the gates 0–5 in the order they are planned. The older names map as follows: G1 → Gate 1, F → Gate 3, G2 → Gate 2, WS → Gate 4, G3 → Gate 5, G4 → Launch review ([README glossary](README.md#glossary-of-identifiers)).

Gate 3 ends at W5 and Gate 2 at W6 in the baseline; the approved dates are 12 Feb and 19 Feb 2027 (§8.1). They run in parallel, so the numbers follow the dependency order rather than the calendar.

| Gate | When | Exit criteria |
|---|---|---|
| **Gate 0** Product decisions | W0 (decided 14 Dec 2026) | PO decisions #3, #5, #6 and #7 made (**done 14 Dec 2026**). **D42 accepted. D39, D40 and D47 authorised for testing in the PoC, not accepted.** The other Revision 2.2 recommendations are decided by their need-by dates: D41, D43–D46 and D48–D52 at the Gate 1 review, before WP2 schema work. (This replaces "D39–D52 decided at W0", PO decision 14 Dec 2026, condition 1.) Designer contract signed. Recruitment of reviewers, print shops and participants under way. PoC spending ceilings set ([INFRASTRUCTURE-AND-COST-MODEL §14](INFRASTRUCTURE-AND-COST-MODEL.md)) |
| **Gate 1** PoC exit | Wed 20 Jan 2027 (baseline end of W2) | A host passes groups V, P, N, R, I, O and **D** (draft path and renderer isolation) for Marathi and English. L1 results for Hindi and Gujarati are recorded; L1 is not beta approval for those languages. Extraction metrics are reported for PO decision #15 ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)). **Guest-page must-pass tests M1–M4** pass. If one fails, Gate 1 is not passed until the product owner approves a documented alternative; no criterion is waived silently ([SYSTEM-ARCHITECTURE §6.3](SYSTEM-ARCHITECTURE.md)) |
| **Gate 3** Foundations exit | 12 Feb 2027 (baseline end of W5) | Migrations apply to a fresh Neon branch, `prisma migrate diff` is empty and constraint tests pass, including pending-version and review-state checks. **DB roles:** the app role is denied UPDATE/TRUNCATE on versions and DELETE on slugs and audit, which tests prove. Spike **S2 T5–T10** passes (a failure is handled like M1–M4: documented alternatives, PO decision). Spike **S3 (extended)** shows the private store is unreachable without auth, token ownership holds, the validation limits work, the sweeper runs and delete-to-404 latency is measured. S4 and S8 are closed. The CSP header test runs in CI. OTP sign-in works |
| **Gate 2** Creative direction | 19 Feb 2027 (baseline end of W6) | The weighted decision rule ([UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md)) picks the **two MVP design experiences** (PO decision #20), recorded as an ADR. Design Language v0.1 started |
| **Gate 4** Walking skeleton | 26 Feb 2027 (baseline end of W7) | On a real phone: Create → names → event → design → preview → PDF → PNG → **Publish → admin approves** → WhatsApp share, with the canonical share URL (PO decision #1). Also the **draft-export-only journey**: a PDF without a QR code, with nothing published |
| **Gate 5** Closed-beta go/no-go | Target 17–28 May 2027; committed by 30 Jun 2027 (baseline W19–W20) | Scope complete. Typography and print reviews signed off. Security review done, including CSP. **The admin approval queue is live** (checklist per PO decision #18). Counsel sign-off on the terms, privacy notice and policy ⚖️. **A counsel-reviewed procedure for suspected illegal content exists; otherwise photo uploads are disabled** (PO decision #19, decided). Spend alerts and log retention verified. Restore drill done, including the replay of deletions |
| **Launch review** Public-launch decision | After the beta | H1–H5 results. Pen test. CSAM hash matching plus counsel advice before uploads open wider ⚖️. Whether approval before publication continues (DEFERRED). OTP bot protection. DPDP readiness. Remaining infrastructure triggers reviewed ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)) |
