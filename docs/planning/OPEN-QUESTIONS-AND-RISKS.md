# Open questions and risks

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

This is the single list of what is still undecided, unverified or risky. When an item closes:
1. Record the outcome here, with the date.
2. Update the document that owns the topic.
3. Update the decision register in [ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md).

## 1. Product-owner decisions
None of these blocks the planning documents. Seven must be settled in the first weeks of implementation:
- **at W0:** #3, #5, #6, #7;
- **by W2–W3:** #11, #2;
- **before W7:** #1.

Each is recorded in the documents as **"Proposed: pending product owner"** until decided.

| # | Decision | Proposed default | Needed by | Blocks | Status |
|---|---|---|---|---|---|
| 1 | Share URL: `aamantra.quenori.com/i/{slug}` or a dedicated share domain; who hosts DNS; Resend sender-domain records | No default proposed | W7 (WS) | Printed QR (D17), OG URLs, email setup | Proposed: pending product owner |
| 2 | Data residency: Neon Singapore, or Postgres in India ⚖️ | Singapore unless counsel advises otherwise | W3 | Database provisioning (D14) | Proposed: pending product owner |
| 3 | Beta customer languages | English + Marathi | W0 | Packs, fixtures, reviewers | Proposed: pending product owner |
| 4 | Hosting parameters ⚖️: 3-year minimum, free annual renewal, 30-day restore, 12-month shutdown notice, 180-day takedown preservation | As proposed | Before G3 | Terms, privacy notice, lifecycle jobs | Proposed: pending product owner |
| 5 | Creative directions to prototype (A, C, D vs G) and designer budget (≈ 30–40 days) | As proposed | W0 | Prototypes, G2 | Proposed: pending product owner |
| 6 | Team model (Roadmap A or B) and target beta date | — | W0 | Calendar | Proposed: pending product owner |
| 7 | Beta packs (Marathi; Custom/secular) and reviewer recruitment (2 Marathi, 1 Hindi, 1 Gujarati) | As proposed | W0–W1 | PoC group N, packs | Proposed: pending product owner |
| 8 | Credit line on guest pages: yes/no and wording; fixed for published invitations | No default proposed | Before the first beta publish | Charter point 2 | Proposed: pending product owner |
| 9 | Beta: 30–50 families; cities (e.g. Pune, Mumbai); recruitment channel | As proposed | W18 | G3 | Proposed: pending product owner |
| 10 | RSVP fake door in beta | Yes (creator-facing) | W14 | Dashboard | Proposed: pending product owner |
| 11 | Counsel: who, scope (§4), budget | — | W2 | Legal documents, G3 | Proposed: pending product owner |
| 12 | Quenori SSO and billing integration | Later | Before payments | — | Proposed: pending product owner |
| 13 | Monthly infrastructure budget and alert thresholds | e.g. $100/mo during beta | W3 | Spend alerts (D35) | Proposed: pending product owner |
| 14 | Google sign-in at beta (needs OAuth verification) or email OTP only | Email OTP first | W8 | Auth configuration | Proposed: pending product owner |
| 15 | Tolerance for PDF text extraction (group X) | Decide on PoC data | G1 | PoC sign-off | Proposed: pending product owner |
| 16 | Keep "exports require a published version" | Keep | W14 | Export flow | Proposed: pending product owner |

## 2. Material risks

1. **Indic rendering:** with the chosen fonts, no host may pass the Marathi visual and native-review criteria. That would mean +2–4 weeks for a font swap, the pinned container or commissioned font fixes.
2. **Creative study:** the result may be inconclusive. The pre-agreed decision rule caps the delay at 1 extra week.
3. **Solo capacity:** ≤ 1 week of slack, and the plan depends on the designer, reviewers and counsel being available.
4. **Legal:** the policy wording, children's data, consent records, log retention, takedown preservation and residency stay open until counsel reviews them ⚖️.
5. **Market coverage:** an English + Marathi beta tests Maharashtra. Gujarati and Hindi demand is only collected by an onboarding question until their packs ship.
6. **Sign-in:** email OTP may put off some creators. Phone OTP is deferred (SMS needs DLT registration ⚖️).
7. **Cost inputs:** unconfirmed (S7):
   - Flat Rate eligibility once media moves to R2;
   - pricing above its 150M-request tier;
   - Singapore/Mumbai regional prices.

   This affects when to move to R2 and the 1M-scale bill, not the launch.

## 3. Technical spikes

| ID | Spike | Gate |
|---|---|---|
| S1 | Rendering PoC ([INVITATION-RENDERING-ENGINE](INVITATION-RENDERING-ENGINE.md)) | G1 |
| S2 | Static guest page at `/i/[slug]` (`ensureStatic`, `use cache`, `cacheTag`/`updateTag`); a host-based rewrite from a share domain stays CDN-cached with no function per view; unavailable states; absolute OG URLs | F |
| S3 | Blob client upload + `finalizeUpload` with `sharp` on Vercel Functions: bundle size, memory, metadata stripping, iPhone HEIC via browser re-encode | F |
| S4 | Neon Singapore latency from Vercel functions; choose the function region (sin1 next to the DB, or bom1 next to users) | F |
| S5 | WhatsApp preview behaviour: caching, re-fetch after republish (part of PoC group I) | G1 |
| S6 | Low-end Android performance budget per prototype (LCP, INP, JS size) | G2 |
| S7 | Vercel pricing confirmations: Flat Rate eligibility once media moves; tiers above 150M requests; whether Blob deliveries bill as CDN requests; sin1/bom1 rates; log-drain pricing | Before the R2 decision (not beta-blocking) |
| S8 | Auth and data layer: Better Auth (email OTP, TOTP 2FA, allowlist hook) on Prisma 7 with the Neon driver adapter; pooled vs direct URLs; SQL-only objects (CHECKs, triggers, partial indexes) staying clean under `prisma migrate diff` | F |
| S9 | OTP deliverability to Indian inboxes from the chosen sender domain | F, G3 |

## 4. Legal review register
Every item below is a question for Indian counsel. Nothing in the planning documents that depends on one of them should be relied on until counsel answers.

| Topic | Question for counsel | Affects | Status |
|---|---|---|---|
| DPDP Act and Rules timelines | Obligations and dates for a small fiduciary: consent-manager provisions from 13 Nov 2026, most duties from 13 May 2027 | Beta vs public launch readiness | Pending Indian counsel review |
| Notice and consent | Privacy notice content, languages (English/Marathi), consent records and their retention | ConsentRecord, onboarding | Pending Indian counsel review |
| Storage limitation | Is "≥ 3 years after the last event + free annual renewal" compatible? Is deletion after unanswered renewals enough? | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md), D27 | Pending Indian counsel review |
| Guests' data | Names of family members entered by the creator (data principals who are not users), memorial entries | Publish attestation, takedown on request | Pending Indian counsel review |
| Children | Age attestation (18+ creators); children's names/photos in invitations | Onboarding, content rules | Pending Indian counsel review |
| Erasure timing | The 30-day restore window; backups ageing out; pseudonymous audit/consent retention; slug tombstone hashes | [DATABASE-DESIGN §7](DATABASE-DESIGN.md) | Pending Indian counsel review |
| Breach reporting | 72 hours (DPDP) and 6 hours (CERT-In); runbook contacts | [SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md) | Pending Indian counsel review |
| CERT-In logs | 180-day ICT logs kept in India: which logs, where | D38 | Pending Indian counsel review |
| IT Rules | Grievance officer, response timelines, takedown process, 180-day preservation | Admin, [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md) | Pending Indian counsel review |
| Residency | Is Singapore hosting acceptable? | Decision #2 | Pending Indian counsel review |
| Content rules and CSAM | Obligations for an invite-only beta vs public launch; hash scanning | D22 | Pending Indian counsel review |
| Trademark | "Aamantra" clearance in relevant classes | Brand | Pending Indian counsel review |
| SMS DLT | Registration if phone OTP is added later | D11 deferral | Pending Indian counsel review |
| GST (CA) | Reverse charge / OIDAR on foreign SaaS; later, on our own pricing | [INFRASTRUCTURE-AND-COST-MODEL §13](INFRASTRUCTURE-AND-COST-MODEL.md) | Pending Indian counsel review |
| Policy wording | "Guarantee", "free renewal guaranteed", the 12-month shutdown notice: binding effect and drafting | [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md), charter | Pending Indian counsel review |

## 5. Other open questions (non-blocking)

- **Traditional date line:** entered manually in the MVP. Panchang calculation comes later, if ever.
- **Pack wording:** written originally by reviewers, never copied from competitors.
- **Photos of other people:** covered by the publish attestation (people pictured consent) ⚖️. Children's photos ⚖️.
- **Screen readers:** support for Devanagari with TalkBack (Marathi) and VoiceOver, checked in WP10.

## 6. Decision log
| Date | Item | Outcome | Decided by |
|---|---|---|---|
| 13 Dec 2026 | Architecture plan Revision 2.1 | Approved; planning documents generated | Product owner |
