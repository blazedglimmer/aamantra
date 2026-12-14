# Aamantra planning documents

> **Aamantra by Quenori** makes digital invitations, wedding patrikas and celebration experiences. India is the first market.
> **Status:** Revision 2.2 is the **approved planning and architecture baseline** (13 Dec 2026), subject to seven conditions ([OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md)). **Gate 0 was decided on 14 Dec 2026**: decisions #3, #5, #6 and #7, and D42 accepted. The other items in D39–D52 remain **RECOMMENDED** until approved individually. **Implementation has not started**; the start of the rendering PoC still needs approval.

These documents describe what the MVP is, how it will be built, what it will cost, and what is still undecided. They were produced through three planning rounds, a final consistency review (2.1) and a product-decision and technical-risk pass (2.2). [ARCHITECTURE-REVIEW](ARCHITECTURE-REVIEW.md) has the history.

**The product in one line:** create one celebration once → get an exceptional digital invitation → get a beautiful printable patrika → share everything easily.

**The rule behind every decision:** design for expansion; implement only what the proposition needs.

## Documents

| # | Document | Read it for | Main readers |
|---|---|---|---|
| 1 | [PRODUCT-REQUIREMENTS](PRODUCT-REQUIREMENTS.md) | Proposition, language strategy, what the MVP must prove, functional requirements, product assumptions | Everyone |
| 2 | [ARCHITECTURE-REVIEW](ARCHITECTURE-REVIEW.md) | Why the architecture looks the way it does: revision history, corrections, consistency checks | Product owner, engineers |
| 3 | [SYSTEM-ARCHITECTURE](SYSTEM-ARCHITECTURE.md) | Components, infrastructure classes and triggers, core flows, modules, URLs, routes, environments, CI | Engineers |
| 4 | [DATABASE-DESIGN](DATABASE-DESIGN.md) | Domain model, ER diagram, complete Prisma schema, migrations, deletion semantics, constraint tests | Engineers, security reviewer |
| 5 | [INVITATION-RENDERING-ENGINE](INVITATION-RENDERING-ENGINE.md) | The rendering proof of concept, acceptance criteria, renderer choice, rendering contract | Engineers, designer, native reviewers |
| 6 | [MEDIA-AND-EXPORT-ARCHITECTURE](MEDIA-AND-EXPORT-ARCHITECTURE.md) | Photo pipeline, exports, QR, archive download, compaction, media lifecycle | Engineers |
| 7 | [UX-AND-DESIGN-DIRECTION](UX-AND-DESIGN-DIRECTION.md) | Design principles, seven creative directions, prototype study, builder and guest experience | Designer, product owner |
| 8 | [SECURITY-AND-PRIVACY](SECURITY-AND-PRIVACY.md) | Security baseline, privacy defaults, abuse handling, logging, beta vs public-launch obligations | Engineers, security reviewer, counsel |
| 9 | [INFRASTRUCTURE-AND-COST-MODEL](INFRASTRUCTURE-AND-COST-MODEL.md) | Verified prices, cost scenarios, retention effect, availability/archive/deletion policy, guardrails | Product owner, engineers, counsel |
| 10 | [MVP-SCOPE-AND-ROADMAP](MVP-SCOPE-AND-ROADMAP.md) | What is deferred and why, future-ready hooks, work breakdown, roadmaps, people needed, gates | Product owner, everyone planning time |
| 11 | [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md) | The decision register (D1–D52) and ADR-001 to ADR-023 | Engineers |
| 12 | [OPEN-QUESTIONS-AND-RISKS](OPEN-QUESTIONS-AND-RISKS.md) | Product-owner decisions, material risks, technical spikes, legal review register | Product owner, counsel |

**Suggested reading order:**
- **New to the project:** 1 → 10 → 3 → 12.
- **Building it:** 3 → 4 → 5 → 6 → 11.
- **Reviewing legal or privacy questions:** 8 → 9 (§11) → 12 (§4).

## Conventions
**Status vocabulary** (Revision 2.2). Every decision, register row and open item carries one of these:

| Status | Meaning |
|---|---|
| **ACCEPTED** | Approved by the product owner (in the Revision 2.1 baseline or later). It may still be validated at the gate named |
| **RECOMMENDED** | Our recommendation, written into the design. Not yet approved; it becomes ACCEPTED when the product owner approves the revision that contains it |
| **PENDING PRODUCT OWNER DECISION** | Only the product owner can decide. Until then, the proposed default is used for planning only |
| **PENDING TECHNICAL VALIDATION** | Depends on a fact that a spike, the PoC or a test must prove. Not to be relied on until it passes |
| **PENDING SPECIALIST VALIDATION** | Needs Indian counsel, the security reviewer, native reviewers or another specialist. Nothing here is a legal conclusion |
| **DEFERRED** | Deliberately not in the MVP; the trigger that brings it back is stated |

**Markers:**
- **⚖️ Pending Indian counsel review.** A kind of PENDING SPECIALIST VALIDATION. Nobody relies on a marked statement until counsel confirms it.
- **⚠️ Assumption or estimate.** Never a quote or a guarantee.
- **🔍 Fact still to verify.** A kind of PENDING TECHNICAL VALIDATION, usually closed by a spike.
- **Cross-references** use `DOCUMENT §n`; section numbers are per document.
- **Updating:** when a decision is made or a fact is verified, update the document that owns it and the decision register, and add a line to the revision history below.

**Canonical sources.** Each policy is written in full in one place only; every other document links to it.

| Policy | Canonical source |
|---|---|
| Availability, renewal, archive, deletion and shutdown (customer-facing) | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) |
| Deletion, retention and lifecycle (row-level enforcement) | [DATABASE-DESIGN §7](DATABASE-DESIGN.md) |
| Upload policy, private quarantine and limits | [MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md) |
| Exports, including draft exports | [MEDIA-AND-EXPORT-ARCHITECTURE §4](MEDIA-AND-EXPORT-ARCHITECTURE.md) |
| Content Security Policy and security baseline | [SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md) |
| Controlled publication, moderation and takedown | [SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md) |
| Guest-page architecture and its acceptance test (S2) | [SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md) |
| Language levels and bilingual authoring | [PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md) |
| View counting | [SECURITY-AND-PRIVACY §3](SECURITY-AND-PRIVACY.md) |
| Validation gates | [MVP-SCOPE-AND-ROADMAP §14](MVP-SCOPE-AND-ROADMAP.md) |
| Open decisions, spikes and legal questions | [OPEN-QUESTIONS-AND-RISKS](OPEN-QUESTIONS-AND-RISKS.md) |

## Glossary of identifiers
| Identifier | Meaning | Defined in |
|---|---|---|
| D1–D52 | Architecture decisions (D24 merged into D20; D39–D52 added in 2.2) | [ARCHITECTURE-DECISION-RECORDS §2](ARCHITECTURE-DECISION-RECORDS.md) |
| ADR-001–023 | Architecture decision records (ADR-021–023 added in 2.2) | [ARCHITECTURE-DECISION-RECORDS §3](ARCHITECTURE-DECISION-RECORDS.md) |
| #1–#21 | Product-owner decisions (#16 retired in 2.2) | [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md) |
| Gate 0–5, Launch review | Validation gates: **Gate 0** product decisions (W0; decided 14 Dec 2026); **Gate 1** Indic rendering/export PoC (20 Jan 2027); **Gate 2** design prototypes (19 Feb 2027); **Gate 3** architecture foundation (12 Feb 2027); **Gate 4** walking skeleton (26 Feb 2027); **Gate 5** closed-beta go/no-go (target 17–28 May 2027, committed by 30 Jun 2027). Dates are from the approved calendar; baseline weeks were W0, W2, W6, W5, W7 and W19–20; **Launch review** public-launch decision after the beta. Revision 2.1 names: G1 → Gate 1, F → Gate 3, G2 → Gate 2, WS → Gate 4, G3 → Gate 5, G4 → Launch review | [MVP-SCOPE-AND-ROADMAP §14](MVP-SCOPE-AND-ROADMAP.md) |
| W0–W20 | Roadmap weeks (W0 is a preparation week). Week numbers in these documents are the original baseline. Since 14 Dec 2026, every gate after Gate 1 is one week later; the dated calendar is canonical | [MVP-SCOPE-AND-ROADMAP §8.1](MVP-SCOPE-AND-ROADMAP.md) |
| WP1–WP10 | Work packages | [MVP-SCOPE-AND-ROADMAP §7](MVP-SCOPE-AND-ROADMAP.md) |
| H1–H5 | MVP hypotheses | [PRODUCT-REQUIREMENTS §4](PRODUCT-REQUIREMENTS.md) |
| P1–P8 | Product assumptions | [PRODUCT-REQUIREMENTS §7](PRODUCT-REQUIREMENTS.md) |
| L1–L3 | Language support levels | [PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md) |
| S1–S9 | Technical spikes | [OPEN-QUESTIONS-AND-RISKS §3](OPEN-QUESTIONS-AND-RISKS.md) |
| M1–M4, T5–T10 | Guest-page acceptance tests (spike S2) | [SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md) |
| V, P, X, N, R, I, O, D | Rendering acceptance-criteria groups (D, added in 2.2: draft path and renderer isolation) | [INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md) |
| F1–F6 | Test celebrations (fixtures) | [DATABASE-DESIGN §8](DATABASE-DESIGN.md) |
| A1–A12 | Cost-model usage assumptions | [INFRASTRUCTURE-AND-COST-MODEL §2](INFRASTRUCTURE-AND-COST-MODEL.md) |
| IDoc | The versioned invitation document every output is rendered from | [INVITATION-RENDERING-ENGINE §9](INVITATION-RENDERING-ENGINE.md) |
| PO | Product owner | — |

## Where things stand
- **Revision 2.2 is the approved planning and architecture baseline** (13 Dec 2026), with seven conditions recorded in [OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md). D39–D52 stay **RECOMMENDED** until the product owner approves each one (D42 was accepted on 14 Dec 2026). No application implementation starts before the rendering PoC is approved.
- **Gate 0 was decided on 14 Dec 2026** (#3, #5, #6, #7; D42 accepted; D39, D40 and D47 authorised for testing only). Details in [OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md). The remaining decisions are listed in [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md).
- **First technical step:** the rendering and export proof of concept ([INVITATION-RENDERING-ENGINE](INVITATION-RENDERING-ENGINE.md)), from 4 Jan 2027, together with the guest-page must-pass tests M1–M4 ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md)). Both end at Gate 1 on 20 Jan 2027.
- **The rendering PoC was authorised by the PO on 14 Dec 2026**, after two clarifications: separate Vercel and Cloudflare controls inside a dedicated PoC Vercel team, and the budget split (₹60,000 for reviewers, printing, courier and devices; designer SOW 1 capped separately; SOW 2 not approved). It runs under `poc/rendering/` on the single `main` branch (PO decision 14 Dec 2026: one branch only; the former isolated `poc/rendering` branch was consolidated into `main` by copying) and stops at the Gate 1 report. **Gate 1 decisions of 14 Dec 2026** (renderer D53, P3, QR, Indic typography, D2 wording, #15) are logged in [OPEN-QUESTIONS-AND-RISKS §6](OPEN-QUESTIONS-AND-RISKS.md); Gate 1 itself remains open. Budget and ceilings are in [INFRASTRUCTURE-AND-COST-MODEL §14](INFRASTRUCTURE-AND-COST-MODEL.md); environment safety rules are in [INVITATION-RENDERING-ENGINE §8.1](INVITATION-RENDERING-ENGINE.md).

## Revision history
| Date | Revision | Change |
|---|---|---|
| Dec 2026 | 1 | Discovery, architecture and technical planning. Over-built the first release |
| Dec 2026 | 2 | Lean MVP, three creative directions to prototype, staged infrastructure, rendering PoC, separated cost model, two roadmaps |
| 13 Dec 2026 | 2.1 | Final consistency review: language levels, PoC criteria, availability policy, validated schema, reconciled costs, roadmap feasibility. Approved; these documents generated |
| 13 Dec 2026 | 2.2 | Product decisions and technical risk closure, edited in place: draft exports without publishing (D39); a guest-page CSP without `'unsafe-inline'` via a static-HTML Route Handler, pending validation (D40); a beta upload policy with private quarantine storage (D41, D51); controlled publication with admin approval in the beta (D52); two MVP design experiences and weighted criteria (D42); privacy-preserving view counting (D43); draft handoff (D44); bilingual authoring (D45); hosting-policy wording fixes; a two-phase archive (D46); renderer isolation, review-link expiry, DB role privileges and restore replay (D47–D50); Gates 0–5; a status vocabulary; canonical sources. Approved as the baseline on 13 Dec 2026, with seven conditions |
| 14 Dec 2026 | 2.2 (Gate 0) | Gate 0 decisions recorded: #3, #5, #6, #7; D42 accepted; D39, D40 and D47 authorised for testing only; need-by dates for the other D-items; approved calendar (Gate 1 on 20 Jan 2027, later gates +1 week, beta target 17–28 May 2027, committed by 30 Jun 2027); designer SOW structure; Gate 1 criteria clarifications; PoC budget and ceilings; PoC environment safety. Later the same day: spending clarifications (INFRASTRUCTURE-AND-COST-MODEL §14.1) and authorisation of the rendering PoC |
| 14 Dec 2026 | 2.2 (Gate 1 decisions) | D53 accepted (framework-independent composition renderer, ADR-024) and M1 wording revised; P3 tolerance ±0.1 pt confirmed, P3 stays FAIL, no post-processing; `lean-qr` 2.7.4 for PoC QR tests; Indic typography rules (no Hind Vadodara, no OS font fallback, `lang` on every text container); D2 rationale wording; #15 decided for PoC fixtures; single-`main`-branch policy. Gate 1 not passed |
| 14 Dec 2026 | 2.2 (Gate 1 follow-up) | Single-branch delivery (D54, ADR-025): per-PR previews replaced by an isolated staging environment deployed from `main`; production only by approved promotion of a verified SHA (SYSTEM-ARCHITECTURE §7). `zxing-wasm` 3.1.9 approved as a pinned PoC devDependency for QR decoding tests. Physical print validation approved within the ₹60,000 budget; P3 stays FAIL. Documentation only; nothing deployed |
