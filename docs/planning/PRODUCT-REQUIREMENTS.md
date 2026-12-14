# Product requirements

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. Proposition and principles
**Create one celebration once → get an exceptional digital invitation → get a beautiful printable patrika → share everything easily.**

The MVP exists to test that proposition with real families. Everything else waits for evidence.

**Principles:**
1. **One source, every format.** The family enters names, events, venues, families, photos and words once. The web invitation, A5 and A4 PDFs, story and portrait PNGs and the link preview are all generated from it.
2. **Script-native quality.** Marathi (and later Hindi and Gujarati) text must be correct in every output. Broken conjuncts are a defect, not a style choice.
3. **Guests first.** Guests never need an account. Who, when, where and how to get there are reachable within one screen and one tap on an entry-level Android phone inside WhatsApp.
4. **Inclusive by construction.** Any number of principals and families. No assumption of a bride and a groom, two families or a religion.
5. **Private by default.** Pages are unlisted, not indexed, and use addresses only at the precision the family chooses.
6. **Fair over time.** A pricing or plan change never makes a published invitation worse ([INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)).

## 2. Users
| User | Needs | MVP support |
|---|---|---|
| **Creator** (often a son, daughter or sibling, or the couple) | Build a correct, beautiful invitation quickly on a phone; get it approved by the family; share it; print it | Names-first guided builder, two designs, family review link, exports |
| **Family elders** | Correct names, honorifics, kin terms and traditional wording; a patrika that looks proper on paper | Tradition packs reviewed by native speakers; print-grade PDFs |
| **Guests** (all ages, mostly on WhatsApp) | Understand instantly who is inviting, when and where; get directions; save the date | Static, fast guest page; language toggle; maps and calendar links |
| **Admin** (Aamantra) | Handle reports and takedowns quickly and lawfully | Minimal admin with 2FA and an audit log |

## 3. Language strategy

Three separate capabilities, each at its own level:

| Level | What it means | Closed beta | Public launch (proposed; PO decides) |
|---|---|---|---|
| **L1 Engine-validated** | Fonts, shaping, line breaking, numerals, and PDF/PNG/OG output proven by the PoC (automated checks + ≥ 1 native reviewer) | Marathi, Hindi, Gujarati, English | Same |
| **L2 Customer content** | Customers can choose the language for invitation content. Its tradition pack, wording, honorifics and date/time phrasing are reviewed by 2 native reviewers, and both designs are tested with it | **English, Marathi** | English, Marathi; Hindi and Gujarati once each passes L2 |
| **L3 Builder UI** | The builder's own interface is translated and reviewed | **English** | English; Marathi UI if approved |

- **What customers are told at beta:** "Invitations in English and Marathi."
  - Hindi and Gujarati are technically supported (L1) but neither offered nor advertised.
  - An onboarding question records demand for them.
- **Tradition packs at beta:**
  - **Marathi:** Maharashtrian wedding and engagement conventions, with Marathi + English labels.
  - **Custom/secular:** English + Marathi.
  - Other communities (e.g. Marathi Buddhist, Christian, Muslim or Jain celebrations) use the custom pack with free-text overrides until a reviewed pack exists.
- **Technical:**
  - UI strings are externalised from day one.
  - The `Locale` enum holds all four languages.
  - The customer content locales and UI locales come from config.
- **Releasing a language to customers (L2) requires:**
  - a pack and wording reviewed by 2 native reviewers;
  - both designs passing text-fit with that language's fixtures;
  - a print-sample review;
  - goldens in CI.

  Estimate: ≈ 2 engineer-weeks plus review per language ⚠️.

**Four layers that stay distinct (2.2).** A language can be at a different stage in each:

| Layer | What it is | Beta |
|---|---|---|
| L3: UI localization | The builder's own interface strings | English |
| L2: content localization | The text families write for their invitation, per language | English, Marathi |
| L1: script support | Fonts, shaping, numerals, print and image output | mr, hi, gu, en |
| Reviewed tradition content | Pack labels, ceremony names, honorifics and wording, reviewed by native speakers | Marathi pack, Custom/secular pack |

### Bilingual authoring rules (canonical; 2.2, D45; RECOMMENDED)
- **Languages per celebration:** 1 or 2 content languages, plus a primary language. **Publishing with one language is allowed.**
- **Separate fields:** every `LocalizedText` field has one input per chosen language, side by side or in tabs on a phone.
- **Required in every chosen language:**
  - principal names;
  - the celebration or type label;
  - event names;
  - venue names.

  The review step blocks publishing until these are filled.
- **Language-neutral fields:** dates and times are stored once and formatted per locale. Marathi can use Devanagari (०–९) or Latin digits (a celebration option).
- **Optional fields** (wording, blessing, notes, kin labels) appear only in the languages where they were filled in. There is **no silent fallback mixing**: a Marathi page never shows an English sentence just because the Marathi one is empty.
- **Names and kin terms** may be spelled differently in each language (for example "Shubhangi" and "शुभांगी"). Nothing is derived automatically.
  - **No machine translation.**
  - Transliteration suggestions are **DEFERRED**; if they come later, they are suggestions only, never automatic.
- **Pack labels and ceremony names** come reviewed in both languages and stay editable.
- **Guests:**
  - the language toggle appears only for bilingual celebrations, and starts in the primary language;
  - exports are produced per language (one PDF in English, one in Marathi).
- **Review step** for bilingual celebrations: flags any required field missing in one language, and shows a side-by-side check.

## 4. What the MVP must prove

| Hypothesis | Success signal (closed beta, 30–50 families) |
|---|---|
| H1 Families can create a correct, beautiful invitation in English or Marathi quickly | Median creation time ≤ 15 min; ≥ 60% of starters publish |
| H2 The printable patrika is valued | ≥ 40% download the PDF; ≥ 20% report printing it |
| H3 Guests understand it instantly | In tests, date and venue found in < 10 s; median ≥ 25 **approximate sessions** per published celebration (2.2: true unique visitors cannot be measured without tracking; [SECURITY-AND-PRIVACY §3](SECURITY-AND-PRIVACY.md)) |
| H4 The design is recognisably different | In preference tests, ≥ 60% prefer it over anonymised competitor-style samples |
| H5 The typography is trustworthy | Zero severe typography defects; < 1 minor defect per 50 invitations |

## 5. MVP functional requirements

| Area | MVP behaviour |
|---|---|
| Access | Invite-only beta (config allowlist); email OTP (Google once verified); terms, privacy notice and age attestation |
| Builder | A names-first guided flow: type → tradition & languages → names → **design (live preview with their names)** → events & venues → families → photos → words → review → publish. Checklist navigation; skippable optional fields; autosave; return and edit; switch design without losing data; show/hide and reorder sections within the design's rules. Bilingual fields follow §3 |
| Draft handoff (2.2, D44) | Before sign-in the draft is **saved on this device only** (`localStorage`), with that notice visible. Sign-in is asked for at the first photo upload, export, publish or "save to my account". On sign-in a one-time import creates a **new** server celebration; it is idempotent through `clientDraftId`, never merges into an existing celebration, and clears the local copy once the server confirms. After that the server is the source of truth (local storage only buffers unsaved edits). No promise for drafts on another device or after the browser's storage is cleared; the builder says so |
| Celebration types | Wedding, engagement, custom (free name) |
| Content | 1..n principals with free role labels; parent lines; families in 0..n groups with kin labels, honorifics, memorial flag and "with family"; multiple events over several days (date TBA allowed, Indian time-of-day phrasing, optional traditional-date line); venues (manual address, Maps link, address precision). Content in English, Marathi, or both |
| Media | Up to 30 photos (JPEG/PNG/WebP; HEIC converted in the browser); cover and focal point; resized in the browser; validated in a private quarantine, then re-encoded on the server with metadata stripped. Photos become public only when an admin approves the invitation ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)) |
| Designs | **2 designs** × (web, PDF A5, PDF A4, PNG story, PNG portrait, OG); curated palettes and type pairings |
| Preview | Live web preview; page-accurate print preview; image preview |
| Publish | Versioned publish; slug with a random suffix; unlisted + noindex; republish, unpublish, rollback (to any of the last 10 versions); **family review link** (signed, read-only, expires after 30 days, renewable). **In the closed beta every publish and republish is reviewed by an admin before it is public** (D52; [SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md)) |
| Outputs | PDF A5 and A4; PNG story and portrait; QR as PNG/SVG; in each of the celebration's languages. **Draft exports** (2.2, D39): PDF and PNG of the draft without publishing, with no QR code, never stored. **Published exports** carry the QR code and exist only for approved versions, so a printed QR always resolves ([MEDIA-AND-EXPORT-ARCHITECTURE §4](MEDIA-AND-EXPORT-ARCHITECTURE.md)) |
| Share | WhatsApp deep link with a per-language message; native share sheet; copy link |
| Dashboard | Celebrations list, status (including "awaiting approval"), aggregate views and approximate sessions, downloads, edit, settings |
| Your data | **Archive download** (ZIP: PDFs, PNGs, photos, content as JSON); delete a celebration; delete the account |
| Admin | **Approval queue** (2.2), lookup, unpublish/takedown (content preserved per [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)), report queue; TOTP 2FA; every action audited |
| Ops | Sentry; Cron sweeper and purge job; daily view aggregation; config limits; spend alerts (no auto-pause); India-region log retention ⚖️ |
| Beta only | RSVP fake door (creator-facing) |

What is out of scope, and the hooks that keep it easy to add later, are in [MVP-SCOPE-AND-ROADMAP](MVP-SCOPE-AND-ROADMAP.md).

## 6. Availability commitments to customers
A summary only. **The canonical wording is [INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md).** All of it is ⚖️ pending Indian counsel review, and the parameters are PO decision #4.
- **Live online:** every published invitation stays online for **at least 3 years after its last event**.
- **Then:** the owner can renew it **free, one year at a time**.
- **Owner rights:** the owner can download an archive at any time and delete at any time.
- **Takedowns:** only legal and abuse takedowns bypass these rules.
- **Drafts (2.2):** a celebration that was never published is outside this promise.

## 7. Product assumptions

| ID | Assumption | Test → gate |
|---|---|---|
| P1 | Families value one source producing both the invitation and the patrika | H1, H2 → Gate 5/Launch review |
| P2 | Marathi-speaking families in Maharashtra are a good first beta (English + Marathi) | Recruitment rate, onboarding demand question → Launch review |
| P3 | WhatsApp is the main sharing channel | Share events, interviews → Launch review |
| P4 | Elders' clarity matters as much as aesthetics | Study elder scores → Gate 2 |
| P5 | Printing (local press or home) is common enough to matter | H2 (≥ 20% print) → Launch review |
| P6 | Email OTP is acceptable to beta creators | Sign-in drop-off → Gate 5/Launch review |
| P7 | 500 views per celebration is a safe upper bound for cost | View counter → Launch review |
| P8 | Formal RSVP is not essential for the MVP | Fake-door rate → Launch review |

## 8. Research inputs

- **Product research questions:** P1–P8 (§7).
  - P2 has changed: the beta now tests **Marathi-speaking families** (English + Marathi) instead of four languages.
  - Gujarati and Hindi demand is measured by an onboarding question until their packs pass L2.
- **Market observations** (from earlier revisions):
  - Existing digital invitations lean on templates, video and gold ornament.
  - Indic text in image exports often has broken conjuncts.
  - Print-ready patrikas are rare.
  - Family models assume a bride, a groom and two families.
  - These gaps motivate D2, D18, [UX-AND-DESIGN-DIRECTION](UX-AND-DESIGN-DIRECTION.md) and the inclusive family model.
- **Regulatory facts** (verified earlier; ⚖️ interpretation pending counsel):
  - DPDP Rules: consent-manager provisions from 13 Nov 2026; most obligations from 13 May 2027; personal-data breach reporting within 72 hours.
  - CERT-In directions: incidents reported within 6 hours; ICT logs kept 180 days within India.
  - IT Rules 2021: grievance officer; takedown timelines; 180-day preservation after removal.
- **Platform facts** (verified in this cycle):
  - Prisma 7 configures the connection URL in `prisma.config.ts` and needs driver adapters.
  - Prisma supports `uuid(7)`.
  - Partial indexes in Prisma 7 need a preview feature, and an open issue reports migration churn.
  - Vercel Spend Management pauses production by default.
  - Flat Rate excludes media-majority delivery.

## 9. Open product decisions
These are tracked in [OPEN-QUESTIONS-AND-RISKS §1](OPEN-QUESTIONS-AND-RISKS.md), each marked **PENDING PRODUCT OWNER DECISION**:
- #3 beta customer languages (proposed: English + Marathi);
- #4 hosting parameters ⚖️;
- #8 credit line on guest pages;
- #9 beta scope and cities;
- #10 RSVP fake door;
- #14 Google sign-in at beta;
- #17 watermark and monetisation of draft exports (recommended: no watermark, free) (2.2);
- #18 approval checklist and the "usually within 24 hours" wording (2.2);
- #19 (decided 13 Dec 2026): without a counsel-approved reviewer procedure, the beta runs without photo uploads;
- #20 the two MVP designs, chosen at Gate 2 (2.2);
- #21 deleting inactive never-published drafts ⚖️ (2.2).

**Retired (2.2):** #16 "exports require a published version" is replaced by draft exports (D39). Published exports still require an approved version.
