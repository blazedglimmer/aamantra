# Git push safeguard

Installed 19 Dec 2026 after the third unexpected push: the four application commits
`7c48e39..09b1b07` reached `origin/main` at 12:26 IST on 19 Dec 2026, with reflog "update by push".
Claude Code did not run that push. VS Code has `git.autofetch` on but no post-commit command, so a
manual **Sync Changes** is the likely cause. The two earlier incidents are recorded in
`poc/rendering/report/INCIDENT-2026-12-14-PUSHES.md`.

## What is in place (local only; nothing on GitHub changed)

1. **Push URL disabled.** `remote.origin.pushurl` points at a nonexistent local path
   (`./.git/PUSH-DISABLED-see-docs-GIT-PUSH-SAFEGUARD`). `git push`, and VS Code Sync or Push,
   fail locally before any network connection. **Fetch and pull are unaffected:** they use
   `remote.origin.url`.
2. **pre-push hook.** `.git/hooks/pre-push` refuses every push to any remote unless the
   environment variable `AAMANTRA_ALLOW_PUSH=1` is set for that single command. This also covers
   pushes to an explicit URL. Hooks are not version-controlled, so this file lives only in this clone.

Verified locally:
- `git push origin main` → exit 128 ("does not appear to be a git repository"), no network used;
- a push to a throwaway local bare repository → exit 1 from the hook, and nothing received.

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
