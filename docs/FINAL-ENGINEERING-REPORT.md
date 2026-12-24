# Final engineering report: 24 Dec 2026

Evidence: [TEST-REPORT.md](TEST-REPORT.md), [SECURITY-AUDIT.md](SECURITY-AUDIT.md),
[PRODUCT-TRACEABILITY.md](PRODUCT-TRACEABILITY.md), [COMPLETION-ROADMAP.md](COMPLETION-ROADMAP.md).

**In short:** everything the closed beta needs that can be built and checked on one computer is built and
passes its tests, except the PDF page size (P3), which Chromium cannot meet. Nothing has run in the cloud, no
person has reviewed it, and Gate 1 is open.

## A. Status

| Area | Status |
|---|---|
| Product implementation | Complete for the closed-beta scope, with photo uploads built but switched off |
| Engineering requirements | Complete locally except P3. Four small P3-priority items are deliberately left (roadmap A6 to A9) |
| Local automated tests | All pass except the two P3 tests |
| Security | Internal review done, 16 findings fixed. **No independent test** |
| Performance | Fonts measured: 72.5 KB for English pages, 336 KB for Marathi (target 200 KB: a decision). No device or load tests |
| Accessibility | Automated checks pass (axe on 16 pages, keyboard walk, 320 px). No test with a screen reader |
| External integrations | **None verified.** Blob, Resend, error tracking, cron and serverless Chromium have never run |
| Gate 1 | **OPEN** |
| Production readiness | **Not ready.** Prepared: configuration checks, runbooks |

The six states asked for:

| State | |
|---|---|
| Engineering complete | Yes for the beta scope, except P3 |
| Local automated verification complete | Yes, with P3 failing |
| External integration verified | No |
| Human validation complete | No |
| Gate 1 accepted | No |
| Production deployment authorised | No |

## B. What was built or changed in this round

| Area | What | Where |
|---|---|---|
| Publishing | One lock per invitation; decisions tied to the reviewed version; public files always follow the state | `src/modules/publishing/lifecycle.ts`, `service.ts` |
| Admin security | Second-factor endpoints closed; backup codes; fresh code for takedowns | `app/api/auth/[...all]/route.ts`, `app/_actions/admin.ts` |
| Exports | Each file rendered once; limits; two-phase keepsake archive | `src/modules/exports/`, `src/lib/zip.ts` |
| Builder | Side-by-side language check, fit warnings, event notes, step order, phone preview | `app/c/[id]/edit/` |
| Guest page | Marathi vowel signs on names no longer cropped; buttons aligned | `src/modules/rendering/styles.ts` |
| Privacy | Hidden and city-only places reveal nothing more; consent enforced everywhere | `src/modules/rendering/idoc.ts`, `src/modules/auth/session.ts` |
| Restore | Deletions, takedowns and holds are replayed onto a restored backup | `src/modules/maintenance/replay.ts`, `scripts/db-replay.ts` |
| Operations | Health, readiness, request IDs, metrics, configuration checks | `app/api/health`, `app/api/ready`, `src/lib/` |
| Packaging | Local data kept out of server functions: 292 MB down to 95 MB | `src/lib/local-data.ts`, `scripts/check-bundle.ts` |
| Dependencies | Patched `effect` and `mysql2` | `package.json` |
| Tests | Browser journey, lifecycle races, restore drill, exports, keyboard, reflow, cropping | `test/` |
| Documents | Runbooks and human review pack | `docs/runbooks/`, `docs/review/` |

## C. Tests

The table of commands, exit codes and counts is in [TEST-REPORT.md](TEST-REPORT.md#summary). Limits: one
Windows computer, synthetic data, local PostgreSQL, a local Chrome, no network services.

## D. What blocks a launch

| Kind | Items |
|---|---|
| Known code defects | P3 only: A5 is 420 × 594.96 pt and A4 594.96 × 841.92 pt, outside ±0.1 pt |
| Missing implementation | Nothing the beta needs. A separate render host is not built (only needed if the first choice fails) |
| Accounts and services | Hosting, database, two file stores, email, error tracking, log drain |
| Human review | 2 Marathi reviewers, designer, Hindi/Gujarati letter shapes, screen-reader and phone tests, counsel ⚖️, independent security test |
| Physical validation | 2 print shops and 1 home printer: approved, not started |
| Product decisions | Section E |
| Production infrastructure | None exists. A restore drill at the provider is required before the beta |

## E. Open decisions (product owner)

- **#1 Share domain:** pending. QR codes and links are refused outside local use until it is set.
- **#19 Photo uploads:** the planning documents say decided on 13 Dec (no uploads without a counsel-approved
  procedure); the brief says open. Uploads stay off. Please confirm which holds.
- **#20 Designs:** pending until Gate 2. All four are candidates; none is approved.
- **P3:** how to resolve it once print evidence exists.
- **Fonts on Marathi pages:** accept 340 KB, or pick an option in [FONT-BUDGET.md](FONT-BUDGET.md).
- **Smaller:** #10 RSVP interest, #11 counsel, #14 Google sign-in, #17 watermark, event time zone, region,
  the monitored reply address for takedown appeals.

## F. Git

- Branch `main`; all work is in local commits ahead of `origin/main`, which is still at `09b1b07`.
- Nothing was pushed or deployed, no cloud or paid service was created, and no email was sent.
- The push safeguard is in place ([GIT-PUSH-SAFEGUARD.md](GIT-PUSH-SAFEGUARD.md)). The old
  `aamantra-poc` worktree is untouched.

## G. Gate 1

From the Gate 1 revision 3 report. This round re-ran the application's own tests, not the PoC suites.

| Group | Local | Still needed | Status |
|---|---|---|---|
| V letter shaping | Pass | Named devices, host | Pending |
| P PDF | **P3 fails**; rest passes | Viewers, print shops, host | **FAIL** |
| X text extraction | X1 passes | Four viewers | Pending |
| N native review | Packs ready | 2 Marathi reviewers, Hindi/Gujarati | Not started |
| R print | Files and checklist ready | 2 shops, 1 home printer | Not started |
| I images | Pass | WhatsApp and other apps (needs a hosted URL) | Pending |
| O operations | Script ready | Cloud hosts | Blocked |
| D determinism | Pass | Host | Pass locally |
| M1, M2, M3 | Pass | Host; latency in Mumbai | Pass locally |
| M4 rendering decision | Parts 1 to 3 pass | Signed human review | Pending |

## H. Next actions that need the product owner

1. Name the city and channel for the print test, so quotes can be requested (approved, up to ₹60,000).
2. Book the two Marathi reviewers and the designer; give them [the review pack](review/HUMAN-REVIEW-PACK.md).
3. Decide #1, and confirm #19.
4. Engage counsel (#11).
5. Authorise a hosting test, with a budget, when ready. It unblocks groups O, I and the host re-runs.
