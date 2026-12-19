# Security audit: code review, 19 Dec 2026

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
| 5 | Dependencies | `npm audit`: 3 "high" entries, all one advisory (`effect` ReDoS, GHSA-7589-6fvf-x4pw), reached only through the Prisma **CLI** config loader. No user input reaches it at runtime. The offered fix downgrades Prisma to 6.x | Low in this context | **Accepted, tracked**: upgrade when Prisma ships a fixed `@prisma/config` |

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
- Secret rotation, backup restore and incident drills.
- ⚖️ The DPDP Act notice, consent and retention wording (counsel).
