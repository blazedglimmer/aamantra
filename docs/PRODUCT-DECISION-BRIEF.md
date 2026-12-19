# Product decision brief

Prepared 19 Dec 2026 for the product owner.
- I have not chosen any answer. Each section gives the facts, the options and what the code does in
  the meantime.
- Where the planning documents contain a recommendation, it is quoted as theirs.

## #1: Canonical public share domain (PENDING)

**What depends on it:**
- the URL inside every printed QR code;
- the links people share;
- OG card URLs.

Printed codes can never change (D17), so this must be settled before anything is printed for real
(Gate 4).

**Options** (from OPEN-QUESTIONS §1.1):
- (a) a path on the main domain, `aamantra.quenori.com/i/{slug}`;
- (b) a short dedicated share domain.

The planning documents *recommend* (b): owned by Quenori, auto-renewed and registered for several
years, with DNS in the same account as the main domain.

**Questions with the answer:**
- who hosts DNS;
- the Resend sender-domain records.

**What the code does now:**
- `SHARE_BASE_URL` is empty by default.
- Outside local development, no URL is embedded in a QR code or share message until it is set
  (tested).
- Local development uses a synthetic URL.
- Setting the variable is the only change needed; no code depends on the choice.

## #19: Photo uploads in the beta (DISCREPANCY, please confirm)

**The discrepancy:**
- The planning documents record #19 as **decided on 13 Dec 2026**: "without a counsel-approved
  reviewer procedure, the beta runs without photo uploads" (PRODUCT-REQUIREMENTS §9,
  OPEN-QUESTIONS).
- This campaign's brief lists #19 as **open**.

I have not changed either record. Please confirm one of:
- (a) the 13 Dec decision stands: no uploads until counsel approves a reviewer procedure;
- (b) it is reopened, and you have a new position.

**What the code does now:**
- `PHOTO_UPLOADS_ENABLED=false` by default. Every entry point refuses uploads (tested).
- The upload pipeline is built and tested so that switching it on is a configuration change:
  - signatures checked on bytes;
  - metadata and GPS stripped;
  - dedupe;
  - public copies only after approval;
  - withdrawal on takedown;
  - orphan sweeps.
- What is still missing to switch it on:
  - the ⚖️ reviewer procedure (depends on #11, counsel);
  - a real private store (not provisioned).

## #20: The final two beta designs (PENDING, decided at Gate 2)

**State of the candidates.** Four candidates exist in code, all with status
`CANDIDATE_PENDING_GATE_2`:
- Akshar;
- Utsav;
- **Mudra** (new this campaign: a seal generated from the celebration's own data);
- **Patrika** (new: the conventional control, G).

**Behind a flag.** Mudra and Patrika are offered only when `DESIGN_STUDY_ENABLED=true` (off by
default).

**What exists so far.** [DESIGN-COMPARISON.md](DESIGN-COMPARISON.md) records engineering facts only:
- surfaces;
- page counts;
- fonts;
- text extraction.

The OG card sizes for all four (20–51 KB, limit 250 KB) are in `test/render/pdf.test.ts`.

**What is missing.** There is no designer review, cultural review or Gate 2 study yet, so none of
the four is approved and I have not ranked them. The D42 definition ("two experiences differing in
lead element and structure") is the agreed rule for choosing.

## Event time zone: policy note (decision optional)

**Current approved behaviour.** Every event time is wall-clock Indian Standard Time:
- `Event.timezone` exists in the database, defaults to `Asia/Kolkata`, and is never set by the UI.
- Calendar files declare `Asia/Kolkata`.
- This campaign fixed the guest page's countdown and day-of companion, which used the guest's
  device zone, to compute in IST.
- The fix is a correction to the approved behaviour, not a change of it.

**Consequences of keeping IST:**
- Correct for every venue in India, wherever the guest is. A guest in London sees the IST time,
  labelled as such, and the calendar file converts it.
- An event held abroad would show IST-labelled times. That is wrong for the guest, unless the family
  writes local times and accepts the IST label.

**Tying times to the venue** would need:
- a zone per venue, inferred or chosen;
- the UI to set it;
- per-zone calendar and countdown logic;
- tests for zones with daylight saving.

My rough estimate is about a week of work. It matters only for celebrations outside India. The
beta's scope and cities are still decision #9.

**Engineering view:** no change is needed for an India-only beta. Please decide before any
celebration abroad is supported.

## Other decisions this campaign surfaced

**Font budget for Marathi pages:**
- The 200 KB target cannot be met with three Devanagari faces.
- The measured figure is 336 KB.
- [FONT-BUDGET.md](FONT-BUDGET.md) justifies a 340 KB budget and lists the alternatives:
  - drop Devanagari bold on the web (about 224 KB);
  - one Devanagari family per page;
  - both (about 117 KB).

  These change the look of the designs, so they belong in the Gate 2 study.
- **Accept 340 KB, or choose an alternative.**

**P3 (PDF page box):**
- Chromium cannot produce ISO A5 within ±0.1 pt by any method ([P3-INVESTIGATION.md](P3-INVESTIGATION.md)).
- The options are physical evidence first, then your decision; the tolerance is not changed by me.
- Physical validation is approved but not started. To start it, I need the city and a sending
  channel.
