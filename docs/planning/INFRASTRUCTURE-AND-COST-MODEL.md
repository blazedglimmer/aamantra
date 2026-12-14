# Infrastructure and cost model

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

**Every cost figure in this document is an estimate ⚠️ built from the assumptions in §2, not a quote or a guaranteed price.**
- **Prices:** vendor list prices (§1) were checked in December 2026 and must be rechecked quarterly.
- **Components:** which components exist at each stage, and the triggers that add new ones, are in [SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md).

## 0. How to read this document

- **Prices:** vendor list prices checked in December 2026 (§1). They change, so recheck them quarterly.
- **Everything else is an estimate:** usage (§2) and every derived figure (§3–10) are estimates ⚠️, **not quotes or guarantees**.
- **Kinds of cost**, kept separate:
  - fixed or capacity costs, paid per month regardless of volume (§3);
  - variable costs, which scale with celebrations and views (§4–5);
  - business costs, excluded entirely (§13).
- **Conservative choices:**
  - USD, before tax.
  - Vercel's $20 monthly usage credit is ignored.
  - Volumes are even across the year; seasonal peaks are in §9.

## 1. Verified list prices

| Vendor | Item | Price |
|---|---|---|
| Vercel Pro | Seat | $20/month per deploying member (includes a $20 usage credit) |
| Vercel (bom1) | Fast Data Transfer / CDN requests | $0.20/GB / $2.20 per 1M |
| Vercel (bom1) | Function Active CPU / provisioned memory | $0.14/h / $0.0116 per GB-h |
| Vercel | Function invocations | ≈ $0.60 per 1M ⚠️ (not rechecked) |
| Vercel | Flat Rate CDN | Pro includes 1M requests + 1 TB; $20 → 10M requests/50 TB; $100 → 50M; $300 → 150M; larger tiers 🔍. **Excludes delivery where media is the majority of bandwidth** |
| Vercel | Spend Management | Pauses production deployments by default at the budget; can be set to alerts only |
| Vercel Blob | Storage / simple ops / advanced ops / transfer | $0.023/GB-mo / $0.40 per 1M / $5 per 1M / from $0.05/GB (bom1 $0.067) |
| Neon | Compute Launch / Scale; storage | $0.106 / $0.222 per CU-h; $0.35/GB-mo; no Mumbai region |
| Resend | Email | Free 3K/mo (100/day); Pro $20 (50K) / $35 (100K); Scale $90–650 |
| Cloudflare R2 | Storage / egress / Class A / Class B | $0.0185/GB-mo (from 1 Jan 2027) / free / $4.50 per 1M / $0.36 per 1M |
| Cloudflare Browser Run | Browser time | $5/mo Workers Paid incl. 10 h, then $0.09/h; 30 req/s; 120 concurrent |
| Cloudflare Stream | Video | $5 per 1K min stored; $1 per 1K min delivered |
| Sentry / PostHog | Errors / analytics | Developer free; Team ≈ $26/mo ⚠️ / free tier ≈ 1M events ⚠️ |

## 2. Usage assumptions ⚠️

| ID | Assumption |
|---|---|
| A1 | Volumes: 1K / 10K / 100K / 1M **published** celebrations per year; monthly = ÷ 12 |
| A2 | 15 photos per celebration (limit 30): master ≈ 2.0 MB, three variants ≈ 0.35 MB |
| A3 | Exports ≈ 10 MB stored (≈ 1.5 locales × 4 kinds + OG); ≈ 9 renders per celebration, including re-renders after republishing |
| A4 | Stored per celebration: ≈ 45 MB until keepsake; ≈ 14 MB after compaction (P3) |
| A5 | 500 guest views per celebration over its life, ≈ 90% within 4 months (high on purpose) |
| A6 | Per view: 0.25–0.30 MB app assets (≈ 10 requests) + 0.60–0.70 MB images (≈ 10–12 requests). Image requests are counted as CDN requests, which is conservative (🔍 whether Blob deliveries bill as CDN requests) |
| A7 | Builder per celebration: 500–1,500 CDN requests, 10–20 MB transfer, ≈ 300 function calls (≈ 50 ms CPU, 0.3 s at 1 GB) |
| A8 | `finalizeUpload` per photo: ≈ 1.5 s CPU, ≈ 2 s at 1 GB |
| A9 | Render: ≈ 5 s CPU, ≈ 8 s wall time at **3 GB** (matches [INVITATION-RENDERING-ENGINE §4/7](INVITATION-RENDERING-ENGINE.md)) |
| A10 | ≈ 6 emails per celebration per year (OTP sign-ins, publish confirmation, review-link notices) |
| A11 | Abandoned drafts (60% publish rate) add ≈ 10–20% to creation costs only (≈ $0.001–0.002 per published celebration); within rounding |
| A12 | Vercel bom1 rates; Neon Singapore; no seasonality in monthly averages |

## 3. Fixed and capacity costs (monthly, estimates)

| Item | 1K/yr (incl. beta) | 10K/yr | 100K/yr | 1M/yr |
|---|---|---|---|---|
| Vercel Pro seats | $20 | $20 | $20–40 | $40–100 |
| Neon | $5–20 (Launch, scale to zero) | $20–50 | $120–220 (Scale) | $360–720 |
| Resend | $0 | $20 | $35–90 | $250–650 |
| Sentry | $0 | $0–26 | $26–80 | $80–200 |
| PostHog | $0 | $0 | $0–60 | $100–450 |
| India-region log retention (drain + bucket; drain pricing 🔍) | $1–10 | $2–10 | $10–30 | $50–150 |
| Cloudflare Workers Paid (if Browser Run is chosen) | $0–5 | $0–5 | $5 | $5 |
| Upstash (only when its trigger fires) | — | — | $0–10 | $10–50 |
| Other small services (uptime monitor and similar) | $0–25 | $0–25 | $0–50 | $0–100 |
| **Total** | **≈ $26–80** | **≈ $62–156** | **≈ $216–585** | **≈ $0.9–2.4K** |

**Not yet included: the staging environment** (D54, ADR-025). It needs a second Vercel project, a second Neon project and separate Blob stores, holding synthetic data only. Its cost is **not yet estimated ⚠️**. It will be added before Gate 3, when the staging deployment is validated. Nothing is provisioned now.

## 4. Variable cost per published celebration
These figures exclude the capacity costs in §3, so nothing is counted twice.

| Item | Launch stack (Vercel + Blob, on-demand) | R2 path (images on R2; Vercel Flat Rate 🔍) |
|---|---|---|
| Upload processing (15 photos) | $0.001 | $0.001 |
| Storage operations | $0.0004 | $0.0003 |
| Renders (≈ 9 × $0.27 per 1K) | $0.0025 | $0.0025 |
| Builder compute | $0.001 | $0.001 |
| Builder CDN traffic | $0.003–0.007 | $0.001–0.006 |
| **Creation subtotal** | **≈ $0.008–0.012** | **≈ $0.006–0.011** |
| Storage, first 12 months (45 MB) | $0.012 | $0.010 |
| Guest views (500) | $0.066–0.076 | $0.010–0.020 |
| **First-year variable** | **≈ $0.09–0.10** | **≈ $0.03–0.04** |

**Revision 2.2 effects (estimates, not measured):**
- **Two Blob stores (D51).** Approved web variants are copied from `media-private` to `media-public`. That adds about 3 copy operations per photo and about 10–15 MB of duplicated public storage per published celebration. The effect on the figures above is under $0.005.
- **Private delivery through Functions.** Creator previews, the family review link and the admin queue read images through our own route with `Cache-Control: private, no-cache`. Each such image counts as a Function invocation plus Fast Data Transfer, and is not CDN-cached. This traffic is low: creators and reviewers only, never guests. Estimate: under $0.005 per celebration. Measured in S3.
- **Draft exports (D39).** These are extra renders at the same unit cost as published exports, and the render rate limit caps them.

## 5. Delivery cost per 1,000 guest views

| Path | Per 1K views | Basis |
|---|---|---|
| Launch stack, on-demand | **≈ $0.13–0.15** | 0.25–0.30 MB × $0.20/GB + 0.60–0.70 MB × $0.067/GB + 20–22 requests × $2.20/M |
| R2 + Flat Rate (eligible 🔍) | **≈ $0.02–0.04** | ≈ 10 Vercel requests per view at the tier rate (≈ $2/M at full use, up to 2× with tier headroom); image egress from R2 is free |
| R2 + on-demand Vercel | ≈ $0.07–0.08 | 10 × $2.20/M + 0.25–0.30 MB × $0.20/GB |

- **Why the launch stack is costed on-demand:** media is ≈ 65–70% of its bytes, and Flat Rate excludes media-majority delivery.
- **Why R2 changes that:** moving images to R2 leaves only app traffic on Vercel, which should qualify (confirm with Vercel in S7).
- **Tiers are steps,** so scenario totals (§10) use the tier a volume falls into, not a per-request rate.
- **R2 trigger** ([SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md)): Vercel CDN + Blob costs above $250/mo for 2 consecutive months. At the assumptions above, that is **≈ 30–40K celebrations/yr**.

## 6. Storage and the retention effect

| Stored volume | 100K/yr | 1M/yr |
|---|---|---|
| Year-1 basis, used in §10 (R × 45 MB) | 4.5 TB: Blob ≈ $104, R2 ≈ $83 | 45 TB: R2 ≈ $833 |
| Steady state (years 4+) **with** compaction (R × ≈ 55–61 MB) | 5.5–6.1 TB: R2 ≈ $102–113 | 55–61 TB: R2 ≈ $1.0–1.1K |
| Steady state **without** compaction (R × ≈ 140–160 MB) | 14–16 TB: R2 ≈ $260–300 | 140–160 TB: R2 ≈ $2.6–3.0K |

- **Basis:** ≥ 3 years online after the last event, plus a renewal tail assuming 30% renew each year ⚠️.
- **Retention effect** (steady state above the year-1 totals in §10):
  - **≈ 2–10% with keepsake compaction**;
  - **≈ 10–70% without it**.
- **So compaction keeps its trigger** (D36: storage > $150/mo, reached at ≈ 40–50K celebrations/yr at steady state).

## 7. Rendering

- Option A, a Vercel Function at 3 GB, costs ≈ $0.27 per 1K renders.
- That is ≈ $0.2 / $2 / $20 / $200 a month at 1K / 10K / 100K / 1M celebrations a year ([INVITATION-RENDERING-ENGINE §7](INVITATION-RENDERING-ENGINE.md)).
- Caching each export by version, kind and locale keeps renders near ≈ 9 per celebration.
- Rendering never dominates the bill. The host is chosen for fidelity ([INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md)).

## 8. Video (why it is deferred)

- **Example on Cloudflare Stream:** a 2-minute clip × 500 views = 1,000 minutes delivered ≈ $1.00, plus ≈ $0.01/month storage.
- That is ≈ $1.1 per celebration in the first year, ≈ 10–35× the entire first-year variable cost.
- If demand appears, link out to YouTube/Vimeo.

## 9. Peaks (p99 bursts in peak season ⚠️)

| Metric | 100K/yr | 1M/yr | Note |
|---|---|---|---|
| Concurrent upload finalizations | ≈ 4 | ≈ 35 (hourly average ≈ 13) | Functions scale; Neon pooled connections |
| Concurrent renders | ≈ 8 | ≈ 75 | Browser Run limit is 120 concurrent / 30 req/s |
| Guest views per second | ≈ 15–30 | ≈ 150–300 | Static CDN; no origin load |
| View-beacon writes per second | ≈ 15–30 | ≈ 150–300 | Above 50/s → Upstash buffer (D13 trigger; ≈ 170–330K celebrations/yr) |

**Peak assumptions:** peak month = 2.5× the average; peak day = 1.5× its month's average; peak hour = 10–15% of the day; burst factor ≈ 2.5×.

## 10. Scenarios (monthly, USD; estimates ⚠️)

| Line | 1K/yr | 10K/yr | 100K/yr on R2 | 100K/yr left on launch stack | 1M/yr on R2 |
|---|---|---|---|---|---|
| Fixed and capacity (§3) | 26–80 | 62–156 | 216–585 | 216–585 | 895–2,425 |
| Creation (processing, storage ops, renders, builder compute) | 0.4 | 4 | 40 | 41 | 400 |
| Delivery (guest views + builder traffic) | 6–7 | 57–69 | 101–305 (Flat Rate tier $100 or $300 + R2 reads) | 570–690 (on-demand) | 930–1,135 if Flat Rate extends past 150M requests 🔍; 3,270–4,075 on-demand |
| Storage (year-1 basis) | 1 | 10 | 83 | 104 | 833 |
| **Total** | **≈ $35–90** | **≈ $135–240** | **≈ $440–1,010** | **≈ $930–1,420** | **≈ $3.1–4.8K** (on-demand ≈ $5.4–7.7K) |
| **Per published celebration** (total × 12 ÷ volume) | ≈ $0.40–1.05 | ≈ $0.16–0.29 | ≈ $0.05–0.12 | ≈ $0.11–0.17 | ≈ $0.04–0.06 (on-demand ≈ $0.065–0.09) |

- **Launch stack:** the 1K and 10K columns run on it.
- **Retention:** add the §6 retention effect for years 4+.
- **At 1M/yr, the CDN contract needs renegotiating.** Above the largest published tier, the guest-page CDN choice must be revisited (Vercel Enterprise, or caching guest HTML at Cloudflare).

## 11. Availability, archive and deletion policy (PENDING PRODUCT OWNER DECISION #4; ⚖️ pending Indian counsel review)
**Status:**
- The parameters (3-year minimum, free annual renewal, 30-day restore, 12-month shutdown notice, 180-day takedown preservation) are PO decision #4, **PENDING PRODUCT OWNER DECISION**.
- All wording is ⚖️ pending Indian counsel review.
- How the policy is enforced in data: [DATABASE-DESIGN §7](DATABASE-DESIGN.md).
- **This section is the canonical source** for the customer-facing policy. Other documents summarise it and link here.
- **Revision 2.2 wording fixes:**
  - the notice rule now says what we *send*, so it no longer contradicts removal after an unanswered renewal;
  - keepsake is defined as a presentation change only;
  - drafts are excluded from the promise.

| Element | Commitment |
|---|---|
| **Minimum guaranteed availability** | A published invitation stays online for **at least 3 years after its last event date** (or after first publication if no event has a date). During the closed beta, "published" means approved by an admin. The only exceptions are owner deletion and the legal/abuse rules below. A pricing or plan change never shortens this |
| **Drafts (2.2)** | A celebration that has never been published is **not covered** by the availability promise. It is kept while the account exists. Whether inactive drafts are deleted after a period, and with what notice, is PENDING PRODUCT OWNER DECISION (#21) and ⚖️ |
| **Presentation over time** | "Live" until 90 days after the last event, then "Keepsake". **Keepsake is a presentation change only:** past-tense framing; the countdown and the day-of view switch off. The content (names, events, venues, families, photos, words) is never removed from the guest page, and nothing is added to it |
| **Optional annual renewal** | After the minimum period, the owner extends availability by one year at a time, **free**, with one click from an email or by signing in. Free renewal is guaranteed for invitations published under this policy version (wording ⚖️; PO decision #4). **Reminders are sent** to the account email 60, 30 and 7 days before the date. If none of the three can be delivered (every one bounces), the date moves one year later, once, and the three reminders are sent again before the new date. If the owner doesn't renew, the invitation goes offline on the date; renewing within 30 days restores it; after that it is deleted. Every reminder links to the archive download |
| **Archive and export rights** | While the account exists, the owner can download an archive at any time (ZIP: PDFs, PNGs, photos at the highest resolution we store, content as JSON), as well as individual PDFs and PNGs. A static-HTML copy is not promised (it may come later) |
| **Owner-requested deletion** | Offline immediately; restorable for 30 days; then permanently deleted, including files. Copies in database backups age out within the backup window ⚖️. The link is never reused |
| **Account deletion** | Every celebration the user owns is deleted as above (restore by signing in within 30 days); then the account is erased. Records we must keep (consent records, audit entries, takedown evidence) keep pseudonymous IDs for their legal periods ⚖️ |
| **Legal and abuse takedowns** | Content that breaks the law or the content rules can be taken offline at any time, without notice, after a report, an order or our own review. The owner is told the reason where lawful and can appeal through the grievance officer. Content is preserved with restricted access for 180 days, or longer if an order requires, then deleted if the takedown stands ⚖️ |
| **Service shutdown** | At least 12 months' notice, with archive downloads available throughout (PO decision #4 ⚖️; the binding effect of this promise and of the free-renewal guarantee is PENDING SPECIALIST VALIDATION) |
| **Backups** | Deleted data can remain in database backups until they age out within the backup window, and a restore never brings deleted data back (it replays recorded deletions first). Disclosed in the privacy notice ⚖️ |
| **Internal optimisations** | We may compact stored files (for example, removing print masters after the keepsake transition while keeping final downloads). The guest page and downloads never visibly degrade |

**Fairness charter (6 points, for the public page):**
1. A price or plan change never makes an already-published invitation worse: no locking, deleting, watermarking, disabling or shortening its minimum period.
2. Nothing is ever added to guest pages: no ads, no upsell banners, no third-party trackers. Any credit line is decided before the first publish (PO decision #8) and never changed for published invitations.
3. At least 3 years online after your last event, then free annual renewal.
4. Nothing published is removed without our sending notice to your account email at least 60, 30 and 7 days before, with an archive offer, except when you delete it or it is taken down under the law or our content rules.
5. Guests never need an account, and guest data is never sold or used for advertising.
6. Your content is yours: download it any time.

## 12. Guardrails

- **Spend:**
  - Vercel Spend Management set to **alerts only** (auto-pause off), plus a webhook to email/Slack at 50, 80 and 100% of the budget (PO decision #13).
  - Each vendor's own usage alerts.
- **Limits** (`limits.ts`, stamped with `policyVersion`):
  - 30 photos, 15 MB per upload;
  - ≤ 3 slug renames;
  - export renders ≤ 30/hour per celebration, **draft exports included** (2.2);
  - (2.2) ≤ 12,000 px per side and ≤ 40 MP decoded per photo; an upload rate limit per user;
  - active celebrations per account in beta.
- **Storage hygiene (2.2):**
  - the Cron sweeper deletes stale raw uploads in the private store after 1 hour;
  - REJECTED and FAILED rows are purged after 7 days ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)).
- **Rate limits** (Vercel firewall): OTP send/verify per IP and per email; render and export routes; the report endpoint.
- **Reviews:**
  - Monthly: cost per published celebration, plus a check of every [SYSTEM-ARCHITECTURE §3](SYSTEM-ARCHITECTURE.md) trigger.
  - Quarterly: recheck vendor prices.

## 13. Excluded costs (business and operating)

- **People:** founder/engineer time, designer, native reviewers, Indian counsel, chartered accountant.
- **Research and testing:** participant incentives, print samples and test devices, the external pen test.
- **Running the business:** support, marketing, payment-gateway fees (when payments launch), domains, company overheads.
- **Taxes:** 18% GST on imported services (reverse charge or OIDAR, ⚖️ CA).
- **FX:** ₹85–90 per $ ⚠️; check at budgeting time.
- **Contingency:** recommended +20% on infrastructure estimates.

## 14. Rendering PoC budget and spending ceilings (PO decision 14 Dec 2026)
Markers: ✅ verified 13 Dec 2026 against the vendor page · 📄 from this document · ⚠️ estimate · 🔍 not verified · 💬 waiting for a real quotation.

**Why Vercel Pro is needed (✅ 13 Dec 2026):**
- **Memory.** Vercel's function limits page gives Hobby a maximum of 2 GB / 1 vCPU, and Pro 4 GB / 2 vCPU. Host A is specified at 3 GB ([INVITATION-RENDERING-ENGINE §4](INVITATION-RENDERING-ENGINE.md)).
- **Terms.** Vercel's Terms of Service, §4 "Hobby Plan": "You shall only use the Services under a Hobby plan for your personal or non-commercial use." Whether the PoC counts as commercial use is the PO's reading; this is not a legal conclusion.
- **Alternatives rejected:**
  - 2 GB on Hobby: not the specified configuration;
  - running only locally: not representative for group O;
  - dropping host A: loses the preferred host.

**Cloudflare free plan (✅ 13 Dec 2026, Browser Run limits page):**
- **Limits:** 10 browser-minutes a day; Quick Actions 1 request every 10 s; 3 concurrent browsers.
- **Enough for** host B's correctness checks (V, P, D).
- **Not enough for** the load test (group O).

| Item | Price basis | Class | Timing | Amount |
|---|---|---|---|---|
| Vercel Pro, 1 seat | Verified list price (§1) | **Mandatory** | Monthly, from PoC day 1 (not before) | $20/mo; PoC usage ≈ $0.10 ⚠️ |
| Vercel Blob private store (test D2) | Verified list rates (§1) | Mandatory | Usage | < $1 ⚠️ |
| Database for the M3 test | Neon free tier 🔍, or local Postgres | Mandatory | — | $0 |
| Print round 1 (2 shops; A5 + A4; Marathi + English; grayscale) | 💬 | **Mandatory** | One-time | ⚠️ ₹3,000–8,000 |
| Courier of prints to remote reviewers | 💬 | Mandatory if reviewers are remote | One-time | ⚠️ ₹500–1,500 |
| Native review round 1 (4–8 reviewer-days) | 💬 | **Mandatory** | One-time | ⚠️ ₹10,000–48,000 |
| Test devices (low-end Android, iPhone, Mac for Preview) | Borrow first | Access mandatory; purchase optional | One-time if bought | ₹0 if borrowed; ⚠️ ₹6,000–9,000 for a low-end Android |
| Designer SOW 1 | 💬 day rate | **Mandatory** (#5) | Paid at milestones | Cap 18 days × rate |
| Fonts | OFL ([INVITATION-RENDERING-ENGINE §3](INVITATION-RENDERING-ENGINE.md)) | — | — | $0 |
| Cloudflare Workers Paid | Verified $5/mo (§1) | **Optional:** only if host B becomes the candidate (A fails O or D) | Monthly; cancel after Gate 1 | $5 |
| Google Cloud, container C | — | **Deferred.** The container runs locally (Docker 🔍 licence terms, or Podman). It is deployed only if hosts A and B both fail | — | $0 |
| Contingency: commercial font, print re-run | 💬 | Only on failure | One-time | Needs a new approval |
| **Later phases (not the PoC)** | | Later | | Designer SOW 2; Marathi rounds 2–4; the Hindi/Gujarati W5 round; print round 2; counsel (#11); the security review; study participant incentives (not costed); domain (#1); paid Neon, Resend, Sentry; the monthly infrastructure budget (#13) |

**Spending ceilings (clarified by the PO on 14 Dec 2026):**
- **Cloud services during the PoC:** ≤ **$50** in total, across Vercel and Cloudflare together. Each provider has its own controls, and the combined total is tracked independently of both (§14.1).
- **Reviewers, printing, courier and devices:** ≤ **₹60,000 ⚠️**, or accepted quotes + 15%, whichever is lower.
- **Designer SOW 1:** capped separately at **18 days × the day rate actually agreed** 💬. It is not part of the ₹60,000.
- **Designer SOW 2:** an option that is **not approved**. It is outside the current spending authorisation, and taking it up needs a separate PO decision.

### 14.1 Cloud spending controls and isolation
Vendor behaviour below was verified on 14 Dec 2026 against Vercel's "Spend Management" page and Cloudflare's "Spending limits and alerts" page.

**What the vendors' controls actually do:**
- **Vercel ✅:**
  - A *team* budget can pause **every project on the team**; a *project* budget pauses only that project.
  - On Pro, a team budget counts only usage beyond the monthly included credit. A project budget counts all of the project's usage.
  - Budgets **exclude the seat fee**, so the $20/month seat never shows in Spend Management.
  - Spend is checked every few minutes, so pausing lags. Stored data (Blob, deployment storage) keeps billing while paused.
  - Pausing applies to **production** deployments.
- **Cloudflare ✅:**
  - On the **free plan** there are no usage charges. Limits are hard: when the daily browser-minutes are used up, requests fail until the next day.
  - On **Workers Paid**, a Workers spending limit blocks Worker invocations. It covers only Workers requests and CPU, **not the $5 subscription and not Browser Run usage**.
  - Browser Run usage is covered only by the account-wide *budget alert*, which emails and **does not block**.

**Isolation:**
- **Dedicated Vercel team.** All PoC projects go in a new team (for example `quenori-rendering-poc`, created by the PO) on its own Pro subscription. Nothing is deployed to, and no budget is set on, any existing Quenori team. A pause can therefore never reach a Quenori production project.
- **Scoped tokens.** Every Vercel token is scoped to the PoC team only, and every Cloudflare token to the PoC account's Workers and Browser Run only.
- **Production deployments only.** Tests run only against production deployments of the PoC project, which are the ones a pause stops. Preview deployments are not used for test traffic.

**Allocation of the $50 (cloud services):**

| Line | Allocation | Control |
|---|---|---|
| Vercel Pro seat, PoC team | $20 (fixed; not visible to Spend Management) | Cancelled or downgraded at teardown unless WP2 follows |
| Vercel metered usage, PoC team | ≤ **$15** | *Project* budget of $15 with "Pause production" on; notifications arrive at 50 / 75 / 100% ($7.50 / $11.25 / $15). *Team* budget of $15 with pause on as a backstop |
| Cloudflare, free plan | $0 | Hard daily limits, no billing |
| Cloudflare Workers Paid (only if triggered and re-approved) | ≤ **$10** ($5 fee + ≤ $5 usage) | Workers spending limit $2; account budget alert $3 with email; browser-minutes capped by the test harness on each run |
| Headroom for metering lag | $5 | Not to be spent |

**Independent tracking.**
- `poc/rendering/budget-ledger.md` (on `main`; single-branch policy, 14 Dec 2026) records every billable event: seats, each deployment session, load runs and Cloudflare runs.
- After every cloud session, I add the figures read from both dashboards, and the running combined total, to the ledger.
- The ledger total, not either provider's control, decides when to stop.

**What happens as a limit approaches:**

| Event | What happens automatically | What we do |
|---|---|---|
| Vercel usage reaches $7.50 (50%) | Email and web notification | Record it in the ledger; compare with the planned remaining runs |
| Vercel usage reaches $11.25 (75%) | Notification | No new load runs (group O) without a written estimate showing they fit |
| Vercel usage reaches $15 (100%) | After a few minutes, production deployments of the PoC project (and team) are paused; Blob storage keeps billing | Do not resume or raise the budget. Record it and report to the PO; continue locally only |
| Cloudflare free daily limit used up | Browser Run requests fail until the next day; no charge | Resume the next day; schedule within 10 minutes a day |
| Cloudflare Paid budget alert ($3) | Email only; Browser Run keeps running | Stop all Cloudflare runs by hand; record it; report to the PO |
| Cloudflare Workers limit ($2) | Worker invocations blocked until the next billing period | Same as above |
| **Combined ledger reaches $40** | — | **Stop all cloud work** and ask the PO before anything else is spent. The $50 ceiling is never knowingly crossed |
| Any provider control fails to stop usage | — | Delete the PoC deployments or Workers immediately; report to the PO |
- **These need another approval from the PO:**
  - exceeding any ceiling;
  - any new paid vendor or subscription, including a Google Cloud deployment, or Workers Paid beyond its trigger;
  - any annual commitment;
  - a commercial font;
  - a print re-run;
  - designer days beyond the cap;
  - taking up SOW 2.
