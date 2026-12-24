# Git push safeguard

Installed 19 Dec 2026 after the third unexpected push: the four application commits
`7c48e39..09b1b07` reached `origin/main` at 12:26 IST on 19 Dec 2026, with reflog "update by push".
Claude Code did not run that push. VS Code has `git.autofetch` on but no post-commit command, so a
manual **Sync Changes** is the likely cause. The two earlier incidents are recorded in
`poc/rendering/report/INCIDENT-2026-12-14-PUSHES.md`.

**Status: ACTIVE** since 24 Dec 2026, 22:31. History that day: removed at 11:03, restored at 12:38, removed at 19:58, restored
at 22:31, each time after an instruction from the user. `origin/main` moved four times:
[INCIDENT-2026-12-24-PUSHES.md](INCIDENT-2026-12-24-PUSHES.md).

## What is in place (local only; nothing on GitHub changed)

1. **Push URL disabled.** `remote.origin.pushurl` points at a nonexistent local path
   (`./.git/PUSH-DISABLED-see-docs-GIT-PUSH-SAFEGUARD`). `git push`, and VS Code Sync or Push,
   fail locally before any network connection. **Fetch and pull are unaffected:** they use
   `remote.origin.url`.
2. **pre-push hook.** `.git/hooks/pre-push` refuses every push to any remote unless the
   environment variable `AAMANTRA_ALLOW_PUSH=1` is set for that single command. This also covers
   pushes to an explicit URL. Hooks are not version-controlled, so this file lives only in this clone.

Verified after the restoration at 22:31: `git push` → exit 128, the hook on its own → exit 1. At 19:56 it had stopped a
real VS Code Sync. Verified at 12:38 that day:
- `git push` and `git push origin main:main` → exit 128 ("does not appear to be a git repository"), no
  network used;
- a push to a throwaway local bare repository → exit 1 from the hook, and nothing received. The control,
  the same push with `AAMANTRA_ALLOW_PUSH=1`, arrived, so it was the hook that stopped the first one.

**What it does not stop:** `git push --no-verify` to an explicit URL, a push from another clone or from the
GitHub website, or anyone who removes the two settings. The safeguard is a brake, not a lock.

## To push deliberately (product owner only)

```bash
git config --unset remote.origin.pushurl          # restore the normal push URL
AAMANTRA_ALLOW_PUSH=1 git push origin main        # PowerShell: $env:AAMANTRA_ALLOW_PUSH=1; git push origin main; Remove-Item Env:AAMANTRA_ALLOW_PUSH
git config remote.origin.pushurl "./.git/PUSH-DISABLED-see-docs-GIT-PUSH-SAFEGUARD"   # re-arm
```

## To remove the safeguard entirely

```bash
git config --unset remote.origin.pushurl
rm .git/hooks/pre-push
```

Optional, and needing your choice: turning off VS Code's Sync button (`"git.showActionButton"`), or
making `origin/main` a protected branch on GitHub. Neither has been changed.
