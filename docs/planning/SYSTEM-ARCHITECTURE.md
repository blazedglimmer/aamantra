# System architecture

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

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
- **Static pages:** `ensureStatic = 'navigation'` keeps App Router pages static. Since 2.2 the guest page is a Route Handler instead, pending validation (§6).
- **Route Handlers (2.2, from the bundled guides):**
  - a `route.ts` cannot share a segment with `page.tsx`;
  - Route Handlers take no part in layouts or client navigation;
  - under Cache Components, GET handlers prerender when they touch no uncached or runtime data, and `use cache` must sit in a helper function.
- **Request interception:** `proxy.ts` replaces middleware.
- **Background work:** `after()` is for best-effort work only.
- **Private folders:** `_folder` names are private, so the development-only render routes live under `/internal/render`.
- **CSP:**
  - nonce-based CSP forces dynamic rendering and is incompatible with PPR;
  - SRI is experimental;
  - the guest page therefore uses self-rendered static HTML without inline code, and the creator app uses nonces ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)).
- **Indic text:** `next/og` (Satori) has no HarfBuzz shaping, so it is never used for Indic text.

## 2. Shape

```mermaid
flowchart LR
  C[Creator] --> APP["Next.js on Vercel<br/>builder · dashboard · admin (dynamic)"]
  G[Guest] --> PUB["Invitation pages /i/[slug]<br/>cached static HTML (Route Handler) · cache tags"]
  G --> PUBBLOB[("Blob media-public<br/>approved web variants · OG")]
  C -- "direct client upload (signed token)" --> PRIV[("Blob media-private<br/>raw uploads · masters · variants · exports")]
  APP --> PRIV
  APP -- "copy on approval" --> PUBBLOB
  APP --> DB[("Neon Postgres")]
  APP -- "HTML via setContent()" --> RND["Chromium renderer<br/>Vercel Function or Browser Run (PoC decides)"]
  APP --> RES["Resend (email OTP)"]
  APP --> SEN["Sentry"]
  CRON["Vercel Cron: sweeper · purge · daily stats"] --> DB
```
- **The launch stack** is one platform for compute, storage and CDN (Vercel), one database (Neon), one email provider and one error tracker. Cloudflare joins only if the PoC selects Browser Run, or when a trigger fires.
- **Two Blob stores (2.2, D51):** a private store for everything uploaded or rendered, and a public store for approved guest media only ([MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)).
- **The renderer gets HTML, not a URL (2.2, D47):** images are fulfilled from the private store by request interception. Nothing it renders needs to be public.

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
| Vercel Blob + `finalizeUpload` processing (`sharp`) | 1 | Media without a pipeline service. Since 2.2: two stores, `media-private` and `media-public` (D51) |
| Admin approval queue (2.2, D52) | 1 | Controlled publication in the closed beta ([SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md)) |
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

- **Upload** (canonical: [MEDIA-AND-EXPORT-ARCHITECTURE §3](MEDIA-AND-EXPORT-ARCHITECTURE.md)):
  1. The browser resizes the photo to ≤ 3600 px and re-encodes it as JPEG, which drops EXIF.
  2. `upload()` sends it directly to the **private** store, using a token from `handleUpload`. The token is issued only after session, allowlist, ownership, count and rate checks, with a server-chosen random key.
  3. The `finalizeUpload` Server Action validates the photo: ownership, size, signature, header dimensions, ≤ 40 MP decode. `sharp` writes a master (sRGB, metadata stripped), 3 WebP widths (480/960/1600) and a blurhash, all private. The raw upload is deleted, and the status becomes READY (or REJECTED).
  - `onUploadCompleted` is only a backstop: it marks the asset UPLOADED if the tab closes early.
  - The Cron sweeper processes anything left UPLOADED for > 10 min and deletes stale raw objects. A failure sets FAILED, and the client can retry.
  - *The callback URL must be public, so local development needs a tunnel.*
- **Draft export** (2.2, D39; on request, owner only):
  - assemble the IDoc from the draft;
  - render the print shell;
  - `setContent()` → PDF/PNG streamed straight back.
  - No QR code; nothing stored; rate-limited and audited.
- **Autosave:**
  - Per-section Server Actions carry `baseRevision`. A transaction validates that every reference stays inside the celebration, applies the change, and increments the revision.
  - A 409 shows "reload latest", and `localStorage` holds unsaved edits.
- **Publish → review → live** (2.2, D52; while `PUBLICATION_REQUIRES_APPROVAL` is on, as in the beta):
  1. **Submit** (creator, Server Action):
     - validate;
     - assemble the IDoc (every referenced media asset must be READY and belong to the celebration);
     - insert the version with its `mediaAssetIds`;
     - set `pendingVersionId` and `reviewState = PENDING`;
     - reserve the slug, audit, and email the admin.

     Nothing becomes public.
  2. **Approve** (admin, Server Action, ≤ 30 s):
     - copy the version's web variants to `media-public`;
     - render the OG image;
     - swap the live pointer to the pending version and activate the slug;
     - clear the review state;
     - `updateTag('inv:'+id)`;
     - audit, and email the creator the share URL.
  3. **Reject** (admin): `reviewState = REJECTED` with a reason; nothing becomes public; audit.
  - **OG failure:** if the OG render fails, approval still succeeds with a pre-made static OG for the design and palette (never Satori-rendered Indic text); `ogStatus=PENDING`, and Cron retries.
  - **With the flag off** (after the beta, if the Launch review decides so), the submit and approve steps run together.
- **Published export** (on request; approved versions only):
  - A READY cached `ExportArtifact` is returned immediately; otherwise the export renders now (≤ 15 s). Duplicate requests coalesce on the unique key.
  - Download exports expire after 90 days and re-render on request.
  - The live version's OG never expires; superseded OGs are kept for 90 days.
  - Final downloads made by keepsake compaction never expire.
- **Takedown** (admin, audited):
  - Status becomes TAKEN_DOWN, and `updateTag` makes the page show the "removed" page (410). The public media copies are deleted.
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

This section is the **canonical source** for the guest-page architecture and its acceptance test.

**Status:**
- RECOMMENDED; **PENDING TECHNICAL VALIDATION** (spike S2, tests below). D40, ADR-022.
- The Revision 2.1 design (`page.tsx` with `ensureStatic`, ADR-005) is one documented alternative. It is **not adopted automatically** if S2 fails; the product owner decides (approval condition 4).

### 6.1 URL shape
- **Internal route:** `/i/[slug]`. Putting it under `/i/` avoids collisions with `/dashboard`, `/admin`, `/review`, `/internal` and `/api`.
- **Public URL:** depends on decision #1.
  - **(a)** `https://aamantra.quenori.com/i/{slug}`, or
  - **(b)** `https://{share-domain}/{slug}`, mapped to `/i/{slug}` by a host-based rewrite in `next.config.ts`. Test T9 verifies that the rewrite reaches the handler and stays cached.
- **QR codes, OG tags and the canonical link** encode the canonical share URL, which is fixed before the beta.

**Comparison for decision #1 (2.2; PENDING PRODUCT OWNER DECISION):**

| Criterion | (a) `aamantra.quenori.com/i/{slug}` | (b) dedicated share domain `/{slug}` |
|---|---|---|
| Brand consistency | Shows the parent brand (Quenori) | Can carry the Aamantra name directly |
| QR permanence | Tied to `quenori.com`, already owned long-term | Depends on renewing one more domain for decades |
| Readability (printed, read aloud, typed) | Longer; `/i/` is unexplained | Shorter; easier on a printed card |
| DNS ownership | Inside the existing domain | A new registration; must sit in the same registrar account |
| Redirects | None needed | Host rewrite (test T9); the main site can link to it |
| Renewal risk | Low | **The main risk:** a lapsed domain breaks every printed QR. Mitigated by auto-renew, a multi-year registration and registrar lock |

- **Recommendation:** (b), **a short dedicated share domain owned by Quenori**, with auto-renew, a multi-year registration and registrar lock, held in the same account as `quenori.com`.
- **Choose (a)** if no suitable short domain is available or the renewal commitment is not wanted.

### 6.2 Design (2.2): static HTML from a cached Route Handler
**Why:** a static guest page with **no inline executable code**, so the CSP needs no `'unsafe-inline'` ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)). A normal App Router page always carries inline RSC/hydration scripts.

**What the bundled Next.js 16.5 docs confirm** (`getting-started/route-handlers.md`, `file-conventions/route.md`, `functions/generate-static-params.md`, `guides/content-security-policy.md`):
- `app/(public)/i/[slug]/route.ts` cannot share its segment with a `page.tsx`, so the guest URL is served by the Route Handler alone.
- **Route Handlers take no part in layouts or client navigation.** So the root layout, `next/font`, `next/image`, the Metadata API (`generateMetadata`) and automatic `<head>` handling **do not apply**. A hand-built HTML response does not receive the behaviour of a normal page, and everything below compensates for that explicitly.
- **Caching under Cache Components:**
  - GET handlers prerender when they touch no uncached or runtime data, and otherwise run at request time;
  - the `dynamic`/`revalidate` segment exports are unsupported;
  - `use cache` must be in a helper function, not in the handler body;
  - `generateStaticParams` with `use cache` caches data for build-time and runtime params.
- **Nonces** force dynamic rendering and are incompatible with PPR. This concerns the creator and admin apps only.

**Not documented, so PENDING TECHNICAL VALIDATION:**
- ~~importing `react-dom/server` (`renderToStaticMarkup`) inside a Route Handler or Server Action (react-server bundle layer), test M1~~ **Resolved 14 Dec 2026:** the Gate 1 PoC showed that Next.js 16.5.1 refuses this import at build time ("You're importing a component that imports react-dom/server"). By PO decision the composition is now rendered by Aamantra's own framework-independent HTML builder (D53, ADR-024), and M1 tests that renderer;
- whether a handler with runtime params is served without a function invocation, or invokes a function that returns a cached string, test M3;
- the host rewrite to a Route Handler, test T9;
- nonce CSP in the creator app's root layout with `cacheComponents` enabled, test T10.

**How it works:**
- **Rendering:**
  - the web composition (pure server-safe components: no hooks, no `'use client'`; motion in CSS only) is rendered to an HTML string by the **Aamantra HTML builder** (D53, ADR-024; PO decision 14 Dec 2026, replacing `renderToStaticMarkup`), inside the **web shell** template. The builder has the same call shape as `React.createElement` (`h(tag, props, ...children)`), escapes every text and attribute value, allowlists URLs, and refuses `on*` attributes, `style` attributes, `<script>` and `<style>`. Only it can produce trusted markup. No `react-dom/server`, hidden imports or bundler workarounds are used;
  - **Trade-off (accepted 14 Dec 2026):** Aamantra owns and maintains its HTML escaping and element-generation layer instead of relying on React's. Mitigations: a security regression suite (escaping, hostile input, URL policy, forgery attempts) and React kept as a test oracle only, never in a render path;
  - a `use cache` helper with `cacheLife('max')` and `cacheTag('inv:{id}', 'slug:{slug}')` caches the **HTML string** per (version, locale set);
  - the handler returns it with the CSP and security headers.
  - Rendering happens on the first request after approval or republish, never per view.
- **Invalidation:**
  - Server Actions (approve, republish, unpublish, takedown, delete, slug rename) call `updateTag`;
  - Cron and route handlers (purge, expiry) call `revalidateTag(tag, { expire: 0 })`.
- **`<head>`, written by us:**
  - `<title>` and `description`;
  - `og:title`, `og:description`, `og:url`, `og:image` with `width` and `height`, `twitter:card`;
  - `<link rel="canonical">` with the canonical share URL;
  - `<meta name="robots" content="noindex">`, plus the `X-Robots-Tag: noindex` header (D15);
  - `lang` and `dir` on `<html>` and on every text run.

  `og:image` is an absolute URL of the stored OG export (`ExportKind.OG`, rendered by Chromium at approval) on the public media origin. The `opengraph-image.tsx` file convention is not used.
- **SEO:** guest pages are unlisted and `noindex`; the canonical link exists so that the share-domain URL and `/i/{slug}` are treated as one page. Redirect slugs answer 308 to the canonical URL.
- **No hydration:**
  - the page is complete without JavaScript;
  - the islands (language toggle, countdown/keepsake state, add-to-calendar, map link, share, view beacon) live in **one external ES module** with a content-hashed filename, served from `'self'`;
  - the islands progressively enhance markup that already works.
- **Assets:**
  - design CSS is external, hashed and immutable;
  - fonts are self-hosted WOFF2 files declared with `@font-face` in that CSS (no `next/font`);
  - images use `srcset` with the 480/960/1600 variants from the public media store (no `next/image`);
  - no inline `style=""`: focal points and palette values use classes or custom properties defined in the external CSS.
- **Languages:** every content language of the celebration is in the page and toggled in the browser. No personalisation in the MVP.
- **States:**
  - unknown slug → 404 page (`noindex`);
  - awaiting first approval → neutral "not available yet" page (no names, no OG);
  - taken down → 410 "removed" page;
  - unpublished or deleted → "no longer available" page;
  - renamed slug → 308 to the current slug.
- **Two shells, one composition** (both rendered by the same HTML builder; the builder preview and the renderer route use it too):
  - the **web shell** links external CSS, JS and images;
  - the **print shell**, used by `page.setContent()` for draft and published exports, inlines the CSS, embeds fonts as data URIs and has no scripts. Images in it are fulfilled by the renderer's request interception from the private store ([INVITATION-RENDERING-ENGINE §9](INVITATION-RENDERING-ENGINE.md)).
  - Test M4 checks parity between the two.

**If any must-pass test (M1–M4) fails:**
- the failure is recorded; the test is never waived or silently relaxed;
- the alternatives are documented with their residual security risks ([SECURITY-AND-PRIVACY §2](SECURITY-AND-PRIVACY.md)), including returning to `app/(public)/i/[slug]/page.tsx` with `ensureStatic = 'navigation'` (ADR-005) and `'unsafe-inline'` in `script-src`;
- the product owner chooses; nothing is adopted automatically (approval condition 4, 13 Dec 2026);
- the print shell for exports is unaffected.

### 6.3 S2 acceptance test
- **Gate 1:** must-pass tests M1–M4, because they decide the architecture.
- **Gate 3:** the rest.
- **Fixtures:** 3 compositions × 4 locales (en, mr, hi, gu).

| # | Test | Pass criterion |
|---|---|---|
| M1 | Build | `next build` with `cacheComponents` on succeeds. The handler renders the compositions with the **framework-independent composition renderer** (D53): no `react-dom/server`, no hidden imports, bundler workarounds or unsupported framework behaviour. Rendering is deterministic: development and production return identical HTML **after hashed asset URLs are normalised** (PO decision 14 Dec 2026). The renderer's escaping, URL-allowlist and hostile-input tests pass. *(Criterion text revised by PO decision 14 Dec 2026; it previously required the handler to import React's `renderToStaticMarkup`, which Next.js 16.5.1 refuses. The intent is unchanged: deterministic HTML, dev/prod equivalence, strict CSP (M2), caching (M3) and safe rendering.)* |
| M2 | No inline code | Across **3 compositions × 4 locales**, an HTML parser finds 0 inline `<script>`, 0 `on*` attributes and 0 `<style>` elements or `style=""` attributes. The `Content-Security-Policy` header matches the policy exactly |
| M3 | Caching | **Mandatory:** requests 2–50 for the same version and locale make **0 database queries and 0 composition renders**, measured by instrumented counters. **Recorded only, not pass/fail:** cache-hit server time p50/p95 from bom1 (target ≤ 300 ms ⚠️), and behaviour on a new function instance (PO decision 14 Dec 2026) |
| M4 | Print parity | The same composition is rendered through the print shell and `page.setContent()`, with JS off and interception on, to produce PDF/PNG. **The method (PO decision 14 Dec 2026) has three parts, and all three must pass:**<br>**(1) Pinned environment:** the same Chromium build and host; fonts only from our hashed files, with no system fallback (checked with `document.fonts`); animations off, reduced motion, a frozen clock and JS off in both shells; viewports 390×844 at DPR 2 plus an A5 page.<br>**(2) Same-engine screenshots** of the web shell and the print shell: pixelmatch at threshold 0.1 with anti-aliased pixels excluded and changing regions masked. Pass: ≤ 0.1% of unmasked pixels differ **and** no differing cluster is larger than 64 px². Both thresholds are calibrated on day 1 against 10 identical runs ⚠️.<br>**(3) The PDF**, rasterised with pinned poppler at 300 dpi: the bounding boxes of named sections must match the print-shell layout within ±1 pt ⚠️. SSIM per region is recorded.<br>**A signed side-by-side review by the designer and a Marathi reviewer is mandatory** (typography, layout, margins and safe zone, Indic shaping); no number replaces it. Mandatory scope: 3 fixtures × Marathi and English; Hindi and Gujarati are recorded. Indic shaping must also pass [INVITATION-RENDERING-ENGINE §6](INVITATION-RENDERING-ENGINE.md) |
| T5 | Invalidation | Within 60 s: republish shows new content, takedown shows 410, deletion shows the unavailable page, and a slug rename redirects. Both `updateTag` (Server Action) and `revalidateTag(tag, { expire: 0 })` (Cron route) are tested |
| T6 | Metadata | All head tags present and absolute. WhatsApp (Android and iOS), Telegram and iMessage previews are checked by hand on real phones. `og:image` ≤ 250 KB; a new image appears after republish (PoC group I) |
| T7 | CSP at runtime | Playwright: 0 CSP violations across the fixtures at 3 viewports. The injection test through every `LocalizedText` field executes nothing |
| T8 | No JS, islands, performance | Content fully readable with JS disabled; every island works. Lighthouse mobile ≥ 90 and LCP ≤ 2.5 s on a throttled mid-range Android profile, plus one real low-end Android device in the WhatsApp in-app browser |
| T9 | Share-domain rewrite | The host rewrite reaches the handler and is cached like the direct path |
| T10 | Creator-app nonce | The root layout reads the nonce from `proxy.ts` with `cacheComponents` on; the build is clean; creator routes show 0 CSP violations |

## 7. Routes, state machines, environments and CI

**Routes:**
- `/`: marketing, static.
- `/create`: names-first draft, kept in the browser.
- `/dashboard`.
- `/c/[id]/edit/[step]`, `/c/[id]/publish`, `/c/[id]/downloads`.
- `/settings`: data, archive, delete.
- `/i/[slug]`: guest page. Since 2.2 a cached Route Handler (`route.ts`) returning static HTML, pending S2; alternatives need PO approval (§6).
- `/c/[id]/export`: draft export download (2.2, owner only, streamed).
- `/c/[id]/archive`: archive prepare and stream (2.2, owner only).
- `/review/[token]`: family review, dynamic, noindex; tokens expire after 30 days (2.2).
- `/admin/*`: requires 2FA. Includes `/admin/review`, the approval queue (2.2).
- `/media/[assetId]/[variant]`: authenticated private media for previews, the review link and the admin queue (2.2). Access is checked in the handler.
- `/internal/render/[versionId]/[surface]`: development only since 2.2; token-gated if kept.
- API: `/api/auth/[...all]`, `/api/blob/upload`, `/api/cron/{sweeper,purge,stats,prune}` (CRON_SECRET), `/api/beacon`, `/api/report`, `/api/csp-report` (2.2, beta).
- On the share domain (decision #1): `/{slug}` → `/i/{slug}` by host rewrite.

**State machines:**
- **Invitation:**
  - DRAFT → PUBLISHED ⇄ UNPUBLISHED.
  - PUBLISHED or UNPUBLISHED → TAKEN_DOWN.
  - TAKEN_DOWN → previous state (if restored) or purge when the hold ends.
  - **Review state (2.2), alongside the status:**
    - NONE → PENDING (submit) → NONE (approve: the pending version becomes live and the status becomes PUBLISHED);
    - PENDING → REJECTED (reject) → PENDING (resubmit).
    - While PENDING or REJECTED, a previously approved live version stays live.
- **Celebration:** active → deleted (`deletedAt`) → restored within 30 days, or purged. A legal hold blocks the purge.
- **Slug:** ACTIVE → REDIRECT (after a rename); ACTIVE or REDIRECT → RETIRED (final; rows never deleted).
- **MediaAsset:**
  - UPLOADING → UPLOADED → READY, FAILED or REJECTED (2.2). An admin may set any state to HELD (2.2; final until counsel's procedure applies ⚖️).
  - READY → removed → deleted once nothing references it. After compaction, READY with no master.
- **ExportArtifact:** PENDING → RENDERING → READY or FAILED (≤ 3 retries). A READY artifact past `expiresAt` is deleted and re-rendered on request.

**Branching (PO decision 14 Dec 2026):** there is one Git branch, `main`. There are no feature, development, staging, release or hotfix branches, and pull requests are not part of the flow.
- Every change is a commit on `main`. It is reviewed and checked locally before it is pushed.
- Unfinished work is kept out of users' reach by not wiring it up, or by a server-side flag. It is never kept on a branch.
- "Neon branch" in this document means a **database** branch (a copy-on-write database) inside a Neon project. It is not a Git branch.

**Environments** (each with its own secrets, never shared):
- **Local:** local Postgres or a Neon database branch in the staging project; a tunnel for the Blob upload callback.
- **Staging (replaces per-PR previews):** deployed only from commits on `main`, and **isolated from production**:
  - its own Vercel project, with its own environment variables and domain. Access is protected and every response is noindex;
  - its own Neon **project**, seeded with synthetic fixtures F1–F6. It is never a branch of the production database, which would copy real data;
  - its own Blob stores, its own email sender in sandbox or test mode, and its own renderer endpoint and token;
  - no production credentials, and no production data.
- **Production:** its own Vercel project, Neon project and Blob stores, with production secrets.
  - **Pushes to `main` never deploy production.** Git-triggered deployments are switched off for the production project.
  - A production deployment happens only through the promotion step below, after the PO's explicit approval.

**Delivery from `main` (no extra branch):**
1. **Push to `main`.** CI runs the checks below on that commit. A red build stops here.
2. **Deploy to staging, automatically.** CI deploys the green commit to staging only.
   - Staging migrations run first, so the expand/contract rule (DATABASE-DESIGN §6) is exercised before production.
   - A later commit replaces the staging deployment; staging always shows one commit.
3. **Test staging.** All tests run against the staging URL:
   - the Playwright walking-skeleton journey and the M2 CSP header check;
   - rendering goldens through the staging renderer;
   - a smoke test of upload, publish and export, using synthetic data.
   - For a release candidate, the PO or a named reviewer also accepts it manually.

   The result is recorded against the commit SHA.
4. **Approve.** The PO approves a release by naming the **verified commit SHA**.
   - The approval and the staging test-run record are kept with the release note.
   - An optional Git tag on that commit is allowed; a tag is not a branch.
5. **Promote to production.** A manually started workflow takes the approved SHA as input, and refuses any SHA that is not on `main` or that lacks a green staging record. It then:
   - runs the production migrations (expand steps only);
   - builds and deploys exactly that commit to the production project;
   - runs the production smoke checks.

   The workflow is gated by a protected deployment environment that needs a named approver (🔍 GitHub environment protection rules, to verify at Gate 3).
6. **Roll back** by redeploying the previous approved SHA through the same workflow, or by the host's instant rollback to the previous production deployment (🔍 to verify).
   - Expand/contract migrations keep the previous release compatible with the schema.
7. **Hotfixes** follow the same path: a commit on `main`, then staging, approval and promotion. No hotfix branch.

**Build-once option (PENDING TECHNICAL VALIDATION, Gate 3).** Steps 2 and 5 build the same commit twice, once per project. The pinned lockfile, toolchain and Chromium make the two builds equivalent, but not provably identical. Two alternatives can promote the very artifact that was tested. Either is acceptable only if it keeps staging's secrets and data isolated from production:
- a prebuilt deployment (`vercel build` plus `vercel deploy --prebuilt`, 🔍); or
- one Vercel project with a custom staging environment plus promotion (🔍).

Gate 3 chooses between them.

**CI:**
- typecheck, lint (including the module-boundary rule), unit tests;
- migrations on a fresh Neon branch, an empty `prisma migrate diff`, constraint tests;
- typography goldens and design snapshots (pinned Chromium);
- a Playwright end-to-end run of the walking-skeleton journey;
- dependency audit; a bundle-size budget for the guest page;
- (2.2) a CSP header test, plus a zero-inline-code check on guest HTML (test M2).
- (Gate 1) CI runs on every push to `main`. Deployments go to **staging only**; production deploys only through the approved promotion above.

## 8. Related decisions
- **Decisions:** D1–D3, D6, D8, D9, D11–D13, D17, D33, D35, and (2.2) D39, D40, D44, D47, D51, D52 ([ARCHITECTURE-DECISION-RECORDS](ARCHITECTURE-DECISION-RECORDS.md)).
- **Spikes** ([OPEN-QUESTIONS-AND-RISKS §3](OPEN-QUESTIONS-AND-RISKS.md)):
  - S2 validates this document's §6 (M1–M4 at Gate 1, T5–T10 at Gate 3);
  - S3, S4 and S8 validate the rest at Gate 3.
