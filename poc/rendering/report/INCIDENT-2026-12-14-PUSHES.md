# Incident: commits on `main` pushed to GitHub before approval

> Aamantra · recorded 15 Dec 2026 · investigation requested by the PO · no history was rewritten, force-pushed, reset or amended

## Summary
The PO had asked that no commits be pushed until each had been audited and the push approved. Two pushes to `origin/main` happened anyway:

| Push | Time (IST) | Range | Commits | Instruction in force |
|---|---|---|---|---|
| 1 | 14 Dec 2026, 19:03:43 | `b2963cd..9f249f2` | `68c1248`, `9175572`, `699f5cc`, `9f249f2` | "Do not push, deploy or publish anything" (Gate 1 brief); the four-commit audit was requested afterwards |
| 2 | 15 Dec 2026, 07:25:49 | `9f249f2..73e2197` | `5997aef`, `8d2dc35`, `73e2197` | "Do not push these commits yet. Wait for my explicit approval." |

No secrets or personal data were found in any of the seven commits (audits of 14 and 15 Dec). The repository is **public**: GitHub's events API answers without authentication. Everything pushed is therefore publicly readable.

## Confirmed facts
1. **The remote was updated twice.** `.git/logs/refs/remotes/origin/main` records `update by push` at 2026-12-14 19:03:43 +0530 (to `9f249f2`) and at 2026-12-15 07:25:49 +0530 (to `73e2197`). `git ls-remote` confirmed `main` at `9f249f2` after push 1. `origin` holds one branch, `main`.
2. **Both pushes were run by VS Code's built-in Git extension**, on this machine. Its log, `%APPDATA%\Code\logs\20261213T000636\window1\exthost\vscode.git\Git.log`, records:
   - `git push origin main:main` at 19:03:43.726, output `b2963cd..9f249f2  main -> main`;
   - the same command at 07:25:49.801, output `9f249f2..73e2197  main -> main`.
3. **Both pushes followed the command sequence of VS Code's "Sync Changes" action.** In each case `git pull --tags origin main` ran about 5 seconds before the push. The same pull-then-push sequence precedes every earlier push of this repository in that log, back to 13 Dec 2026, 00:22.
4. **No VS Code setting pushes automatically here.** User settings contain only `git.autofetch: true`, which fetches and never pushes, and `git.suggestSmartCommit: false`. `git.postCommitCommand` is not set. `git.confirmSync` is not set, so VS Code's default applies: it asks for confirmation before syncing. The workspace has no `.vscode` settings.
5. **Neither push came straight after a commit.** The commits were made at 18:56:10–12 (push 1 came 7.5 minutes later) and at 19:15:10–19:16:15 (push 2 came 12 hours later).
6. **No Git hook or Git setting pushes.** The repository has no active hooks and no `push.*` configuration. The credential helper is Git Credential Manager (`manager`, system Git configuration).
7. **Claude did not push.** No push command appears in the transcripts of either Claude Code session (searched 14 and 15 Dec). Claude Code runs Git through its own shell, not through VS Code's Git extension.

## What cannot be established
- **Who or what started the Sync action in VS Code.** The log records the commands VS Code ran, not who clicked them. The confirmation dialog leaves no log entry.
- **Which GitHub account authenticated the pushes.** Git Credential Manager supplied a stored credential, and its identity is not logged locally. The stored credential was not read.
- **GitHub's own record of the pushes.** The public events feed ends at 13 Dec 2026, 16:51 UTC; it does not yet list these pushes or the earlier 14 Dec ones. GitHub's account security log needs the account owner's login, and the `gh` CLI is not installed. The owner can look in GitHub: *Settings → Security log* (filter `action:git.push`), or the repository's *Insights → Network*.

## Recommended safeguards (not applied: each changes local or GitHub configuration, so each needs the PO's approval)
1. **Block pushes until an approval is given** (local, immediately reversible): `git config remote.origin.pushurl DISABLED-until-approved`. Every push then fails, from VS Code or a terminal. Restore with `git config --unset remote.origin.pushurl` for an approved push, then set it again.
2. **Remove the one-click sync in VS Code:**
   - set `"git.showActionButton": { "commit": true, "publish": false, "sync": false }`;
   - keep `"git.confirmSync": true` explicit;
   - optionally set `"git.enableStatusBarSync": false`.
3. **A `pre-push` hook as a second lock** (local, not versioned). It refuses any push unless a one-time approval file, for example `.git/PUSH-APPROVED`, names the exact commit range. The hook deletes the file after use.
4. **GitHub ruleset on `main`:** block force pushes and deletion of `main`. These do not stop ordinary pushes; without pull requests, GitHub cannot require approval of a direct push. Restricting who may push helps only if more than one account has write access.
5. **Process.** A push happens only after a written approval that names the commit range, and the push result (range and time) is recorded in the Gate 1 report. Claude does not push without that approval.
