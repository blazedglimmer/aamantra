# Human review pack

What people must check, because no automated test can. **Nothing here is signed off.** Leave a result blank
until someone has really done it. Reviewers work with synthetic families only.

To see the product: README of the local commands in [IMPLEMENTATION.md](../IMPLEMENTATION.md) §7, or the
screenshots a test run writes to `.data/screens/`.

## 1. Marathi reviewer (native speaker, reads printed patrikas)

For each item note: correct / wrong / sounds odd, and the wording you would use.

| Check | Where |
|---|---|
| Suggested wording: invocations, openings, blessings, RSVP lines | Builder, "Words" |
| Roles, honorifics, family relations, ceremony names | Builder, "Names", "Family", "Events" |
| Dates and times: "रविवार, २१ नोव्हेंबर, २०२७", सकाळी / दुपारी / सायंकाळी with the hour ranges used | Guest page and PDF |
| Buttons and notices guests see: directions, calendar, countdown, "removed" page | Guest page, `/i/<link>` |
| Letter shapes: conjuncts (क्ष, ज्ञ, श्री, त्र), reph, matras above bold type | A5 PDF at 200 % and on paper |
| Text around Mudra's seal | Mudra design (study flag on) |

Reviewer, date, result: ______________________

Hindi and Gujarati are engine-level only: check letter shapes in the test PDFs, not wording.

## 2. Accessibility with assistive technology

Automated already: axe rules on 16 pages, reflow at 320 px, a keyboard walk through every page (each stop
named, visibly focused and on screen). That is not a conformance claim. People still check:

- [ ] TalkBack on Android (Marathi voice): open a guest page, switch language, hear names, date and place in
      a sensible order; Marathi read by a Marathi voice.
- [ ] VoiceOver on iPhone: the same.
- [ ] Create an invitation from start to submission with a screen reader; errors and "saved" are announced.
- [ ] System text size at its largest on a phone: nothing cut off or overlapping.

Tester, device, date, result: ______________________

## 3. Phones

- [ ] An entry-level Android on mobile data: guest page feels ready within about 2 seconds (target: LCP
      p75 ≤ 2.0 s).
- [ ] Paste the link into WhatsApp: preview image, names, right language. Needs the final domain (#1).
- [ ] Share button, "Add to calendar" and directions, on Android and iPhone.
- [ ] HEIC photo from an iPhone. Only once photo uploads are allowed (#19).
- [ ] Scan the QR code from the A5 print with three different phones. Needs the final domain (#1).

## 4. Print

Use the existing package: `poc/rendering/report/PRINT-SHOP-CHECKLIST.md`, and record results in
`PRINT-VALIDATION-LOG.md` next to it. It covers the P3 page-size question. Quotes and sending need the product
owner.

## 5. Designs (Gate 2)

[DESIGN-COMPARISON.md](../DESIGN-COMPARISON.md) has the study questions. No design is approved (#20).

## 6. Counsel ⚖️

Terms and privacy texts, the reviewer procedure for photos (#19), retention periods, grievance contact and
appeal wording, incident reporting (see [OPERATIONS.md](../runbooks/OPERATIONS.md)).

## 7. Independent security test

Scope for a tester: sign-in, admin second factor, access between accounts, guest and review links, uploads,
exports. [SECURITY-AUDIT.md](../SECURITY-AUDIT.md) is our own review and does not replace this.
