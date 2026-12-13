# Architecture review

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. Purpose and history
This document records how the architecture was reached and checked, so later changes can be judged against the reasons.

| Revision | What happened |
|---|---|
| 1 | Full discovery and architecture. It over-built the first release: a workflow engine, four Cloudflare products, entitlements and RSVP before any family had published anything |
| 2 | Cut down to a lean MVP: three creative directions to prototype, infrastructure classified by stage, a rendering proof of concept, separated costs, two roadmaps |
| 2.1 | The product owner's final consistency review checked seven areas without redesigning anything: language strategy, PoC acceptance criteria, hosting and fairness wording, database model, cost arithmetic, roadmap feasibility, cross-section consistency. Approved on 13 Dec 2026 |

## 2. Self-critique of Revision 1

1. **Infrastructure ran ahead of validation.** The Workflow SDK, four Cloudflare products, entitlement grants and a usage ledger would all have been running before the first family published anything.
2. **The MVP mixed the proposition with the platform.** RSVP, native video, music, collaboration, circles and offline sync don't test whether families value "one source → invitation + patrika".
3. **The creative recommendation came too early.** "Jeevant Patrika" was chosen without comparison, and it drifted toward what the market already sells.
4. **Rendering correctness was argued, not proven.** The Chromium host, the fonts and whether PDF extraction quality is acceptable all have to be measured.
5. **"Hosting forever" was an unbounded promise:** in money, in maintenance, and in law (DPDP storage limitation ⚖️).
6. **Abstraction ran ahead of need.** Sixteen modules, an ops-outbox sync protocol and immutable grant tables are enterprise patterns for a product with zero users.
7. **Kept, because they are cheap now and expensive to retrofit:**
   - static guest pages;
   - immutable versions;
   - Chromium for Indic output;
   - provider-agnostic media references;
   - the inclusive family model;
   - privacy by default;
   - the fairness principle (final wording in [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)).

## 3. Corrections made in the final consistency review (Revision 2.1)

**1. Language strategy ([PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md))**
- Language support is now split into three levels:
  - engine-validated: Marathi, Hindi, Gujarati, English;
  - customer content at beta: English, Marathi;
  - builder UI at beta: English.

  Revision 2 promised all four content languages at launch without reviewed packs behind them.
- Prototype fixtures and research participants now use English and Marathi. Hindi and Gujarati appear only as internal script stress tests.
- Which languages customers can use is a config flag over a four-value `Locale` enum. Releasing Hindi or Gujarati needs packs and review, not a migration.

**2. PoC acceptance criteria ([INVITATION-RENDERING-ENGINE §5–6](INVITATION-RENDERING-ENGINE.md))**
- The single "100% glyph-ID match" criterion is replaced by seven groups: visual shaping, PDF structure, Unicode extraction, native review, physical print, images/previews and operations.
- Glyph comparison becomes a triage signal, and its limits are documented.
- Extraction accuracy becomes a measured metric with a threshold the PO sets. Visual correctness stays mandatory.
- PoC reviewers: 2 for Marathi (customer standard); 1 each for Hindi and Gujarati (engine validation).

**3. Hosting and fairness ([INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md))**
- "Kept as long as you want" is gone. The policy now states each of these separately:
  - minimum availability (≥ 3 years after the last event);
  - an optional, free annual renewal;
  - archive rights;
  - owner deletion and account deletion;
  - legal and abuse takedowns;
  - service shutdown.
- Takedowns now preserve content for 180 days (longer under a legal hold) instead of purging it after 30 days ⚖️.
- An archive download (ZIP) is added to the MVP. A static-HTML copy is no longer promised.
- Every legal statement is marked ⚖️ and listed in the legal review register ([OPEN-QUESTIONS-AND-RISKS §4](OPEN-QUESTIONS-AND-RISKS.md)).

**4. Database ([DATABASE-DESIGN](DATABASE-DESIGN.md))**
- **Full schema:** all 15 tables now have relations, delete behaviour, indexes, CHECK constraints, triggers and migration steps.
- **Missing foreign keys added:**
  - Person → FamilyGroup;
  - Person → Person (partner, relative);
  - Person → MediaAsset;
  - Event → Venue;
  - Invitation → live InvitationVersion;
  - Membership → User.
- **Same-celebration references:** DB triggers enforce them, backed by module validation, because Prisma cannot express optional composite FKs.
- **Live version:** a trigger checks that it belongs to its invitation, and it cannot be deleted while it is live.
- **`FamilyGroup.principalId` removed:** it created a circular FK and can be derived from the group's members.
- **Slug reuse is impossible, even after deletion:** a retired slug keeps only a keyed hash (no names) and is never issued again.
- **No orphaned files:** rows that own files in storage (MediaAsset, ExportArtifact) use RESTRICT, so database cascades cannot strand them; the purge job deletes the files first.
- **No SET NULL references from immutable versions:** a SET NULL is an UPDATE, which the immutability trigger blocks. That would have broken account deletion.
- **AuditLog and ConsentRecord** have no FKs and hold IDs only. Their retention periods are ⚖️.
- **Versions reference media by asset ID.** A photo removed from a draft is kept while any retained version uses it. The live version plus the last 10 versions are kept for rollback.
- **Fields:** `legalHoldUntil` added; `availableUntil` replaces `retentionReviewAt`.

**5. Costs ([INFRASTRUCTURE-AND-COST-MODEL](INFRASTRUCTURE-AND-COST-MODEL.md))**
- Verified prices, estimated usage, fixed costs, variable costs, cost per celebration and excluded costs are now separate. Every total is labelled as an estimate.
- Double counting removed: Neon and Resend are capacity costs, not per-celebration costs.
- **Arithmetic fixes:**
  - render memory aligned to 3 GB (≈ $0.27 per 1K renders);
  - monthly totals now ≈ $35–90 / $135–240 / $440–1,010 / $3.1–4.8K at 1K / 10K / 100K / 1M celebrations a year. The last two assume R2; at 1M, Flat Rate must extend past its largest published tier 🔍, otherwise ≈ $5.4–7.7K;
  - 100K/yr left on the launch stack ≈ $930–1,420 (was $800–1,400);
  - Flat Rate is now costed by tier (it is a step function), not per request;
  - the $250/mo R2 trigger corresponds to ≈ 30–40K celebrations/yr (was 60–80K);
  - the retention effect is ≈ 2–10% with keepsake compaction and ≈ 10–70% without it, so compaction keeps its trigger (was a single 13–15%);
  - upload concurrency at 1M/yr is ≈ 35 in p99 bursts (13 was the hourly average).
- Excluded costs are now listed, including taxes (GST under reverse charge ⚖️) and FX.

**6. Roadmap ([MVP-SCOPE-AND-ROADMAP](MVP-SCOPE-AND-ROADMAP.md))**
- Workload assumptions and a work breakdown added: ≈ 19 engineer-weeks with Claude Code.
- The 16-week best case is withdrawn. 18–20 weeks to closed beta holds only under the listed conditions, with ≤ 1 week of slack.
- The work that needs a designer, native reviewers, print shops, counsel or a security reviewer is listed with effort.

**7. Cross-section consistency**
- **Guest route:** moved from `/[slug]`, which collides with app routes, to `/i/[slug]`. A dedicated share domain can map `/{slug}` with a host-based rewrite that doesn't run a function per view (verify in spike S2).
- **R2:** no longer depends on the share domain's DNS, because it can use a separate media domain on Cloudflare.
- **Final downloads** created by keepsake compaction never expire. In Revision 2 they would have expired after the print masters were deleted.
- **Media constraint:** a READY photo needs its web variants, not its print master, so compaction can never violate a constraint. The archive promises photos at the highest resolution *stored*.
- **Access control:** admin accounts need TOTP 2FA before beta, and the invite-only beta uses a config allowlist (no new table).
- **Logging:** India-region log retention moves to before the closed beta, pending counsel ⚖️.
- **Email DNS:** Resend's sender-domain DNS records are now part of the domain decision.
- **Gates:** every register decision names the gate that validates it.

## 4. Final consistency check
The review asked for eight pairs of sections to be checked against each other.

| Pair | Result | Where it is resolved |
|---|---|---|
| MVP scope ↔ roadmap | Every [PRODUCT-REQUIREMENTS §5](PRODUCT-REQUIREMENTS.md) item maps to a work package: archive, review link and fake door → WP7; admin 2FA, allowlist and lifecycle jobs → WP9; log retention → WP2/WP9 | [PRODUCT-REQUIREMENTS §5](PRODUCT-REQUIREMENTS.md), [MVP-SCOPE-AND-ROADMAP §7](MVP-SCOPE-AND-ROADMAP.md) |
| Language support ↔ prototype scope | Fixtures and participants use English + Marathi; Hindi and Gujarati appear only in the PoC (L1) and the internal stress test; customers are told "English and Marathi" | [PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md), [INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md), [UX-AND-DESIGN-DIRECTION §5](UX-AND-DESIGN-DIRECTION.md) |
| Hosting policy ↔ fairness charter | Charter point 3 = minimum availability + free renewal; point 4's exceptions = owner deletion and takedowns; nothing promises "forever" or "as long as you want" | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) |
| Schema ↔ ER diagram | 15 tables; every FK is drawn with its delete rule; tables without FKs and Better Auth's internal tables are listed as not drawn | [DATABASE-DESIGN §4](DATABASE-DESIGN.md), [DATABASE-DESIGN §5](DATABASE-DESIGN.md) |
| Export lifecycle ↔ media retention | Exports need a published version; download exports expire after 90 days but re-render from retained media; compaction's final downloads never expire; READY needs variants (not masters); the archive promises the highest resolution *stored* | [SYSTEM-ARCHITECTURE §4](SYSTEM-ARCHITECTURE.md), [DATABASE-DESIGN §6](DATABASE-DESIGN.md), [DATABASE-DESIGN §7](DATABASE-DESIGN.md), [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) |
| Security ↔ closed-beta scope | Invite-only allowlist, admin 2FA, takedown + hold, report button, limits and India logs all start at beta; CSAM scanning and the pen test come before public launch (the accepted gap for an invite-only beta is for counsel to confirm) | [SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md), D22, D38 |
| Infrastructure ↔ domain decision | `/i/[slug]` works on either URL option; the media domain is independent (Blob URLs now, R2 on its own domain later); Resend DNS is part of decision #1 | [SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md), D17, [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md) |
| Decisions ↔ validation gates | Every register row names its gate; gates sit at fixed roadmap weeks (G1 W2, F W5, G2 W6, WS W7, G3 W19–20) | [ARCHITECTURE-DECISION-RECORDS §2](ARCHITECTURE-DECISION-RECORDS.md), [MVP-SCOPE-AND-ROADMAP §8](MVP-SCOPE-AND-ROADMAP.md) |

## 5. Outcome
- **Recommendation of the review:** ready for planning documentation.
  - The architecture, scope, schema, costs and roadmap agree with each other.
  - What remains open is product-owner and legal decisions, not design gaps.
- **Approval:** the product owner approved the plan on 13 Dec 2026. These documents were generated from it.
- **Implementation waits** for the decisions in [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md) that are needed at W0–W7.

## 6. How validation continues
Every architecture decision names a gate that validates it ([ARCHITECTURE-DECISION-RECORDS §2](ARCHITECTURE-DECISION-RECORDS.md)):
- **G1, the rendering PoC:** validates the renderer, fonts and output quality.
- **F, the foundations exit:** validates the schema constraints, hosting behaviour and auth.
- **G2, the creative study:** validates the design direction.
- **WS, the walking skeleton:** validates the full journey on a real phone.
- **G3, the closed-beta go/no-go:** validates readiness, security and legal sign-off.
- **G4, the public-launch decision:** made from beta results.

If a gate fails, the affected decision is reopened here and in the register; it is never patched silently.
