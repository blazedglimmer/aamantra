# Pushes to the public repository on 24 Dec 2026

Facts only. Nothing was rewritten or removed on GitHub. Times are IST. Raw evidence (GitHub API answers, the
VS Code Git log, reflogs, a session timeline, checksums) is kept in `.data/evidence-pushes-2026-12-24/`, which is
git-ignored because the logs hold personal details.

## All pushes that day

| Time (GitHub) | Commits | Program on this computer | Evidence |
|---|---|---|---|
| 10:39:47 | `09b1b07..e1af0e0` (20) | A `git push` outside VS Code and outside Claude's commands; the PowerShell history holds matching commands without times | Reflog, GitHub |
| 11:03:36 | `e1af0e0..f3ea988` | VS Code: `pull --tags origin main`, then `push origin main:main` | VS Code log |
| **12:37:58** | **`f3ea988..fdabf88` (1)** | **VS Code, the same two commands** | VS Code log |
| 19:59:08 | `fdabf88..1bd978b` (8) | **A Claude session**, after the user asked it at 19:56 to push the committed code | Session log |

## The push at 12:37:56

- **Content:** exactly one commit, `fdabf88` "docs: update final independent acceptance audit report …". It changes one
  file, `docs/FINAL-INDEPENDENT-ACCEPTANCE-AUDIT.md`: 375 lines added, 2 removed (sections A to L).
- **What became public:** the descriptions of F-1 (sign-in codes shown without `APP_ENV`), F-2, F-4 and F-5, about seven
  hours before their fixes. No password, key or customer data is in it. Like every commit, it carries the author's
  name and email address. No deployment exists, so no running system was exposed.
- **Sequence:** 12:37:47 commit through VS Code's commit box; 12:37:52 pull; 12:37:56 push finished (3.5 s). GitHub
  recorded it at 12:37:58.
- **Actor according to GitHub:** the account `blazedglimmer`, type "User". GitHub does not say which person or program.
- **Program:** the VS Code window on this computer. A pull followed at once by `push origin main:main` is what **Sync
  Changes** runs. VS Code has no "push after commit" setting here (only automatic fetch), so someone pressed it.
- **Claude:** no session on this computer ran a push then. One had finished 37 seconds before the push; the next message to
  any session came 9 seconds after it.
- **Not established:** who was at the keyboard. The commit is unsigned. GitHub's security log
  (Settings → Security log) may show the address and token used; only the account owner can see it.

## The push at 19:59 and the safeguard

1. At 19:56:15 a VS Code Sync was tried and **stopped by the safeguard**.
2. At 19:56:36 the user asked another Claude session to push and not to block it like that.
3. At 19:58:54 that session removed the disabled address and the hook, and pushed at 19:59.
4. The next instruction (22:28) said to keep the safeguard enabled. It assumed that nothing had been pushed. The
   safeguard was restored then.

**Result:** the first remediation (F-1 to F-3, D34, D54, interface text) is public, and it started the first CI run.
**The two instructions contradict each other, so the product owner should say which one stands.**
