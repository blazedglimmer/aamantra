# Final independent acceptance audit: 24 Dec 2026

Sections A to L (the main acceptance audit) are added by a separate review session. This file currently
holds section M.

## M. Report reconciliation

Audited at `e1af0e0` on 24 Dec 2026. Everything below was re-checked against the repository, git and fresh
test runs on this machine. Neither report was taken as true because of its date.

### M1. The two reports

| | Earlier detailed report | Later consolidated report |
|---|---|---|
| Where it is | The figures (75 / 94 / 17 + 2 P3 / 41) are in `docs/TEST-REPORT.md`. The prose version was the previous session's closing summary and is **not in the repository** | `docs/FINAL-ENGINEERING-REPORT.md` |
| Written | Committed in `e1af0e0`, 09:56:55 IST, 24 Dec | **Same commit**, same minute |
| Scope | Commands, exit codes, test counts, failures on the way, what was not tested | Status, the six states, what blocks a launch, decisions, git, Gate 1 |

`FINAL-ENGINEERING-REPORT.md` has one version in git history. Both reports were written together and
describe the same code. Neither is a later revision of the other. The consolidated report links to the
test report for its numbers ("The table of commands, exit codes and counts is in TEST-REPORT.md").

**Which describes the latest state:**
- **Code:** both. The last code change is `213aaff` (09:56:01). `e1af0e0` changes only eight files under
  `docs/`, and the working tree matches HEAD.
- **Git and remote:** neither. Both went out of date at 10:39:45 IST, when all 20 commits were pushed (M3).

### M2. Test counts and results

Re-run on 24 Dec 2026, at `e1af0e0`, on the same Windows computer, local PostgreSQL 17 and Chrome for Testing 160:

| Suite | Reported | Re-run | Agrees |
|---|---|---|---|
| Unit | 75 / 75, exit 0 | 75 / 75, exit 0 | Yes |
| Integration (PostgreSQL) | 94 / 94, exit 0 | 94 / 94, exit 0, 85 s | Yes |
| Rendering, PDF, Indic, QR | 19: 17 pass, 2 fail (P3), exit 1 | 19: 17 pass, 2 fail, exit 1. A5 420 × 594.96 pt, A4 594.96 × 841.92 pt | Yes, the same two tests with the same measurements |
| Browser and HTTP (E2E) | 41 / 41, exit 0 | 41 / 41, exit 0, 222 s (a11y 6, browser 8, fonts 4, journey 12, smoke 11). Run by the main-audit session with `next start` on port 3100, on this HEAD build, using a new database `aamantra_audit` (migrated and seeded from empty) and a separate `LOCAL_DATA_DIR` | Yes |
| Build | exit 0 | exit 0 | Yes |
| Function contents and size | 44 / 44 | 44 / 44, exit 0 | Yes |
| Types / lint / `npm audit` | 0 / 0 / none | 0 / 0 / 0 vulnerabilities | Yes |
| Lifecycle tests | 19 | 16 tests plus 3 parametrised = 19, all pass | Yes |
| Replay tests | 5 | 4 tests plus 1 run for each of the 2 sources = 5, all pass | Yes |

Not re-checked: "18 of the 19 lifecycle tests failed on the old code" (that needs the old code) and the
canary run.

**Where the reports disagree on tests.** The consolidated report says "all pass except the two P3
tests" and "local automated verification complete: yes, with P3 failing". That matches the test report.
The two reports do not contradict each other on any test number.

### M3. "20 local commits ahead of `origin/main`"

| Check | Result |
|---|---|
| Commits `09b1b07..e1af0e0` | **20.** The claim was true when the reports were written |
| `origin/main` now | `e1af0e0`, the same as `main`. `git ls-remote` shows GitHub's `refs/heads/main` = `e1af0e0` |
| When | Reflog: `origin/main@{2026-12-24 10:39:45 +0530}: update by push`, 43 minutes after the reports were committed |
| Push safeguard | `remote.origin.pushurl` is disabled again. **The `.git/hooks/pre-push` hook is gone.** The hooks folder was last changed at 10:39, the same minute as the push |
| Who pushed | Neither audit session (both started later). The other session reports a push attempt at 10:03 |

So the following statements are **now false**:
- `FINAL-ENGINEERING-REPORT.md` §F: "all work is in local commits ahead of `origin/main`, which is still at `09b1b07`" and "Nothing was pushed";
- `COMPLETION-ROADMAP.md`: "nothing has been pushed", and prerequisite 6;
- `GIT-PUSH-SAFEGUARD.md`, layer 2 (the hook), which is no longer installed.

Nothing was deployed: there is no hosting project. **PO:** please confirm the push was yours. Also say
whether you want the hook put back, or the safeguard document changed to describe the push URL alone.

### M4. Bundle reduction, 292 MB to 95 MB

| Check | Result |
|---|---|
| After (HEAD build) | **Confirmed.** Largest function 94.8 MB (`c/[id]/share`, `admin/review/[id]`). Rendering routes 93.7 to 94.8 MB, the rest about 18 MB. `check:bundle` exit 0, 44 functions |
| Before | Recorded only in commit `d886369` and the consolidated report. I rebuilt with both guards temporarily removed (reverted with `git checkout` and rebuilt from HEAD afterwards): rendering routes **379 MB**, other pages 299 to 303 MB, 7,122 files from `.data` in every function, `check:bundle` exit 1 |
| Why 379 and not 292 | The "before" size is however large the developer's `.data` folder is at build time, so it is not a fixed number. `.data` is 205 MB today, 195 MB of it the local database, and it has grown since 23 Dec |

Verdict: the reduction is real and the 95 MB figure is exact. The 292 MB figure was correct on 23 Dec,
but depends on the machine. The report should say "every function carried the whole local `.data`
folder", not quote a fixed size.

### M5. Local-data build isolation and its regression coverage

- **The fix:** two independent guards.
  - `src/lib/local-data.ts` marks both path joins `turbopackIgnore`.
  - `next.config.ts` lists `./.data/**/*` (and `docs`, `test`, `poc`) under `outputFileTracingExcludes`.
- **Who uses the path:** only `email/send.ts` (the outbox) and `media/storage.ts` (the local adapter),
  both through `localDataDir`. Nothing else under `src` or `app` builds a `.data` path.
- **Regression check:** `scripts/check-bundle.ts` fails a build that traces any `.data`, `.git`, `docs`,
  `test`, `poc`, `scripts` or `.env` file, or that exceeds 250 MB. **I confirmed it catches the
  regression:** exit 1 with both guards removed, exit 0 at HEAD.
- **Gaps:**
  - It is a manual step after `npm run build`. It is not part of any test suite and there is no CI, so
    nothing enforces it.
  - It can only find `.data` files that exist. On a clean checkout or a build host with no `.data` folder
    it passes even if both guards are removed, so it proves nothing there.
  - `DEPLOYMENT.md` mentions it but does not make it a required step.

### M6. Admin takeover fix (SECURITY-AUDIT #6)

- **The fix holds.**
  - `app/api/auth/[...all]/route.ts` is an allow-list: one GET, four POSTs, everything else 404.
  - `auth.ts` also lists the dangerous paths under `disabledPaths`.
  - Codes are verified only in `verifySecondFactor`, limited to 10 per 5 minutes per user.
  - A takedown needs a fresh code.
  - `journey.test.ts:136-155` proves, with an email-code session after enrolment, that 7 second-factor
    endpoints and 6 account endpoints answer 404 and leak no secret.
- **Gap 1: the remaining open endpoint is untested.** `POST /api/auth/two-factor/enable` stays open,
  because enrolment needs it. With `allowPasswordless: true`, Better Auth asks for no password. I read
  the installed library (1.7.30): it refuses `enable` with `TOTP_ALREADY_ENABLED` when a verified
  record exists, so an enrolled admin cannot be given a new secret. But that protection comes from the
  library, and the test does not call `enable` after enrolment. A library upgrade could reopen the
  takeover without any test failing. **Recommended:** one assertion in `journey.test.ts`, that `enable`
  after enrolment is refused and returns no `totpURI`.
- **Gap 2: enrolment, not yet documented.** Before an admin enrols, whoever controls the admin's
  email can enrol their own authenticator. Unverified records are also overwritten by a new `enable`.
  This is how email-bootstrapped enrolment works, but neither report nor `SECURITY-AUDIT.md` says so.
  **Recommended:** enrol every admin before the beta, and record it as a residual risk.

### M7. Restore cannot resurrect deleted or taken-down invitations (SECURITY-AUDIT #14, D50)

**Confirmed for what the tests cover.** `replay.test.ts` takes two real PostgreSQL copies, makes the
changes after the copy, and replays them through the operator command from the old database and from
the log. Both copies end equal to the lost database. The following stay as they should:
- deleted and purged celebrations;
- standing and lifted takedowns;
- unpublishing and held photos;
- account deletion and restore;
- revoked review links.

Re-run here: all 5 tests pass. Every action the replay changes is written somewhere in the app: I
compared the keys of `CHANGES` with every `audit({ action })` call. The run stops at the first failure
and refuses a damaged log.

**Limits that neither report states:**

1. **The guarantee depends on a person.** Nothing in the code stops a restored database from serving
   traffic before `db:replay --apply` has run. The control is runbook rule D50.
2. **Not replayed, only recorded:**
   - `slug.change`: after a restore the link the owner retired is active again. That is a privacy
     concern if the link was changed to cut off people who had it.
   - `publish.withdraw`: a submission the creator withdrew is back in the admin queue and could be
     approved.
   - `publish.reject`: a rejected version is back in the queue.

   None of these is a deleted or taken-down invitation, but each brings back something the user or
   admin had ended.
3. **Log source and rolled-back changes.** `audit.ts` writes the log line before the commit, and the
   runbook notes that this may wrongly *delete*. It also works the other way: a rolled-back
   `celebration.restore`, `admin.takedown_lift`, `publish.republish` or `account.restore` line would be
   applied, and would bring content back. That is unlikely (it needs a failure after the audit row, inside
   the same transaction), but the runbook should say so.
4. **The log source does not exist yet.** If the old database is lost (the usual reason to restore),
   the log drain (B5, not provisioned) is the only source of events.
5. **Not exercised by the drill:** `admin.legal_hold` and its lift (implemented, and the same as
   `setLegalHold`), `media.remove`, `publish.republish`. A provider point-in-time restore is not done,
   as both reports say.

### M8. Locking of version approval (SECURITY-AUDIT #7 and #9)

**Confirmed sound.**
- Every state change goes through `withCelebrationLock`. It takes `SELECT … FOR NO KEY UPDATE` on the
  celebration and re-reads the state under the lock.
- `approve` and `reject` take the reviewed `versionId` from the admin's screen. Under the lock,
  `assertReviewed` refuses if:
  - the invitation was taken down;
  - it was deleted, or its owner is deleting their account;
  - nothing is pending;
  - `pendingVersionId` is not that version (CONFLICT, "submitted a newer version while you were
    reviewing").
- Versions are immutable (a database privilege test), so reading the version before the lock is safe.
- Public photos are prepared before the lock under a separate advisory lock, and `settlePublicState`
  removes them if the approval then fails.
- Tests, all passing in the re-run:
  - approve and reject act only on the reviewed version;
  - two admins approving at once publish exactly once;
  - a takedown racing the owner and the admin always wins;
  - concurrent submissions get distinct version numbers.

No gap found. One note: `republish` checks under the lock twice (before and after copying the photos)
but does not bind to a version. That is correct, because it can only bring back the already-approved
`liveVersionId`.

### M9. Claims made in one report but not the other

**Only in the consolidated report:**

| Claim | Check |
|---|---|
| "Engineering complete for the beta scope, except P3", with A6 to A9 deliberately left | A6 to A9 match `COMPLETION-ROADMAP.md`. **But** §D says "Known code defects: P3 only", while A9 ("Patrika: corner marks appear only on the last printed page") is a known rendering defect in a candidate design. Both reports should list it as a known defect, even if it waits for Gate 2 |
| 292 MB to 95 MB | M4: 95 MB exact, the "before" size depends on the machine |
| 20 commits local, `origin/main` at `09b1b07`, nothing pushed | M3: **false since 10:39:45** |
| 16 security findings fixed; no independent test | Agrees with `SECURITY-AUDIT.md` (16 rows). M6 and M7 add gaps it does not list |
| Fonts 72.5 KB English, 336 KB Marathi; "accept 340 KB" | Consistent: 336 KB is measured, 340 KB is the proposed budget (`FONT-BUDGET.md`) |
| #19 is recorded as both decided and open | Stated in both reports; still needs the PO |
| Gate 1 OPEN, P PDF group FAIL; the six states | Consistent with the test results |

**Only in the test report:**

| Claim | Check |
|---|---|
| A full integration run failed with "render timeout" after 618 s with 0.7 GB free; "do not run the server and the integration suite together" | Not in the consolidated report. Re-run here with the server stopped: 85 s. About 0.9 GB was free at the start, so this still applies |
| A test failed for lack of `EMAIL_REPLY_TO` and was corrected | Not in the consolidated report; minor |
| Canary run (76 tests, 1 failure on purpose) | Not in the consolidated report; not re-run |
| The full "not tested / blocked" list (Blob, Resend, serverless Chromium, multi-instance caches, devices, load, `next dev`) | The consolidated report gives a shorter version ("None verified") |
| "Every suite ran on the final application code" | True: no code change after `213aaff` |

**In neither report:** the push and the missing hook (M3), the gaps in M5 to M7, and that the 292 MB
figure depends on the machine.

### M10. Verdict

- The two reports agree with each other and with the code on every test number, the security fixes,
  the open decisions and Gate 1. The consolidated report **does not supersede** the test report. It
  summarises it and leaves out the run failures, the memory warning and the canary.
- **Both are out of date on git:** the 20 commits are on GitHub, and half of the push safeguard is gone.
- **Corrections needed:**
  1. §F of the engineering report and the roadmap, to record the push (M3).
  2. List A9 as a known defect (M9).
  3. Give the bundle "before" size as machine-dependent (M4).
- **Recommended additions** (not needed to accept the reports; their priority is the PO's choice):
  1. A test that `two-factor/enable` is refused after enrolment (M6).
  2. Enrol admins before the beta (M6).
  3. Replay `slug.change` and `publish.withdraw`, or document them (M7).
  4. Note the log-source caveat in both directions in the runbook (M7).
  5. Run `check:bundle` where `.data` exists, as part of the release steps (M5).
