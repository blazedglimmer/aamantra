# System architecture

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

## 1. Overview
- **A lean, single-platform stack:**
  - Next.js 16 on Vercel for the builder, dashboard, admin and static guest pages;
  - Neon Postgres through Prisma 7;
  - Vercel Blob for media and exports;
  - one Chromium renderer (chosen by the rendering PoC);
  - Better Auth for sign-in, Resend for email, Sentry for errors.
- **Guest pages are static and served from the CDN**, so guest traffic never needs a database query.
- **Everything else is added only when a measurable trigger fires** (§3): Cloudflare R2, Browser Run, a workflow engine, Redis, video.

**Framework notes (Next.js 16.5, as installed):**
- **Caching:** `use cache` with `cacheLife('max')` and `cacheTag`; Server Actions call `updateTag`; Cron jobs and route handlers call `revalidateTag(tag, { expire: 0 })`.
- **Static pages:** `ensureStatic = 'navigation'` keeps guest pages static.
- **Request interception:** `proxy.ts` replaces middleware.
- **Background work:** `after()` is for best-effort work only.
- **Private folders:** `_folder` names are private, so render routes live under `/internal/render`.
- **CSP:** nonce-based CSP forces dynamic rendering, so static pages use a non-nonce CSP ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)).
- **Indic text:** `next/og` (Satori) has no HarfBuzz shaping, so it is never used for Indic text.

## 2. Shape

```mermaid
flowchart LR
  C[Creator] --> APP["Next.js on Vercel<br/>builder · dashboard · admin (dynamic)"]
  G[Guest] --> PUB["Invitation pages /i/[slug]<br/>static on Vercel CDN · cache tags"]
  G --> BLOB[("Vercel Blob<br/>image variants · exports · OG")]
  C -- "direct client upload (signed token)" --> BLOB
  APP --> DB[("Neon Postgres")]
  APP --> RND["Chromium renderer<br/>Vercel Function or Browser Run (PoC decides)"]
  RND --> INT["/internal/render routes (token-gated)"]
  APP --> RES["Resend (email OTP)"]
  APP --> SEN["Sentry"]
  CRON["Vercel Cron: sweeper · purge · daily stats"] --> DB
```
The launch stack is one platform for compute, storage and CDN (Vercel), one database (Neon), one email provider and one error tracker. Cloudflare joins only if the PoC selects Browser Run, or when a trigger fires.

## 3. Infrastructure classification and triggers

**Classes:**
- **1:** required before the closed beta.
- **2:** useful during the MVP.
- **3:** only when a measurable trigger fires.

| Component | Class | Rationale / trigger |
|---|---|---|
| Vercel Pro (static pages, functions, Cron, firewall rate limits) | 1 | Host |
| Neon Postgres + Prisma 7 | 1 | System of record |
| Better Auth (email OTP; Google when verified; TOTP 2FA for admins) | 1 | Accounts and admin protection |
| Invite-only allowlist (config) | 1 | Closed beta |
| Resend (sender-domain DNS records required) | 1 | OTP and notifications |
| Sentry | 1 | Errors |
| Vercel Blob + `finalizeUpload` processing (`sharp`) | 1 | Media without a pipeline service |
| Storage adapter + asset IDs (not URLs) | 1 | Portability |
| One Chromium renderer (PoC choice) | 1 | PDF / PNG / OG |
| Status rows, idempotent handlers, Cron sweeper and purge job | 1 | Reliability and deletion without a workflow engine |
| Config limits + `policyVersion` | 1 | Fairness hook |
| Archive download (ZIP) | 1 | Export rights ([INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)) |
| Typography goldens in CI | 1 | Core quality gate |
| Spend alerts + webhook, with auto-pause **off** | 1 | Vercel pauses production by default when a budget is reached, which would take guest pages offline |
| India-region log retention, 180 days | 1 (from the closed beta, pending counsel ⚖️) | CERT-In directions |
| First-party view counter | 2 | North Star metric |
| PostHog (free tier) | 2 | Builder funnel |
| Bot protection on OTP (Turnstile or Vercel's bot protection, 🔍) | 2 → 1 before public launch | OTP abuse; firewall rate limits cover the beta |
| Family review link | 2 | Approval flow |
| **Cloudflare R2 + own media domain** | **3** | Vercel CDN + Blob costs > $250/mo for 2 consecutive months (≈ 30–40K celebrations/yr at base assumptions; moving media off Vercel also makes the remaining traffic Flat-Rate eligible, [INFRASTRUCTURE-AND-COST-MODEL §5](INFRASTRUCTURE-AND-COST-MODEL.md)). R2 uses a separate media domain on Cloudflare DNS, so it does not depend on the share-domain decision |
| **Cloudflare Browser Run** | **2 if the PoC selects it; otherwise 3** | Vercel-function renders fail > 1%, or p95 > 15 s, for 2 weeks |
| Playwright container (Cloud Run) | 3 | Press PDF (CMYK/bleed) or a pinned Chromium becomes necessary |
| **Vercel Workflow SDK** | **3** | > 3 multi-step job types; a job routinely > 60 s; fan-out (bulk exports, video transcoding, messaging); stuck-job rate > 0.5% |
| **Better Auth anonymous sessions** | **3** | Drop-off at the sign-in step > 25% even with local drafts |
| **Offline queue + conflict merge** | **3** | Collaboration ships, or > 1% of sessions see save failures |
| **Usage ledger + entitlement grants** | **3** | Payments launch |
| Cost-snapshot ingestion | 3 | > 10K celebrations/yr (manual monthly review before that) |
| Upstash Redis | 3 | Rate limits beyond the firewall's reach; hot counters > 50 writes/s |
| Cloudflare Stream | 3 | Native-video demand, with budget |
| Publish-time font subsetting | 3 | Fonts > 200 KB per page, or LCP p75 > 2.0 s |
| Google Places autocomplete | 3 | Venue-step completion < 80% |
| Automated CSAM hash scanning | 3 → required before public launch ⚖️ | Legal advice |

## 4. Core flows

- **Upload:**
  1. The browser resizes the photo to ≤ 3600 px and re-encodes it as JPEG, which drops EXIF.
  2. `upload()` sends it directly to Blob, using a token from `handleUpload` that checks auth, type and size (≤ 15 MB).
  3. When `upload()` resolves, the client calls the `finalizeUpload` Server Action. It sniffs the bytes; `sharp` writes a master (sRGB, metadata stripped), 3 WebP widths (480/960/1600) and a blurhash; then the raw upload is deleted. Status becomes READY.
  - `onUploadCompleted` is only a backstop: it marks the asset UPLOADED if the tab closes early.
  - The Cron sweeper processes anything left UPLOADED for > 10 min. A failure sets FAILED, and the client can retry.
  - *The callback URL must be public, so local development needs a tunnel.*
- **Autosave:**
  - Per-section Server Actions carry `baseRevision`. A transaction validates that every reference stays inside the celebration, applies the change, and increments the revision.
  - A 409 shows "reload latest", and `localStorage` holds unsaved edits.
- **Publish** (a Server Action, ≤ 30 s):
  1. Validate.
  2. Assemble the IDoc. Every referenced media asset must be READY and belong to the celebration.
  3. Insert the version with its `mediaAssetIds`.
  4. Render the OG image.
  5. Swap the live pointer and the slug.
  6. Call `updateTag('inv:'+id)`.
  7. Return the URL.
  - If the OG render fails, publish still succeeds with a pre-made static OG for the design and palette (never Satori-rendered Indic text); `ogStatus=PENDING`, and Cron retries.
- **Export** (on request; published versions only):
  - A READY cached `ExportArtifact` is returned immediately; otherwise the export renders now (≤ 15 s). Duplicate requests coalesce on the unique key.
  - Download exports expire after 90 days and re-render on request.
  - The live version's OG never expires; superseded OGs are kept for 90 days.
  - Final downloads made by keepsake compaction never expire.
- **Takedown** (admin, audited):
  - Status becomes TAKEN_DOWN, and `updateTag` makes the page show "unavailable".
  - `legalHoldUntil` is set to now + 180 days (longer on an order) ⚖️. Content is kept, access-restricted, and the owner is notified with the reason where lawful.
  - After the hold, a takedown that still stands is purged like a deletion.
- **Delete and purge** (owner deletion, account deletion, or an unrenewed expiry):
  - `deletedAt` is set, the page goes offline at once (`updateTag`), and the owner can restore for 30 days.
  - The purge job (Cron, idempotent, resumable) skips anything under legal hold. Otherwise:
    1. Delete export files, then `ExportArtifact` rows.
    2. Delete media files, then `MediaAsset` rows.
    3. Retire slugs: status RETIRED, plaintext slug and invitation link set to NULL, keyed hash kept. Slug rows are never deleted.
    4. Delete the celebration (the DB cascade removes the rest).
    5. Write an audit entry (IDs only).
- **Keepsake compaction** (P3, internal):
  - At the keepsake transition, render the final downloads (no expiry) and delete the print masters.
  - The page uses the web variants and doesn't change.

## 5. Module boundaries

```
src/modules/
  auth/          Better Auth config, sessions, requireUser(), admin 2FA, beta allowlist
  celebrations/  celebrations, people, family groups, events, venues, membership guard requireRole(), deletion
  content/       tradition packs (data), wording library, locale formatting (dates, numerals, time phrases)
  rendering/     IDoc schema, assembler, section registry, designs/<key>/…, web/print/image compositions
  media/         upload token, finalizeUpload, storage adapter, URL builder, reference checks
  publishing/    versions, slugs, cache tags, OG, exports, QR, share links, archive ZIP
  admin/         lookup, takedown, legal hold, reports
src/lib/         db (Prisma client), env, email, errors, limits, flags (incl. customer locales), logger
```
- **Public API:** each module exposes `index.ts` (server functions + types) and keeps its internals private.
- **Server code:** imports `server-only`. Zod schemas sit beside the code that uses them.
- **Database access:** Prisma is called directly inside module server functions. There is no repository layer, DI container or event bus.
- **Lint:** one ESLint rule forbids deep cross-module imports.

## 6. Guest pages and URL shape

- **Internal route:** `app/(public)/i/[slug]/page.tsx` with `ensureStatic = 'navigation'`. Putting it under `/i/` avoids collisions with `/dashboard`, `/admin`, `/review`, `/internal` and `/api`.
- **Public URL:** depends on decision #1.
  - **(a)** `https://aamantra.quenori.com/i/{slug}`, or
  - **(b)** `https://{share-domain}/{slug}`, mapped to `/i/{slug}` by a host-based rewrite in `next.config.ts`. A config-level rewrite runs no function per view; spike S2 verifies the page stays CDN-cached.
- **QR codes and OG URLs** encode the canonical share URL, which is fixed before the beta.
- **Data:** `use cache` + `cacheLife('max')` + `cacheTag('inv:{id}', 'slug:{slug}')`. Server Actions call `updateTag`; Cron and route handlers call `revalidateTag(tag, { expire: 0 })`.
- **Languages:** every content language of the celebration is embedded in the page and toggled in the browser.
- **Client islands:** language toggle, countdown/keepsake state, share and the view beacon only. No personalisation in MVP.

## 7. Routes, state machines, environments and CI

**Routes:**
- `/`: marketing, static.
- `/create`: names-first draft, kept in the browser.
- `/dashboard`.
- `/c/[id]/edit/[step]`, `/c/[id]/publish`, `/c/[id]/downloads`.
- `/settings`: data, archive, delete.
- `/i/[slug]`: guest page, static.
- `/review/[token]`: family review, dynamic, noindex.
- `/admin/*`: requires 2FA.
- `/internal/render/[versionId]/[surface]`: token-gated.
- API: `/api/auth/[...all]`, `/api/blob/upload`, `/api/cron/{sweeper,purge,stats,prune}` (CRON_SECRET), `/api/beacon`, `/api/report`.
- On the share domain (decision #1): `/{slug}` → `/i/{slug}` by host rewrite.

**State machines:**
- **Invitation:**
  - DRAFT → PUBLISHED ⇄ UNPUBLISHED.
  - PUBLISHED or UNPUBLISHED → TAKEN_DOWN.
  - TAKEN_DOWN → previous state (if restored) or purge when the hold ends.
- **Celebration:** active → deleted (`deletedAt`) → restored within 30 days, or purged. A legal hold blocks the purge.
- **Slug:** ACTIVE → REDIRECT (after a rename); ACTIVE or REDIRECT → RETIRED (final; rows never deleted).
- **MediaAsset:** UPLOADING → UPLOADED → READY or FAILED. READY → removed → deleted once nothing references it. After compaction, READY with no master.
- **ExportArtifact:** PENDING → RENDERING → READY or FAILED (≤ 3 retries). A READY artifact past `expiresAt` is deleted and re-rendered on request.

**Environments:**
- **Local:** a Neon branch or local Postgres; a tunnel for the Blob upload callback.
- **Preview:** each PR gets a Neon branch, a Vercel preview and fixtures F1–F6.
- **Production:** Neon main and Vercel production. Secrets are separate per environment.

**CI:**
- typecheck, lint (including the module-boundary rule), unit tests;
- migrations on a fresh Neon branch, an empty `prisma migrate diff`, constraint tests;
- typography goldens and design snapshots (pinned Chromium);
- a Playwright end-to-end run of the walking-skeleton journey;
- dependency audit; a bundle-size budget for the guest page.

## 8. Related decisions
D1–D3, D6, D8, D9, D11–D13, D17, D33, D35 ([ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md)). Spikes S2, S3, S4 and S8 ([OPEN-QUESTIONS-AND-RISKS §3](OPEN-QUESTIONS-AND-RISKS.md)) validate this document at gate F.
