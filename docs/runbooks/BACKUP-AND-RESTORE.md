# Backup and restore

For whoever operates the database. Rule D50: **a restored database never receives traffic until the
replay below has finished without errors.** Otherwise deleted, taken-down or held invitations come back.

## What is backed up

| Data | Backup | Notes |
|---|---|---|
| PostgreSQL | The provider's point-in-time restore (planned: Neon). **Not set up: no provider exists yet** | The retention window depends on the plan; check it when the plan is chosen |
| Files (photos, finished exports) | None beyond the store's own durability | Exports can be rendered again. Photos cannot |
| Audit events | The `AuditLog` table, and one `"event":"audit"` log line for each entry | The log drain is the copy that survives losing the database. It must be connected before beta (OPS-3) |
| Secrets | Not in the database or in git | Keep them in the host's store and one offline copy. `SLUG_PEPPER` cannot be replaced: see [DEPLOYMENT.md](DEPLOYMENT.md) |

## Restore

1. **Stop writes to the old database**, if it still runs. Put the site offline at the host.
2. Restore to a **new** database, at a time just before the damage. Do not overwrite the old one.
3. Point your shell (not the live site) at the restored database and apply migrations and grants:
   `DATABASE_URL_MIGRATE=<restored, migrate role> npm run db:migrate`
4. Look at what will be replayed. Nothing changes yet:
   - old database still readable (preferred):
     `DATABASE_URL=<restored> OLD_DATABASE_URL=<old> npm run db:replay -- --from-database`
   - old database lost: export the log lines since the restore point to a file, then
     `DATABASE_URL=<restored> npm run db:replay -- --from-log drain.jsonl`
5. Run the same command with `--apply`. Use the live site's `STORAGE_DRIVER`, Blob tokens and
   `SLUG_PEPPER`, because purges also delete files.
6. The exit code must be 0. If the run stops, fix the reported cause and run it again: events already
   replayed are skipped. A purge reported under `kept` met a legal hold and needs a person to decide.
   - **"events that bring something back were not applied"** (log source, exit 1): the log has a restore,
     lift or republish without the line that confirms its commit, so it may have been rolled back. The item
     stays offline, which is the safe side. Ask its owner, or decide as an admin on the site.
   - **"have a new link"** (log source): the family changed its link after the backup, and the log holds only
     a hash of it. The invitation gets a fresh link. Every link shared before still arrives there, but the
     printed or shared name in it is no longer the current one: tell the family.
7. Point the live site at the restored database. Check `/api/ready`, then sign in as an admin and open
   the audit log, one live invitation and one that was deleted after the backup (it must be gone).
8. Run the sweeper once (`GET /api/cron/sweeper` with the cron secret): it removes public files that no
   longer belong to a live invitation.
9. Keep the old database, unreachable from the internet, until the incident is closed ⚖️.

## What the replay does

- **Applies, in order:** celebration delete and restore, account deletion request and restore, purges,
  takedown and lift, legal hold and lift, photo hold, photo removal, unpublish and republish, review
  links that were switched off, link changes, withdrawn submissions, and rejected ones.
- **Clears the review queue** of everything that was withdrawn, rejected, replaced or decided after the
  backup. The reason an admin typed is not in the log (it can hold names), so a replayed rejection carries a
  neutral sentence that points to the email.
- **Signs everyone out**, deletes unused sign-in codes, and cancels unsent email, so that nothing old
  works or is sent twice.
- **Cannot bring back** text, photos, submissions or approvals made after the backup. Tell the people
  affected.
- **Log source only:** a line is written just before its change is committed, so a change that failed at
  the last moment may be in the log. For everything that brings content back, a second line confirms the
  commit, and without it nothing is brought back. For everything that takes content away there is no such
  check: a wrongly replayed deletion can be undone for 30 days; a purge cannot. This is why the old database
  is the preferred source.
- **Log lines from before 24 Dec 2026** have no confirmations and no link hashes. Nothing is deployed, so no
  such log exists.

## Evidence

`test/integration/replay.test.ts` copies a real PostgreSQL database, makes audited changes after the
copy (deletions, holds, takedowns, link changes, withdrawals, rejections), and replays them through this
command from both sources. The result must equal the lost database, except for what is listed above as lost.
**Not done:** a drill against the hosting provider's own point-in-time restore. It is required once
before the beta (SECURITY-AND-PRIVACY §4) and needs a provisioned database.
