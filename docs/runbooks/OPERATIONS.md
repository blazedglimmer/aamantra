# Operations

## Scheduled jobs

Declared in `vercel.json`; **not deployed**. Any scheduler works if it keeps this contract:

- `GET /api/cron/<job>` with the header `Authorization: Bearer $CRON_SECRET`.
- 200 means it ran, or was skipped because another run holds the lease. 500 means it failed. 401 means a
  wrong secret.
- Calling a job twice, late or at the same time is safe. Work per run is limited; the rest waits for the
  next run.

| Job | When (UTC) | If it stops |
|---|---|---|
| `sweeper` | every 10 minutes | Unsent email is not retried, stuck uploads stay, files of offline pages may stay public longer |
| `purge` | 21:30 (03:00 IST) | Deleted data is kept beyond the promised 30 days ⚖️ |
| `prune` | 22:00 (03:30 IST) | Old versions and expired files pile up |

## Monitoring

| Watch | How | Act when |
|---|---|---|
| The site is up | `GET /api/health` | No 200 for 2 minutes |
| It can serve | `GET /api/ready` (names of failing checks, no values) | 503 for 2 minutes |
| Jobs and email | `GET /api/cron/health` with the cron secret; people see the same at `/admin/system` | 503, or email waiting for more than 30 minutes |
| Errors | `SENTRY_DSN`, or log lines with `"level":"error"` | Any new kind of error |
| Speed | `METRICS=log`: one line for each render, route and job | Renders repeatedly slower than 20 seconds |
| Security | Log events `auth.*`, `second_factor_failed`, `csp.*`; audit log | Bursts |

Every response from a route has an `X-Request-Id`; people see it as the reference in an error message. The
same ID (`rid`) is on every log line of that request.

These thresholds are starting points, not measured values.

## Taking an invitation down

1. `/admin`, paste the link, open it, give a reason and a **fresh** authenticator code.
2. The page answers "removed" at once. If the screen says some files could not be deleted, the sweeper
   retries within 10 minutes: check `/admin/system`.
3. Everything is kept for 180 days as evidence ⚖️. "Lift takedown" does not put the page back online; its
   owner decides that.
4. Copies already in WhatsApp chats or a guest's phone cannot be recalled.

## An admin lost their authenticator

1. First choice: one of their backup codes, at `/admin/verify`.
2. No codes left: confirm who they are **outside email**. Then, as the migration role, delete their
   authenticator record and sessions:
   `DELETE FROM "twoFactor" WHERE "userId" = '<id>'; DELETE FROM session WHERE "userId" = '<id>'; UPDATE "user" SET "twoFactorEnabled" = false WHERE id = '<id>';`
3. Record who asked, who confirmed and when. They enrol again at the next sign-in. Until they do, anyone
   who can read their email could enrol instead, so do it together with them.

## Incidents

Write down times from the first minute. ⚖️ The reporting duties and texts below need counsel's confirmation.

1. **Contain.** Take the affected invitations down, or put the site offline. Replace exposed secrets
   ([DEPLOYMENT.md](DEPLOYMENT.md)).
2. **Preserve.** Do not delete logs, rows or files. Put a legal hold on affected celebrations: purges skip
   them. Export the logs for the period.
3. **Assess.** Which people, which data, since when? Use the audit log and request IDs.
4. **Report** ⚖️. The planning documents record CERT-In within 6 hours and personal-data breaches under the
   DPDP Act within 72 hours (SECURITY-AND-PRIVACY §6). Contacts: **to be filled in by the product owner.**
5. **Tell the people affected**, in plain words: what happened, what data, what we did, what they should do.
6. **Afterwards:** the cause, the fix, and a test that would have caught it.
