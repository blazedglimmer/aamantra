# MVP scope and roadmap

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. Scope summary
- **The MVP** is an invite-only closed beta for 30–50 families. They create a wedding, engagement or custom celebration in **English and/or Marathi**, choose one of **two designs**, and publish:
  - a static guest page;
  - PDFs (A5, A4), PNGs (story, portrait) and QR codes;
  - a WhatsApp-ready share link.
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
- **Before public launch, not beta:** automated CSAM scanning and an external pen test ⚖️.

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
  - a `renderToPdf(url, preset)` / `renderToImage()` interface, so the Chromium host can change;
  - a storage adapter (`put`, `url`, `delete`), so Blob can be swapped for R2.

## 5. Critical path

1. **PoC** (G1, W2).
2. **Foundations** (F, W5), running alongside **prototypes and the creative study** (G2, W6).
3. **Walking skeleton** (WS, W7).
4. **Builder** (W8–W10).
5. **Rendering and Design 1** (W11–W13).
6. **Publishing, exports and archive** (W14–W15).
7. **Design 2** (W15–W16).
8. **Admin, privacy and lifecycle** (W17–W18).
9. **QA and hardening** (W18–W19).
10. **Beta go/no-go** (G3, W19–W20).

**Human gates on the path:**
- native review at G1 and G3;
- the creative study at G2;
- counsel sign-off at G3.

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
| WP1 | PoC: corpus, render scripts A/B/C/N1/N2, automated checks V/P/X/I/O, device tests, report | 2.0 |
| WP2 | Foundations: repo, Prisma schema + SQL migrations + constraint tests, Better Auth (OTP), env, CI, Sentry, log drain, spikes S2–S4, S8 | 2.0 |
| WP3 | Coded prototypes A, C, D, G with fixtures; PDFs/PNGs through the PoC renderer | 1.0 |
| — | Research support + builder skeleton (routing, checklist navigation, autosave framework) | 1.0 |
| WP4 | Walking skeleton: names → one event → publish → static page → PDF → share, on a real phone | 1.0 |
| WP5 | Builder: every step, validation, autosave/conflicts, local backup, upload + finalize, mobile UX | 3.0 |
| WP6 | Rendering + Design 1: IDoc schema and assembler, section registry, web/print/image/OG compositions, text-fit rules, typography goldens | 3.0 |
| WP7 | Publishing, exports, QR, share, dashboard, family review link, archive ZIP, RSVP fake door | 1.5 |
| WP8 | Design 2 on every surface + goldens | 1.5 |
| WP9 | Admin (lookup, takedown, legal hold, reports, audit, TOTP 2FA), beta allowlist, deletion/purge/pruning/cleanup jobs, consent records, spend alerts, log-retention checks | 1.5 |
| WP10 | QA and hardening: device matrix, accessibility, performance budgets, print round 2, security-review fixes, render load test, backup/restore drill, runbooks | 1.5 |
| | **Total** | **≈ 19** |

## 8. Roadmap A: solo engineer + contract designer

| Weeks | Engineer | Designer | Reviewers / others | Gate |
|---|---|---|---|---|
| W0 (prep) | Accounts, repo hygiene, PoC setup | Font shortlist | PO: decisions #3, #5, #6, #7; recruit reviewers, print shops, participants | — |
| W1–W2 | WP1 PoC | Type tests | Reviewers: 2 Marathi, 1 Hindi, 1 Gujarati; print round 1; counsel engaged | **G1** |
| W3–W4 | WP2 Foundations | Prototype designs A, C, D, G | PO: #2, #11, #13 | — |
| W5 | WP3 Prototypes (code) | Prototype polish | Hindi/Gujarati stress-test review | **F** |
| W6 | Research support + builder skeleton | Study sessions | 12–20 participants, 2 print-shop owners | **G2** |
| W7 | WP4 Walking skeleton | Design Language v0.1 | PO: #1 (share URL) | **WS** |
| W8–W10 | WP5 Builder | Design 1 specification | Marathi reviewers: packs and wording (W9–W10) | — |
| W11–W13 | WP6 Rendering + Design 1 | Design 1 QA; Design 2 specification | Marathi review: Design 1 text fit and print (W13) | — |
| W14–W15 | WP7 Publishing, exports, archive | Design 2 | PO: #10, #16 | — |
| W15–W16 | WP8 Design 2 | Design QA | Print round 2 (W16); counsel drafts due (W16) | — |
| W17–W18 | WP9 Admin, privacy, lifecycle | Final polish | Security review, 2–3 days (W17–W18); final Marathi review (W17) | — |
| W18–W19 | WP10 QA and hardening | Design QA | Counsel sign-off; PO: #8, #9 | — |
| W20 | Slack (≤ 1 week) | — | Beta families onboarded | **G3** |

- **Estimate:** **18–20 weeks after the prep week**: 19 engineer-weeks of planned work plus ≤ 1 week of slack.
- **18 weeks** happens only if the work runs ahead of the breakdown.
- **Explicitly conditional** on §6 and §10.

## 9. Conditions and slippage

| If… | Effect |
|---|---|
| The PoC fails for Marathi (font swap, pinned container, commissioned fixes) | +2–4 weeks |
| The designer is available < 2 days a week | +3–4 weeks |
| Native-review turnaround > 1 week per round | +1–2 weeks |
| Counsel deliverables arrive after W18 | The beta waits (G3 needs sign-off) |
| Scope is added | RSVP +2–3 weeks; each extra customer language +2 weeks + review; Marathi builder UI +1–1.5 weeks |
| Engineer illness or other disruption | No slack beyond 1 week; plan for 22–24 weeks if any one condition slips |

## 10. Work only people can do
Claude Code speeds up engineering. It does not replace any of this work.

| Role | What | When | Effort |
|---|---|---|---|
| Designer (contract) | Font selection, 4 prototypes, study, Design Language v0.1, 2 designs (web + print + image), print checks, design QA | W0–W19 | ≈ 30–40 person-days; ≥ 2 days a week |
| Marathi reviewers (×2) | PoC corpus and outputs; packs and wording; Design 1 text fit and print; final review | W2, W9–10, W13, W17 | 4 rounds × 1–2 days each |
| Hindi and Gujarati reviewers (×1 each) | PoC L1 checks; prototype script stress test | W2, W5 | 1–2 days each |
| Print shops (×2) + home printer | Physical print checks | W2, W16 | 2 rounds |
| Indian counsel | [OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md) register: terms, privacy notice, policy wording, takedown and grievance process, DPDP / CERT-In / IT Rules | W2–W18 | Scope and budget: PO decision #11 |
| Security reviewer | Threat model + code review before beta; external pen test before public launch | W17–W18; G4 | 2–3 days; pen test separately |
| Research participants | Creative study | W6 | 12–20 people + 2 print-shop owners |
| Product owner | Decisions ([OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md)), recruiting, moderating sessions, beta family recruitment and support | Throughout | Part-time, heavier at W0, W6, W19 |
| Chartered accountant | GST treatment | Before payments (not beta) | — |

## 11. Roadmap B: small team

- **W1–W2:** PoC (engineer 1) ‖ foundations (engineer 2) ‖ prototype designs.
- **W3–W4:** prototypes, study, G2.
- **W5:** walking skeleton.
- **W5–W10:** builder (engineer 2) ‖ rendering and designs (engineer 1).
- **W10–W12:** publishing, admin, QA.
- **G3:** at **W12–W14**.
- **The floor is set by human review rounds** (native review, print, counsel). They don't compress with more engineers.

## 12. Sequential versus parallel work

- **Must be sequential:**
  - PoC → any production rendering code;
  - G2 → design implementation;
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

## 14. Validation gates
| Gate | When | Exit criteria |
|---|---|---|
| **G1** PoC exit | End of W2 | A host passes groups V, P, N, R, I and O for Marathi and English; L1 results for Hindi and Gujarati recorded; extraction metrics reported for PO decision #15 ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)) |
| **F** Foundations exit | End of W5 | Migrations apply to a fresh Neon branch; `prisma migrate diff` is empty; constraint tests pass; spikes S2, S3, S4 and S8 closed; OTP sign-in works |
| **G2** Creative direction | End of W6 | The study decision rule picks a lead direction (or a hybrid on evidence), recorded as an ADR; Design Language v0.1 started |
| **WS** Walking skeleton | End of W7 | On a real phone: names → one event → publish → static guest page → PDF → WhatsApp share, with the canonical share URL (PO decision #1) |
| **G3** Closed-beta go/no-go | W19–W20 | Scope complete; typography and print reviews signed off; security review done; counsel sign-off on terms, privacy notice and policy ⚖️; spend alerts and log retention verified; restore drill done |
| **G4** Public-launch decision | After the beta | H1–H5 results; pen test; CSAM scanning ⚖️; OTP bot protection; DPDP readiness; remaining infrastructure triggers reviewed ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)) |
