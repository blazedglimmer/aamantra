# UX and design direction

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

**Status:**
- **Direction:** no creative direction has been chosen. Three are prototyped against a conventional control, and the study at Gate 2 (19 Feb 2027; baseline W6) decides on evidence (D26).
- **Decided 14 Dec 2026 (#5):**
  - prototype A, C, D (standalone and as a shared element) and G;
  - designer SOW 1 committed, SOW 2 as an option ([MVP-SCOPE-AND-ROADMAP §10.1](MVP-SCOPE-AND-ROADMAP.md)).
- **Accepted 14 Dec 2026:** D42 (what "two designs" means, §4.1).
- **Still open:** the final two designs are PO decision #20, decided at Gate 2. The study weights (§5) can be adjusted before the study starts, never after.

## 1. What makes it "Aamantra" in any direction

1. **The celebration's own data is the ornament.** Names, scripts, events, families and places generate the visuals. No stock clip art, no envelope opening, no gold-gradient foil by default.
2. **Script-native typography.** Each script is set by its own rules (headline bar, matra spacing, line height). Never a translated layout with a fallback font.
3. **Designed twice: screen and paper.** Every design has a web composition and a print composition, designed together. The PDF is never a screenshot of the web page.
4. **Brief, meaningful motion.** Motion shows writing, drawing or arriving. It lasts ≤ 1.5 s, can be skipped, respects `prefers-reduced-motion`, and never hides the date or venue.
5. **Guest utility first.** Who, when, where and how to get there are reachable within one screen and one tap, in the WhatsApp in-app browser on an entry-level Android phone.
6. **Regional colour from craft, not "wedding gold".** Palettes are drawn from regional textiles (Paithani, Bandhani, Patola, Banarasi, Phulkari), as colour only, with cultural review.
7. **Inclusive by construction.** No layout assumes two families, a bride and a groom, or a religion. Invocations are optional and come from tradition packs.

## 2. The seven directions

### A. Akshar: "the names are the art" (living typography)
| Attribute | Detail |
|---|---|
| Core visual concept | The family's own script is the hero. Names are set as large, carefully composed lockups. The Devanagari headline bar (shirorekha) extends into one continuous thread linking names → dates → places → families. Gujarati, with no headline bar, uses a baseline thread; Latin uses a hairline. One spot colour plus one accent. An optional invocation is a typographic ornament, not clip art |
| Guest interaction | The name lockup reveals along the thread on open (≈ 1.2 s; skippable; static under reduced motion). Five short panels (Names · When · Where · Family · Blessing) replace a long scroll. The language chip re-sets the lockup with a crossfade |
| Creator experience | Choose a typographic *voice* (Classical, Contemporary, Calligraphic) and a palette rather than a "template". Creators see their own names in every voice within the first minute. Few knobs |
| Mobile experience | Text-led compositions reflow with fluid type; panels swipe with the thumb; first paint is fast because no hero photo is needed |
| Print / PDF | The strongest print story: a stationery-grade typographic patrika. A single spot colour suits local presses and survives grayscale home printing |
| Cultural adaptability | Works for every community and for secular celebrations. Each customer language (beta: Marathi, English) needs a native-reviewed type system; each future script needs its own pairing and thread rule |
| Performance & accessibility | Excellent. Body text is real text; only the hero lockup is SVG, with an `aria-label`. The main cost is the font budget (2 weights per script) |
| Implementation complexity | Medium–high. The hero lockup is shaped at publish time with HarfBuzz (harfbuzzjs, WASM) and emitted as SVG paths; everything else stays live text, with a static fallback. Fonts carry no stroke order, so the effect is a mask revealing along the thread, not true handwriting |
| Why memorable | Guests see *their names*, written beautifully in *their script* |
| Why different | Competitors decorate around names and set Indic text in one default font, often with broken conjuncts in image exports. Indic typography as the design itself is rare and hard to copy well |

### B. Kutumb Atlas: "the families are the story"
| Attribute | Detail |
|---|---|
| Core visual concept | A designed map of the people coming together: each family is a cluster around the celebration. Inspired by family registers and vanshavali scrolls, drawn as modern information design |
| Guest interaction | "Find your family": tap a cluster to see its members, blessings and memorial mentions, with relationship hints |
| Creator experience | The family step becomes the main step: drag people into groups, with kin terms from packs. Data entry is heavy |
| Mobile experience | Clusters collapse into an accordion; a zoomable SVG is an enhancement |
| Print / PDF | A strong family page on A4 and grouped lists on A5, matching the patrika convention of listing hosts and well-wishers (आमंत्रक, स्वागतोत्सुक, शुभेच्छुक) |
| Cultural adaptability | Handles any number of families, blended and chosen families, and same-sex couples. A radial layout avoids implying hierarchy |
| Performance & accessibility | Needs an accessible list equivalent. Moderate |
| Implementation complexity | High: graph layout plus print pagination |
| Why memorable | Guests see themselves; elders feel honoured |
| Why different | No mainstream product designs the family list as an artefact |
| **Verdict** | Too dense to lead. **Adopt it as the treatment of the Families section** |

### C. Utsav Line: "time and place are the hero" (itinerary and day-of companion)
| Attribute | Detail |
|---|---|
| Core visual concept | The celebration drawn as one route line; each event is a stop with its own colour, time, place and note. The visual cues come from wayfinding and panchang grids, not paper and foil |
| Guest interaction | The line is the navigation: tap a stop for details, map, calendar and directions. A countdown beforehand; **on the day, a live companion** ("Now: Haldi at home until 1 pm · Next: Sangeet 7 pm"); a keepsake timeline afterwards. All computed in the browser from the static page |
| Creator experience | The events step is the main step: the line grows as events are added and is reordered by dragging. A single event becomes a strong date block |
| Mobile experience | A vertical line suits phones. The most scannable direction (target: venue found in < 5 s) |
| Print / PDF | A typeset कार्यक्रम पत्रिका: vertical on A5, horizontal on A4 landscape |
| Cultural adaptability | Works for any celebration with at least one event. Fixture F3 tests whether a single-event celebration still feels rich |
| Performance & accessibility | Excellent: an ordered list plus light SVG and one small client island |
| Implementation complexity | Medium |
| Why memorable | Usefulness brings guests back during the celebration days |
| Why different | No competitor makes the itinerary the identity or acts as a companion on the day |

### D. Mudra: "a seal unique to every celebration" (generative identity)
| Attribute | Detail |
|---|---|
| Core visual concept | A unique, deterministic emblem generated from the celebration's data: events → petals, families → rings, date → rotation, and the chosen pattern family → stroke grammar (rangoli geometry for Marathi; others later; a modern geometric family for secular). It appears on every surface: web hero, PDF seal, QR centre, OG image, favicon |
| Guest interaction | The seal draws itself through a dot grid, as in rangoli practice; tapping it reveals what it encodes |
| Creator experience | Pick a pattern family and palette, and "shuffle" for variations. The seal grows as events and families are added |
| Mobile experience | Lightweight SVG with stroke animation |
| Print / PDF | A single-colour vector, ideal for spot colour and later foil |
| Cultural adaptability | Each pattern family is reviewed by cultural advisers. The generator never produces sacred symbols; those appear only as an optional invocation from a pack |
| Performance & accessibility | Excellent; decorative SVG (`aria-hidden`) with a text explanation |
| Implementation complexity | Medium. Needs a large seed sweep reviewed by the designer and rules for edge inputs |
| Why memorable | "Our seal": ownable, keepable, and recognisably Aamantra |
| Why different | A unique identity generated per celebration is new in this category |

### E. Chitthi: "a letter from the family"
| Attribute | Detail |
|---|---|
| Core visual concept | A personal letter in the family's voice: first person, from the elders, modernising the inland-letter nostalgia without postal marks |
| Guest interaction | Reads like a letter, with event details as a "P.S." card stack; a voice note comes in V1.1 |
| Creator experience | Writing-led, with tone presets and a wording library |
| Mobile experience | Excellent: a single reading column |
| Print / PDF | A folded A5 or A4 letter |
| Cultural adaptability | Works everywhere; honours the elders' voice |
| Performance & accessibility | Excellent |
| Implementation complexity | Low–medium (mostly content design) |
| Why memorable | Emotional and personal |
| Why different | Most invitations are formulaic |
| **Verdict** | **Adopt it as wording tones plus an optional "Letter" section; the voice note comes in V1.1** |

### F. Akhbaar: "the celebration gazette"
| Attribute | Detail |
|---|---|
| Core visual concept | An editorial newspaper layout: headline, columns, the couple's story, the schedule as a programme guide |
| Guest interaction | Read and share "articles" |
| Creator experience | Needs more content, so more effort |
| Mobile experience | Columns collapse to one |
| Print / PDF | Excellent as a keepsake broadsheet |
| Cultural adaptability | Young, urban tone; may feel irreverent to traditional families |
| Performance & accessibility | Good |
| Implementation complexity | Medium |
| Why memorable | Novel and shareable |
| Why different | Rare in Indian digital invitations |
| **Verdict** | A later theme for custom celebrations |

### G. Jeevant Patrika (refined): the control
| Attribute | Detail |
|---|---|
| Core visual concept | The traditional patrika brought to life, with textile borders and subtle motion; no envelopes, no gold gradients |
| Guest interaction | Scroll through familiar sections with gentle reveals |
| Creator experience | Familiar choices: border, palette, motif |
| Mobile experience | Good if ornament stays restrained |
| Print / PDF | Very good |
| Cultural adaptability | Good, though motifs risk favouring some communities |
| Performance & accessibility | Good with SVG/CSS ornament |
| Implementation complexity | Low–medium |
| Why memorable | Comforting and familiar |
| Why different | The least different |
| **Role** | **The control:** shows whether novelty beats familiarity, especially with elders |

## 3. Comparison
Scores are 1–5 (higher is better). They are a starting judgement, replaced by prototype data at Gate 2.

| Criterion | A Akshar | B Kutumb | C Utsav Line | D Mudra | E Chitthi | F Akhbaar | G Control |
|---|---|---|---|---|---|---|---|
| Distinctiveness | 5 | 4 | 4 | 5 | 3 | 4 | 2 |
| Cultural breadth | 5 | 4 | 5 | 4 | 5 | 2 | 4 |
| Print strength | 5 | 4 | 4 | 4 | 4 | 5 | 4 |
| Guest clarity on mobile | 4 | 2 | 5 | 4 | 4 | 3 | 4 |
| Low creator effort | 5 | 2 | 4 | 5 | 3 | 2 | 5 |
| Low build effort | 3 | 2 | 4 | 3 | 4 | 3 | 4 |
| Brand-language potential | 5 | 3 | 4 | 5 | 3 | 2 | 1 |
| Performance & a11y | 5 | 3 | 5 | 5 | 5 | 4 | 4 |
| **Total (of 40)** | **37** | 24 | **35** | **35** | 31 | 25 | 28 |

## 4. Recommendation: prototype Akshar, Utsav Line and Mudra against the control

- **Three different ideas** of what makes Aamantra recognisable: typography (A), usefulness (C), and a generative identity (D).
- **All three avoid the clichés.** Each prints well and runs light on mobile.
- **They combine well.** A hybrid is chosen only on evidence, and the decision is recorded.
- **Nothing is discarded:** Kutumb and Chitthi become section treatments, and Akhbaar a later theme.
- **Not finalised:** no direction is chosen before §5.

### 4.1 The two MVP design experiences (2.2, D42; ACCEPTED 14 Dec 2026; final choice at Gate 2, PENDING PRODUCT OWNER DECISION #20)
- **Roles in the study:**
  - **Akshar (A)** is the candidate *typography-led* experience: the names lead.
  - **Utsav Line (C)** is the candidate *itinerary-led* experience: time and place lead.
  - **Mudra (D)** is prototyped twice: as a standalone direction, and as a **shared identity element** (the seal on the PDF, QR centre, OG and favicon) that either experience can carry.
  - **G** is the control.
- **What "two designs" means:** two **experiences**, not two colour themes. They must differ meaningfully in what leads (names vs time and place), in page structure (panels vs route line) and in navigation.
- **Selection at Gate 2:**
  - the MVP gets the two highest-scoring directions that differ meaningfully;
  - if one direction dominates, Design 2 is a **contrasting variant** of it, agreed at Gate 2, that still leads with the other element;
  - a hybrid is chosen only on evidence.
- **Shared by both designs** (built once):
  - the IDoc, section registry and data mapping;
  - the per-script type system and fonts;
  - the print engine and the text-fit rules;
  - share, QR and OG handling;
  - the Mudra seal, if adopted.
- **Specific to each design:** layout, hero, navigation pattern, motion, ornament, palettes, and print composition.

## 5. Prototype protocol and decision rule

- **Build** (designer + engineer, ≈ 1.5–2 weeks), for each of A, C, D and G:
  - a coded mobile prototype (a Next.js route with fixture JSON, no backend);
  - an A5 PDF and a story PNG through the PoC renderer;
  - an OG image.
- **Fixtures** (English + Marathi; every direction handles all three):
  - F1: a Marathi Hindu wedding with 5 events over 3 days, 2 venues plus home and long family lists; Marathi + English.
  - F2: an inter-community or same-sex engagement with 3 family groups and no bride/groom assumption; English + Marathi.
  - F3: a 75th birthday (अमृत महोत्सव) with one event and few photos; Marathi + English.
- **Script stress test** (internal, not shown to participants): each direction's hero, events and families sections are rendered with Hindi and Gujarati content and reviewed by the designer and the L1 reviewers. This confirms each direction can extend to them later.
- **Participants (12–20):**
  - 6–8 creators planning a celebration within 12 months;
  - 6–8 guests, including ≥ 4 aged 50–70;
  - Marathi speakers and English-only users, from at least 2 cities (e.g. Pune, Mumbai);
  - plus 2 print-shop owners.
- **Method:**
  - 45-minute moderated sessions, with the order counterbalanced.
  - Timed task: find the date and venue of a given event; also switch language and explain who is inviting.
  - 7-point ratings: beauty, clarity, "feels like us", "would send to the family group".
  - Rank the printed A5 samples, then compare the favourite with 2 anonymised competitor-style samples (tests H4).
- **Evaluation criteria (2.2; weights RECOMMENDED, adjustable by the product owner before the study starts, never after):**

| Criterion | Weight | Evidence |
|---|---|---|
| Visual distinction | 15 | Competitor comparison (H4); designer panel |
| Cultural relevance | 15 | "Feels like us"; elder ratings; cultural review |
| Indic readability | 15 | Marathi native review; Hindi/Gujarati stress test; 200% text size |
| Mobile usability | 15 | Timed date-and-venue task; low-end Android test (S6) |
| Print quality | 15 | Print-shop ranking of the A5 samples; grayscale print |
| Personalisation | 10 | How strongly the family's own data shapes the result, judged against the fixtures |
| Rendering complexity (lower is better) | 10 | Engineer estimate; PoC renderer behaviour; JS size |
| Design build and maintenance time (lower is better) | 5 | Designer and engineer estimate for web + print + image |
| **Total** | **100** | Each criterion scored 1–5, then weighted |

- **Decision rule:**
  - **Hard thresholds** for any direction to ship: task time no worse than the control, and elder clarity ≥ 6/7.
  - Among those that pass, the weighted score ranks the directions. The MVP takes the top two that differ meaningfully (§4.1).
  - If two directions are within noise, choose the better print ranking and the lower build effort.
  - The decision is recorded as an ADR at Gate 2.
- **Output:** Aamantra Design Language v0.1, plus specifications for the 2 MVP designs.
- **Duration:** 2–3 weeks, overlapping with foundations.

## 6. Builder experience
- **Names first:** the first screens ask for the celebration type, tradition and languages, then the principals' names. The creator then **sees their own names in every design** before entering anything else.
  - The draft lives only in the browser until sign-in (D9). A visible notice says **"Saved on this device only"** (2.2, D44).
  - Sign-in (email OTP) is asked for at the first photo upload, export, publish or "Save to my account".
  - After sign-in, the draft is imported once as a new celebration and the notice changes to "Saved to your account". If the browser's storage was cleared, or the creator is on another device, the builder explains that a draft started before sign-in stays on the device where it was started ([PRODUCT-REQUIREMENTS §5](PRODUCT-REQUIREMENTS.md)).
- **Order:** type → tradition & languages → names → **design (live preview)** → events & venues → families → photos → words → review → publish.
- **Checklist navigation:** steps can be visited in any order; optional fields can be skipped; progress is visible.
- **Autosave** per section, with a revision check (D8):
  - a conflict shows "reload latest";
  - unsaved edits are kept locally, so a closed tab or a flaky network loses nothing.
- **Tradition packs** supply labels, honorifics, kin terms and wording in English and Marathi. Free-text overrides are always possible; the pack never blocks the family's own wording.
- **Bilingual fields (2.2, D45):**
  - for a bilingual celebration each field shows one input per language (tabs on a phone, side by side on larger screens);
  - required fields are marked in each language;
  - nothing is translated or transliterated automatically.
  - Rules: [PRODUCT-REQUIREMENTS §3](PRODUCT-REQUIREMENTS.md).
- **Switching designs** never loses data. Sections can be shown, hidden and reordered within the design's rules.
- **The review step** flags:
  - text that doesn't fit (with the field to shorten);
  - missing essentials (a date or venue);
  - any language with incomplete content.
- **Downloads before publishing (2.2, D39):** "Download PDF" and "Download image" work from the draft at any time after sign-in. Draft PDFs have no QR code, and the download panel says so.
- **Publish** asks for the attestation. During the closed beta (2.2, D52):
  - the confirmation says the invitation will be reviewed, usually within 24 hours (wording PENDING PRODUCT OWNER DECISION #18);
  - the dashboard then shows **"Awaiting approval"**, with draft downloads still available;
  - on approval an email arrives and the share panel opens: WhatsApp message per language, copy link, downloads with QR;
  - if the invitation is rejected, the creator sees the reason in plain words and a "Edit and resubmit" action.
- **The family review link** is signed and read-only, so elders can check the invitation before it is shared. It expires after 30 days and the owner can renew it.
- **Target:** median creation time ≤ 15 minutes on a phone (H1).

## 7. Guest experience
- **The first screen** answers who is inviting, what for, when and where. One tap opens maps directions or adds the event to a calendar.
- **Fast everywhere:** a static page that loads quickly inside the WhatsApp in-app browser on an entry-level Android phone. No sign-in, ever.
- **Language toggle:** all of the celebration's content languages are embedded in the page and switch instantly.
- **Over time:** a countdown before the celebration; a day-of view if the chosen direction includes it; a keepsake presentation after the last event + 90 days. Content is never removed.
- **Motion:** ≤ 1.5 s, skippable, respects `prefers-reduced-motion`, and never hides the date or venue (D19). CSS/SVG only, no WebGL.
- **Footer:** a "Report" link and a link to the privacy notice. No ads, upsells or third-party trackers ([INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)).
- **Works without JavaScript (2.2):** the page is complete as static HTML; the islands only enhance it ([SYSTEM-ARCHITECTURE §6](SYSTEM-ARCHITECTURE.md)).
- **States a guest may see (2.2):**
  - "This invitation isn't available yet": awaiting first approval, no names shown;
  - "This invitation has been removed": takedown;
  - "This invitation is no longer available": unpublished or deleted.

  Each is short, in the celebration's primary language and English, and carries no personal details.

## 8. Print experience
- **Designed twice.** Every design has a print composition designed together with its web composition. The PDF is never a screenshot of the web page.
- **Formats:** A5 and A4, with a 6 mm safe zone, text ≥ 9 pt and hairlines ≥ 0.25 pt. Spot-colour-friendly palettes survive grayscale home printing.
- **QR codes** link back to the live invitation. They encode the permanent share URL (PO decision #1).
- **Tested** at two local presses and on a home printer at Gate 1 and again in W16.

## 9. Accessibility and performance
- **Real text:** all text is live text in the right `lang`. The only exception is a hero lockup shaped as SVG, which carries an `aria-label`.
- **Layout and contrast:** layouts survive 200% text size; colour contrast targets WCAG AA; touch targets are thumb-sized.
- **Screen readers:** Devanagari with TalkBack (Marathi) and VoiceOver is checked in WP10.
- **Proposed budgets ⚠️** (fixed at Gate 2 from spike S6):
  - guest-page LCP p75 ≤ 2.0 s;
  - fonts ≤ 200 KB per page (more triggers font subsetting, D29);
  - client JavaScript limited to the small islands (language toggle, countdown/keepsake state, share, view beacon).
