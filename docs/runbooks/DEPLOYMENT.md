# Deployment, rollback and secrets

**Nothing here has been carried out.** Deployment is not authorised, no accounts exist, and Gate 1 is
open. This is the order to follow once the product owner authorises it.

## Before the first deployment

1. **Decisions:** share domain (#1), hosting region (`vercel.json` declares `bom1`, Mumbai, as a proposal),
   and counsel's review of the texts ⚖️.
2. **Accounts and spending**, each authorised by the product owner: hosting, database, two file stores,
   email, error tracking, log drain.
3. **Environment variables:** every key in `.env.example`, with fresh values for each environment.
   **`APP_ENV` must be set to `staging` or `production`.** There is no default: without it, with another
   value, or with `local` on a hosting platform or a public address, `/api/ready` answers 503, nobody can sign in, and no
   sign-in code is written or shown (`test/e2e/config.test.ts`). The app refuses to serve with an unsafe production
   configuration and names every problem at once
   (`src/lib/env.ts`, tested in `test/unit/env.test.ts`).
4. **Function limits:** renders and jobs ask for up to 300 seconds and Chromium needs memory. Check them
   against the chosen plan. `npm run check:bundle` measures the function sizes (about 95 MB for those that
   render; the check fails above 250 MB).

## Automatic checks (CI)

`.github/workflows/ci.yml` runs on every push to `main` and calls `checks.yml` once **for each commit of the push** (D54). It only
checks: it holds no secrets and deploys nothing. **What has run where:** section O4 of the audit report.
- The job **"PDF output" fails while P3 is open**, so the run as a whole is red. The job **"Everything except
  print"** shows whether anything else broke. Do not deploy a commit whose second job is not green.
- The staging deployment that ADR-025 puts after CI is not built: nothing is provisioned.

## Each deployment

1. Clean tree, then: `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:unit`,
   `npm run test:integration`, `npm run test:pdf`, `npm run test:visual`, `npm run build`, `npm run check:bundle`,
   and `npm run test:e2e` against `npm start`.
   Today `test:pdf` fails its two P3 tests. That is Gate 1, not something to skip.
2. `npm audit` must be clean, or every finding must be recorded in `docs/SECURITY-AUDIT.md`.
3. **Migrate first:** `npm run db:migrate` as `aamantra_migrate`. It also refreshes the grants. Migrations
   must keep the running version working: add first, remove in a later release.
4. Deploy the application with the runtime role's `DATABASE_URL` only.
5. Check `/api/ready` (configuration, database and schema), and that `/dev/outbox` answers 404. **Enrol every
   admin's authenticator before inviting anyone.** The app enforces this for the first one: until then only admins can sign in
   (F-5). It does **not** wait for further admins: enrol each one the moment you add the address. Then sign in, open a live invitation, and download
   one PDF. Rendering on the host (`RENDERER=sparticuz`) has **never been run**: compare its first output
   with the local files.
6. Call each cron job once by hand and check `/api/cron/health`.

## Rollback

- **Application:** redeploy the previous build. This is safe while migrations only add things.
- **Database:** there are no down-migrations. Fix forward with a new migration. Restoring a backup is the
  last resort: [BACKUP-AND-RESTORE.md](BACKUP-AND-RESTORE.md).
- **One invitation:** its owner submits an earlier version again, and an admin approves it.

## Replacing secrets

| Secret | What stops working when it changes |
|---|---|
| `SLUG_PEPPER` | **Never change it.** Every link, and every retired link, is found through it: all invitations would answer "not found" |
| `BETTER_AUTH_SECRET` | Everyone is signed out and admin authenticator enrolments become unreadable. Reset them as in [OPERATIONS.md](OPERATIONS.md) |
| `REVIEW_LINK_KEY` | All family review links. Owners create new ones |
| `ADMIN_STEPUP_KEY` | Admins enter their code again |
| `CRON_SECRET` | Jobs, until the scheduler and any monitor have the new value |
| `BETA_ALLOWLIST_KEY` | Sign-in for everyone until `BETA_ALLOWLIST_HMACS` is computed again (`npm run allowlist:hash`) |
| `RENDER_TOKEN_KEY` | Nothing yet: it is reserved for a separate render host, which is not built |
| Database, Blob, Resend, Sentry credentials | Create the new one, deploy it, then revoke the old one |

## Dependencies to watch

- `package.json` pins patched versions of `effect` and `mysql2` (`overrides`), which arrive through Prisma
  and Better Auth. Remove the pins when those packages update.
- Stay on `pg` 8.x until Prisma's adapter supports 9: the adapter relies on a behaviour that `pg` 9 removes.
