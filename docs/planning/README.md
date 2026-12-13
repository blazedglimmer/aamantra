# Aamantra planning documents

> **Aamantra by Quenori** makes digital invitations, wedding patrikas and celebration experiences. India is the first market.
> **Status:** approved architecture plan, Revision 2.1 (13 Dec 2026). **Implementation has not started.**

These documents describe what the MVP is, how it will be built, what it will cost, and what is still undecided. They were produced through three planning rounds and a final consistency review. [ARCHITECTURE-REVIEW](ARCHITECTURE-REVIEW.md) has the history.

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
| 11 | [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md) | The decision register (D1–D38) and ADR-001 to ADR-020 | Engineers |
| 12 | [OPEN-QUESTIONS-AND-RISKS](OPEN-QUESTIONS-AND-RISKS.md) | Product-owner decisions, material risks, technical spikes, legal review register | Product owner, counsel |

**Suggested reading order:**
- **New to the project:** 1 → 10 → 3 → 12.
- **Building it:** 3 → 4 → 5 → 6 → 11.
- **Reviewing legal or privacy questions:** 8 → 9 (§11) → 12 (§4).

## Conventions
- **⚖️ Pending Indian counsel review.** Nobody relies on a marked statement until counsel confirms it.
- **⚠️ Assumption or estimate.** Never a quote or a guarantee.
- **🔍 Fact still to verify.** Usually closed by a technical spike.
- **"Proposed: pending product owner"** marks every decision that only the product owner can make. Until it is decided, the proposed default is used for planning only.
- **Cross-references** use `DOCUMENT §n`; section numbers are per document.
- **Updating:** when a decision is made or a fact is verified, update the document that owns it and the decision register, and add a line to the revision history below.

## Glossary of identifiers
| Identifier | Meaning | Defined in |
|---|---|---|
| D1–D38 | Architecture decisions (D24 merged into D20) | [ARCHITECTURE-DECISION-RECORDS §2](ARCHITECTURE-DECISION-RECORDS.md) |
| ADR-001–020 | Architecture decision records | [ARCHITECTURE-DECISION-RECORDS §3](ARCHITECTURE-DECISION-RECORDS.md) |
| #1–#16 | Product-owner decisions | [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md) |
| G1, F, G2, WS, G3, G4 | Validation gates: PoC exit (W2), foundations exit (W5), creative direction (W6), walking skeleton (W7), closed-beta go/no-go, public-launch decision | [MVP-SCOPE-AND-ROADMAP §14](MVP-SCOPE-AND-ROADMAP.md) |
| W0–W20 | Roadmap weeks (W0 is a preparation week) | [MVP-SCOPE-AND-ROADMAP §8](MVP-SCOPE-AND-ROADMAP.md) |
| WP1–WP10 | Work packages | [MVP-SCOPE-AND-ROADMAP §7](MVP-SCOPE-AND-ROADMAP.md) |
| H1–H5 | MVP hypotheses | [PRODUCT-REQUIREMENTS §4](PRODUCT-REQUIREMENTS.md) |
| P1–P8 | Product assumptions | [PRODUCT-REQUIREMENTS §7](PRODUCT-REQUIREMENTS.md) |
| L1–L3 | Language support levels | [PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md) |
| S1–S9 | Technical spikes | [OPEN-QUESTIONS-AND-RISKS §3](OPEN-QUESTIONS-AND-RISKS.md) |
| V, P, X, N, R, I, O | Rendering acceptance-criteria groups | [INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md) |
| F1–F6 | Test celebrations (fixtures) | [DATABASE-DESIGN §8](DATABASE-DESIGN.md) |
| A1–A12 | Cost-model usage assumptions | [INFRASTRUCTURE-AND-COST-MODEL §2](INFRASTRUCTURE-AND-COST-MODEL.md) |
| IDoc | The versioned invitation document every output is rendered from | [INVITATION-RENDERING-ENGINE §9](INVITATION-RENDERING-ENGINE.md) |
| PO | Product owner | — |

## Where things stand
- **Recommendation of the final review:** ready for planning documentation (these documents).
- **Before implementation:** seven product-owner decisions must be settled in the first weeks: #3, #5, #6 and #7 at W0; #11 and #2 by W2–W3; #1 before W7. See [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md).
- **First technical step after those decisions:** the rendering proof of concept ([INVITATION-RENDERING-ENGINE](INVITATION-RENDERING-ENGINE.md)), weeks W1–W2.

## Revision history
| Date | Revision | Change |
|---|---|---|
| Dec 2026 | 1 | Discovery, architecture and technical planning. Over-built the first release |
| Dec 2026 | 2 | Lean MVP, three creative directions to prototype, staged infrastructure, rendering PoC, separated cost model, two roadmaps |
| 13 Dec 2026 | 2.1 | Final consistency review: language levels, PoC criteria, availability policy, validated schema, reconciled costs, roadmap feasibility. Approved; these documents generated |
