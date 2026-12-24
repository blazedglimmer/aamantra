# Backup and restore

For whoever operates the database. Rule D50: **a restored database never receives traffic until the
replay below has finished without errors.** Otherwise deleted, taken-down or held invitations come back.

## Which record decides

1. **The old database, if it can still be read.** Every row in it was committed. Its audit events are replayed, and
   afterwards the restored database is compared with it, item by item.
2. **The log drain, only if the old database is lost.** A line can be missing, and is written just before its change is
   committed. So the replay checks the numbering, and treats every doubtful event in the closed direction.
3. **The backup decides nothing** about what is deleted, withdrawn, rejected, held or offline. It only supplies content.

**Doubt always counts as closed:** hide it, erase nothing, and let a person decide. **Exit code 0 is the only permission
to go live.**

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
   - old database lost: export the log lines to a file, **from one hour before the restore point** to the end, then
     `DATABASE_URL=<restored> npm run db:replay -- --from-log drain.jsonl`
5. Run the same command with `--apply`. Use the live site's `STORAGE_DRIVER`, Blob tokens and
   `SLUG_PEPPER`, because purges also delete files.
6. The exit code must be 0. If the run stops, fix the reported cause and run it again: events already replayed are skipped.
   Otherwise the message says what a person must decide:

   | Message | Source | Meaning and next step |
   |---|---|---|
   | "Audit events are missing from the export" | Log | A line was lost, and it may be a deletion. **Nothing was changed.** Export again. Only if the lines are lost for good: `--despite-gaps`. The exit code stays 1, and the product owner decides about going live |
   | "holds no audit events" | Log | Wrong period or filter. Nothing was changed |
   | "last audit event is from …" | Log | Not an error. Compare it with the time of the loss: the replay **cannot** see events lost after the last line |
   | "events were not applied" | Both | They would bring something back, or erase it for good, and it is not certain that they took effect. The item stays closed. Ask its owner |
   | "applied although the log does not confirm them" | Log | Something was closed in doubt. Its 30 days start now, so it can still be restored. Ask its owner |
   | "more open than they were in the old database" | Old database | The old database had closed or lost these items without an audit entry. **Do not go live.** Removed on purpose (for example by hand): remove them again. Lost in the accident you are repairing: record the decision |
   | "purges were not repeated" (`kept`) | Both | The content is on hold in the restored database |
   | "have a new link" | Log | The new link is only known by its hash. Shared links redirect to a fresh one: tell the family |
   | "online with an older approved text" | Both | The newer text was written after the backup and is lost. Tell the owners |
7. Point the live site at the restored database. Check `/api/ready`, then sign in as an admin and open
   the audit log, one live invitation and one that was deleted after the backup (it must be gone).
   **If the admins had not enrolled before the backup, the site stays closed** until one enrols again (F-5).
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
- **Order:** by the audit entry's number, which is given under the invitation's lock. The clocks of the servers do not matter.
- **Late lines:** a restore, lift or republish that turns up in a second run is not applied if something newer has
  already been replayed for the same item.

**What remains impossible to detect:** with the log source, events after the last exported line; and a text that
someone removed from a draft without deleting it, because drafts are not audited.

## Evidence

`test/integration/replay.test.ts` copies a real PostgreSQL database, makes audited changes after the
copy (deletions, holds, takedowns, link changes, withdrawals, rejections), and replays them through this
command from both sources. The result must equal the lost database, except for what is listed above as lost. It also tests rolled-back deletions and purges
(followed by the nightly purge), lost lines, late and empty exports, disagreeing clocks, and changes made without an audit entry.
**Not done:** a drill against the hosting provider's own point-in-time restore. It is required once
before the beta (SECURITY-AND-PRIVACY §4) and needs a provisioned database.
