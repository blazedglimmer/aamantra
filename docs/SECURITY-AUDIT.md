# Security audit: code review, 19 to 24 Dec 2026

**This is an internal code review with targeted tests. It is not a penetration test and must not be
described as one.**
- No external party tested the system.
- Nothing was deployed.
- Nothing was scanned over the network.

An independent penetration test before public launch remains a deployment prerequisite (⚖️ where
contracts or regulators require one).

**Method:**
1. Read every server action, route handler and proxy rule.
2. Trace each externally reachable input to its authorization check and its output encoding.
3. Write a test for every confirmed issue before fixing it, and keep the test.

## Findings

| # | Area | Finding | Severity | Status |
|---|---|---|---|---|
| 1 | Open redirect | `/welcome?next=` accepted any value starting with `/` that was not `//` or `/\`. Browsers strip tab and newline from URLs, so `next=%09/evil.example` became `//evil.example`, and `router.replace` took the user off-site after sign-in | Medium (phishing aid; needs a crafted link and a sign-in) | **Fixed**: one strict validator (`src/lib/safe-next.ts`) for sign-in and welcome. It refuses control characters, backslashes, encoded slashes and protocol-relative forms, then re-resolves against a dummy origin. Tests: `test/unit/safe-next.test.ts` |
| 2 | CSP reporting | Violation reports were not collected (SEC-3) | Low (visibility) | **Fixed**: `/api/csp-report` handles both formats. Capability paths are reduced to route shapes and only the origin of a blocked URL is logged (`test/unit/csp-report.test.ts`, smoke test) |
| 3 | Media responses | Local `/m/…` and `/media/…` responses had no CSP. Not exploitable today, because only re-encoded rasters are stored, but an SVG placed there in future would run script | Informational (defence in depth) | **Hardened**: `Content-Security-Policy: default-src 'none'; sandbox` |
| 4 | Rate limiting | The per-IP sign-in code limit (10 per 15 min) would lock out unrelated families behind one mobile carrier NAT address | Low (availability) | **Fixed** in `328372e`: per-IP 60/120; the per-email limits remain the real control |
| 5 | Dependencies | `npm audit`: 3 "high" entries, all one advisory (`effect` ReDoS, GHSA-7589-6fvf-x4pw), reached only through the Prisma **CLI** config loader. No user input reaches it at runtime. The offered fix downgrades Prisma to 6.x | Low in this context | **Fixed** 23 Dec: patched `effect` and `mysql2` pinned through `overrides`; `npm audit` finds nothing |

### Second round, up to 24 Dec 2026

| # | Area | Finding | Severity | Status |
|---|---|---|---|---|
| 6 | Admin second factor | Better Auth's own endpoints were open: a session obtained with an email code alone could read the admin's authenticator secret, create backup codes or switch 2FA off. Confirmed against the old build | **High** (whoever reads an admin's email becomes admin) | **Fixed**: the auth route is an allow-list; codes are verified in one rate-limited place (`journey.test.ts`) |
| 7 | Review | An approval applied to whatever was pending, so a creator could swap the content after the admin looked | **High** (unreviewed content goes public) | **Fixed**: decisions name the version on screen (`lifecycle.test.ts`) |
| 8 | Public files | Photo copies and preview images stayed public after unpublish, deletion, or a failure half-way | **High** (privacy) | **Fixed**: one function makes public files match the state; the sweeper repeats it |
| 9 | Races | Submit, approve, takedown and delete could overtake each other | Medium | **Fixed**: one lock per celebration |
| 10 | Packaging | Every server function would have shipped the local `.data` folder: the development database and emailed sign-in codes | **High** if deployed (nothing was) | **Fixed**; `npm run check:bundle` fails if it returns |
| 11 | Address privacy | "City only" places still showed the place's name, and hidden places left a trace | Medium (the builder promised otherwise) | **Fixed** (`idoc.test.ts`) |
| 12 | Takedown | Needed only the 12-hour step-up; the plan asks for a fresh code | Low | **Fixed** |
| 13 | Consent | Signed-in people without current consents could use pages directly | Medium ⚖️ | Was incomplete when first marked fixed: previews, downloads, photos and uploads were missed. **Completed** 24 Dec: see F-2 |
| 14 | Restore | A restored backup would have brought deleted and taken-down content back (D50 not built), and the log could not replace the lost audit table because IDs were scrubbed | Medium | **Fixed**: `npm run db:replay` (`replay.test.ts`). Link changes, withdrawals and rejections were missing until 24 Dec: see F-4 |
| 15 | Transport | No HSTS header | Low | **Fixed**: one year, without subdomains until the domain is decided |
| 16 | Rate limits | Renders were not limited per celebration | Low (cost) | **Fixed**: 30 an hour |

### Third round: findings of the acceptance audit, 24 Dec 2026

| # | Finding | Severity | Status |
|---|---|---|---|
| F-1 | Without `APP_ENV` a deployment ran in local mode and showed sign-in codes at `/dev/outbox` | **High** if deployed that way (nothing is) | **Fixed**: no default; `local` is refused on a hosting platform or a public address; the outbox needs local mode, the local transport and a request from this computer (`env.test.ts`, `test/e2e/config.test.ts`) |
| F-1b | Found while fixing F-1: `next build` stored the developer's own outbox in the build output. A **correctly configured** production server handed it to anyone through page prefetching. Confirmed on the old build: 33 sign-in codes and 50 (synthetic) addresses | **High** if deployed (nothing was) | **Fixed**: the page is never prerendered; `check:bundle` fails if any built page holds outbox content; `config.test.ts` asks in all four request forms |
| F-2 | Previews, downloads, photos and uploads ignored missing consent | Low to medium ⚖️ | **Fixed** in the routes and again in the services (`route-guards.test.ts`, `consent.test.ts`, `journey.test.ts`). The same change closes previews and photos for accounts waiting for deletion |
| F-3 | No test that an enrolled second factor cannot be replaced | Low | **Test added** (`journey.test.ts`, 10 variants). No gap was found: Better Auth refuses. The test is there for its next upgrade |
| F-4 | A restore did not replay link changes, withdrawals and rejections, and the log could bring back something that had been rolled back | Low to medium | **Fixed** (`replay.test.ts`). The second round closed what was left: a lost log line, an empty export, a rolled-back deletion or purge, disagreeing clocks, and changes without an audit entry. Limits: [BACKUP-AND-RESTORE](runbooks/BACKUP-AND-RESTORE.md) |
| F-5 | Until an admin enrols, whoever reads that admin's email can enrol a device | Medium until enrolled | **Fixed for the first admin:** until one listed admin has finished two-step verification, nobody else can sign in and no service or admin decision works (`first-admin.test.ts`, integration and browser). **Still open for further admins** (decision O-2 in the audit report) |
| F-6 | Found while writing the consent matrix: a family review link kept working after a takedown and after the owner asked to delete the account | Low to medium | **Fixed** (`consent.test.ts`) |

Which surface needs consent, and why some do not: [CONSENT-MATRIX.md](CONSENT-MATRIX.md).

**By design, not covered by F-2:** admin pages do not ask an admin for consent, and family review links and
guest pages are for people without an account ⚖️.

## Checked and found sound (with the evidence)

- **Authorization (IDOR):**
  - Every creator server action calls `requireRole`, `editable`, `ownAsset`, `uploadingAsset` or
    `ownedInvitation` before reading or writing.
  - Exports, QR and archive check roles in the service layer.
  - Review-link media are restricted to the token's celebration.
  - The e2e test "another user cannot tell someone else's celebration from one that does not exist"
    covers this.
- **Admin:**
  - Every admin page and route calls `requireAdminPage` or `requireAdmin`.
  - Those require admin, enrolled TOTP, a session under 12 hours old, and a step-up cookie bound to
    the session ID and HMAC-signed with its own key (`sameSite=strict`, `path=/admin`).
  - Step-up verification is rate-limited, and every admin action is rate-limited and audited.
- **Signed tokens:**
  - Review links and step-up use separate keys.
  - The HMAC is compared in constant time, and expiry is enforced in `verifyToken`.
  - Cron uses a constant-time bearer comparison.
- **XSS:**
  - Compositions come from the escaping HTML builder: no inline code, URL allowlist (map hosts and
    WhatsApp only).
  - React escapes app output, and there are no raw-HTML sinks in the codebase.
  - Email templates escape every value, and links are restricted to the app and share origins.
  - Map links are validated at input and allowlisted again at render.
- **CSRF:**
  - Server actions use the framework's origin check.
  - The auth routes refuse cross-site POSTs (e2e).
  - The local upload PUT checks `Origin` and needs the session cookie.
  - The beacon and CSP-report endpoints are unauthenticated by design and change no user data.
- **Uploads:**
  - Server-issued asset ID and key, with no client-chosen paths or overwrite.
  - Size is checked at initiation, while streaming, and again after.
  - Magic bytes must agree with the decoder, and images are re-encoded with EXIF stripped.
  - There is a SHA-256 duplicate check, and public copies are made only on approval
    (`docs/MEDIA-STORAGE-LIFECYCLE.md`, `test/integration/media.test.ts`).
- **Path traversal:** storage keys must match `^[a-z0-9][a-z0-9/_.-]*$`, with no `..` or `//`.
  Route parameters are validated (UUID, allowed widths).
- **Header injection:** download file names are built from slugs, which are restricted to
  `[a-z0-9-]`.
- **SSRF:** the renderer blocks every request except internal assets and `data:` URIs (test D47).
  There is no server-side fetch of user-supplied URLs.
- **Secrets and personal data in logs:**
  - Structured logs and error events are scrubbed: emails, long tokens, six-digit codes and
    sensitive keys (`test/unit/observability.test.ts`).
  - Sign-in codes are never stored in the outbox.
- **Guest privacy:**
  - Guest pages carry `noindex` and a strict CSP with no inline script.
  - Exact addresses and map links appear only at EXACT precision.
  - Review responses send `Referrer-Policy: no-referrer`.

## Not covered by this review (needs people or deployment)

- A penetration test of the deployed system.
- TLS, HSTS and DNS on the real domains, which depend on product decision #1.
- Vercel and Blob account configuration, including the Blob token scope.
- WAF and edge rate limits.
- A restore drill at the real database provider, and rehearsals of secret rotation and incidents. The
  procedures are written (`docs/runbooks/`); the replay itself is tested locally.
- ⚖️ The DPDP Act notice, consent and retention wording (counsel).
