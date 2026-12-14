# Media and export architecture

> Aamantra by Quenori · Planning documents · Revision 2.2 (approved 13 Dec 2026 as the baseline, with conditions; Gate 0 decided 14 Dec 2026; D42 accepted, other D39–D52 still RECOMMENDED) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Statuses: ACCEPTED, RECOMMENDED, PENDING PRODUCT OWNER DECISION, PENDING TECHNICAL VALIDATION, PENDING SPECIALIST VALIDATION, DEFERRED ([README](README.md#conventions))

## 1. Scope and decisions
This document covers:
- photos from upload to deletion;
- every downloadable output (PDFs, PNGs, OG image, QR codes);
- the archive download and keepsake compaction.

**Decisions:**
- **D4:** Vercel Blob, direct client upload, no originals, asset IDs.
- **D5:** no native video.
- **D23:** QR on PDFs and as downloads.
- **D28:** a re-encoded master instead of the original.
- **D36:** keepsake compaction.
- **D39 (2.2, RECOMMENDED):** draft exports without publishing.
- **D41 (2.2, RECOMMENDED):** beta upload policy and limits.
- **D46 (2.2, RECOMMENDED):** two-phase archive download.
- **D51 (2.2, RECOMMENDED; storage behaviour PENDING TECHNICAL VALIDATION):** two Blob stores with private quarantine.
- **D52 (2.2, RECOMMENDED):** public media copies only after admin approval.
- **ADRs:** ADR-004 (updated in 2.2), ADR-021, ADR-023.

**This document is the canonical source** for the upload policy (§3) and for exports, including draft exports (§4).

Flows are summarised in [SYSTEM-ARCHITECTURE §4](SYSTEM-ARCHITECTURE.md); row-level rules are in [DATABASE-DESIGN](DATABASE-DESIGN.md).

## 2. Media model
- **Images only in the MVP.** `MediaKind.VIDEO` exists in the schema but is unused.
- **Limits:** up to **30 photos** per celebration; each upload ≤ **15 MB** (`limits.ts`, stamped with `policyVersion`).
- **Stored per photo** (no original is kept, D28):
  - a **master**: ≤ 3600 px long edge, sRGB, metadata stripped;
  - three **WebP variants**: 480, 960 and 1600 px;
  - a blurhash;
  - dimensions, byte size and SHA-256 (dedupe within a celebration);
  - a focal point and alt text (localized).
- **Draft references:** gallery order (`galleryOrder`), one cover (`isCover`, enforced by a partial unique index), person photos (`Person.photoId`).
- **Status:** UPLOADING → UPLOADED → READY, FAILED or REJECTED; any status → HELD by an admin (2.2). READY requires the variants, not the master, so compaction (§6) stays valid.
- **Referenced by asset ID, never by URL.** Published versions store the asset IDs they use (`mediaAssetIds`). The media module's URL builder turns an ID into the current storage URL, which makes a later move from Blob to R2 possible without touching published data.
- **Storage adapter:** `put`, `get`, `url`, `delete` (and `head`), over **two stores** (§3). Keys contain the celebration and asset IDs plus a random component, so they are unguessable.
- **Public copies (2.2):** `MediaAsset.publicVariants` records the web variants copied to the public store when an invitation is approved (§3, step 9). It is empty until then and cleared on takedown, unpublish and deletion.

## 3. Upload pipeline (canonical; revised in 2.2: D41, D51)

**Requirement (product owner, 2.2):** no unvalidated user upload is ever publicly accessible, even temporarily.

**Verified facts** (Vercel documentation pages "Private Storage", "Public Storage" and "Client Uploads", read 13 Dec 2026; Private Blob is generally available):
- **Private stores:**
  - a Blob store is **private or public as a whole**, chosen when the store is created;
  - every read and write to a private store needs authentication (OIDC or a token);
  - private URLs (`<store>.private.blob.vercel-storage.com`) are not publicly accessible;
  - requires `@vercel/blob` ≥ 2.3.
- **Client uploads:**
  - client uploads into a private store are supported (`access: 'private'`);
  - the `handleUpload` → `onBeforeGenerateToken` callback must authenticate and authorise the user, and can set `allowedContentTypes`, `addRandomSuffix` and a `tokenPayload`;
  - the `onUploadCompleted` webhook cannot reach localhost and is not retried after a 400.
- **Serving private blobs:**
  - private blobs are served through our own function (`get(pathname, { access: 'private' })`);
  - Vercel recommends `Cache-Control: private, no-cache`;
  - Vercel recommends against CDN-caching private content and against relying on middleware alone for auth.
- **Public stores:**
  - public blobs are cached by the CDN and the browser for up to 1 month by default;
  - the minimum configurable cache max-age is 60 s;
  - a copy already in a browser cannot be recalled.

**Conclusion:** Vercel Blob can provide the isolation this flow needs, **using two stores**. If spike S3 shows otherwise, the alternative (subject to product-owner approval, condition 7) is a private S3/R2 bucket with presigned PUT uploads behind the same storage adapter, so nothing else changes.

**Stores:**

| Store | Access | Holds |
|---|---|---|
| `media-private` | Private | Raw uploads, masters, all variants before approval, print sources, held items |
| `media-public` | Public | Only validated web variants (480/960/1600) of **approved** invitations, plus approved OG/PNG exports intended for guests. Never masters, never raw files |

**Flow:**
1. **Browser preparation (unchanged):**
   - the photo is resized to ≤ 3600 px and re-encoded as JPEG, which drops EXIF including GPS;
   - iPhone HEIC is converted by the browser in the same step.

   This is a convenience, not a security control: the server never assumes it happened.
2. **Upload token (authorisation and ownership):** `onBeforeGenerateToken` checks:
   - the session and the beta allowlist;
   - that the user is OWNER of the celebration;
   - the photo count (< 30) and the upload rate limit;
   - the content types (JPEG, PNG, WebP).

   It then creates `MediaAsset(status = UPLOADING)` with a server-chosen random key `raw/{celebrationId}/{assetId}-{random}`, and puts `assetId` in `tokenPayload`.
   - A maximum-size option on the token is **PENDING TECHNICAL VALIDATION**: it is not confirmed in the documentation read. Size is re-checked on the server regardless.
3. **Upload:** the browser uploads **into `media-private`**. The raw file is never publicly reachable.
4. **Validation (`finalizeUpload` Server Action):**
   - **Trigger and idempotency:** idempotent on `assetId`; triggered by the client and backed up by `onUploadCompleted` and the Cron sweeper.
   - **Ownership:** re-checks the session, that the asset belongs to this user's celebration, and that it is still UPLOADING or UPLOADED.
   - **Size:** `head()` shows ≤ 15 MB.
   - **Signature:** the first bytes must be a JPEG, PNG or WebP signature. The MIME type and extension are never trusted.
   - **Header check:** `sharp.metadata()` reads the header only and requires ≤ 12,000 px on each side.
   - **Full decode:** with `limitInputPixels: 40e6`, so ≤ 40 MP decoded. Animated or multi-page input is rejected.
5. **Re-encoding:**
   - writes the master (≤ 3600 px) and the 480/960/1600 WebP variants: sRGB, **all metadata stripped**, into `media-private`;
   - computes the blurhash and SHA-256;
   - deletes the raw object; the status becomes READY.

   Re-encoding also neutralises polyglot and embedded payloads.
6. **Rejection:**
   - the status becomes REJECTED with a reason code, and the raw object is deleted at once;
   - the creator sees a plain message and can try another photo.
7. **Creator preview and family review link:**
   - images come through an authenticated media route that checks the session owner or the review token inside the handler, with `Cache-Control: private, no-cache`;
   - no public URL exists before approval.
8. **Exports (draft and published):**
   - the renderer's request interception fulfils image requests from `media-private` on the server side;
   - Chromium never receives a storage credential or a public media URL ([INVITATION-RENDERING-ENGINE §9](INVITATION-RENDERING-ENGINE.md)).
9. **Publication (D52; [SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md)):**
   - only when an admin **approves** a version are its web variants copied to `media-public` under new random keys and recorded in `publicVariants`;
   - the approved OG export is stored publicly;
   - masters never become public.
10. **Takedown, unpublish and deletion:**
    - the HTML goes at once (cache invalidation);
    - the public copies are deleted and `publicVariants` is cleared; the private copies follow [DATABASE-DESIGN §7](DATABASE-DESIGN.md);
    - during the beta the public-store cache max-age is set short (proposed 1 hour).
    - The time from deletion to a 404 at the public URL is measured in S3 (**PENDING TECHNICAL VALIDATION**). If it is too slow for takedowns, guest images are served through our own route from the private store instead.
11. **Cleanup:**
    - the Cron sweeper deletes `raw/` objects older than 1 hour whose asset is not READY, and any `raw/` object with no row;
    - FAILED and REJECTED rows are purged after 7 days;
    - HELD items are never purged automatically.
12. **Suspected illegal content:**
    - a reviewer who suspects illegal content does not download it, stops reviewing it, and sets the asset to **HELD**;
    - the bytes are kept with access restricted to the admin role, are not viewed further and are not deleted, until counsel's procedure says what to do (**PENDING SPECIALIST VALIDATION** ⚖️; [SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md)).

**Rejected outright:** SVG, GIF or any animated image, PDF, server-side HEIC, anything over the limits.

**Limits** (`limits.ts`, stamped with `policyVersion`):
- 30 photos per celebration;
- ≤ 15 MB per file;
- ≤ 12,000 px per side;
- ≤ 40 MP decoded;
- an upload rate limit per user.

**Children and wider uploads:**
- family photos legitimately include children, and an allowlisted creator account **does not remove** upload or content risk;
- before uploads open beyond the closed beta: CSAM hash matching through an established provider, plus counsel's advice;
- handling, preservation and reporting duties are all **PENDING SPECIALIST VALIDATION** ⚖️.

**Local development:** the `onUploadCompleted` callback needs a public URL, so local development uses a tunnel or relies on the client-triggered finalize.

**Validation:** spike S3, extended in 2.2, must pass at Gate 3. It covers:
- bundle size and memory;
- metadata stripping and HEIC handling;
- private-store upload with token ownership;
- every validation limit with crafted files: wrong signature, oversized, decompression bomb, animated, polyglot;
- sweeper cleanup;
- copy on approval;
- delete-to-404 latency on the public store.

## 4. Exports
| Kind | Size | Notes |
|---|---|---|
| PDF_A5 | 419.53 × 595.28 pt | Print patrika; embedded fonts, selectable text, QR, 6 mm safe zone |
| PDF_A4 | 595.28 × 841.89 pt | Print patrika |
| PNG_STORY | 1080 × 1920 | Status/stories; ≤ 1.5 MB, sRGB |
| PNG_PORTRAIT | 1080 × 1350 | Feed and chat sharing |
| OG | 1200 × 630 JPEG, ≤ 250 KB | Link preview, in the primary locale; rendered when the version is approved (2.2) |

- **Per language:** every export kind except OG is produced in each of the celebration's content languages.
- **One engine (2.2, D47):**
  - draft and published exports render through the same path: the server builds the IDoc, renders the **print shell** HTML and passes it to Chromium with `page.setContent()` (or as a Browser Run `html` body);
  - the token-gated `/internal/render` routes become a development-only debugging aid;
  - details in [INVITATION-RENDERING-ENGINE §9](INVITATION-RENDERING-ENGINE.md).

**Draft exports (2.2, D39 + ADR-021; RECOMMENDED; supersedes the retired PO decision #16 "exports require a published version"):**
- **What:** a signed-in owner can download PDF A5/A4 and PNG story/portrait of the **current draft** without publishing.
  - The server assembles the IDoc from the draft and renders it in the same function call. The file **streams straight back** as a download.
  - Nothing is stored, and no public URL is created, so there is nothing to clean up.
- **No QR code:** a draft has no public URL yet. The patrika shows the venue and date as normal.
- **Quality:** full resolution. **No watermark** is recommended, which fits fairness charter point 1. Watermark and monetisation are **PENDING PRODUCT OWNER DECISION** (#17).
- **Controls:** counted against the render rate limit (`limits.ts`); every draft export is audited (`export.draft`, IDs only).
- **Why it matters:** printing is never blocked by publication, including while an invitation awaits approval ([SECURITY-AND-PRIVACY §5](SECURITY-AND-PRIVACY.md)).

**Published exports:**
- produced only for a version an admin has approved (D52), so a printed QR code always resolves;
- cached: one row per (version, kind, locale, rendererVersion). A READY artifact is returned at once; otherwise it renders on request (≤ 15 s) with a status row, and duplicate requests coalesce on the unique key;
- failures retry up to 3 times, then show a retry option.
- **Expiry:**
  - download exports expire 90 days after creation and re-render on request;
  - the live version's OG never expires; superseded OG images are kept for 90 days;
  - final downloads made by keepsake compaction never expire.
- **Renderer upgrades:** a new `rendererVersion` produces new artifacts on the next request; old ones expire normally.
- **OG failure:** approval still succeeds and the invitation goes live with a pre-made static OG for the design and palette (never Satori-rendered Indic text). `ogStatus = PENDING`, and Cron retries.
- **QR codes:**
  - generated in-process on request as PNG or SVG, never stored;
  - they encode the canonical share URL (PO decision #1), which is fixed before the first printed QR;
  - PDFs embed the QR at render time.
- **Sharing:** a WhatsApp deep link with a message per language, the native share sheet, and copy link.

## 5. Archive download
- **Contents (a ZIP):**
  - the live version's PDFs and PNGs in each language;
  - photos at the **highest resolution stored**: the master, or the 1600 px variant after compaction;
  - the celebration's content as JSON;
  - a short README.
- **Never-published celebrations:** JSON and photos only.
- **Size (2.2):** worst case ≈ 30 photos × ≤ 3 MB, plus PDFs and PNGs in 2 languages ≈ **120–150 MB** ⚠️.
- **Flow (2.2, D46; RECOMMENDED), in two phases:**
  1. **Prepare:**
     - the owner requests the archive;
     - missing exports are rendered through their status rows, with retries and progress shown (≈ 1–2 minutes at most ⚠️);
     - a failed render can be retried without restarting.
  2. **Download:**
     - an authenticated route checks ownership inside the handler and **streams** a ZIP (STORE method, no recompression) from the stored objects, reading photos from `media-private`;
     - no temporary file and no signed URL: the response itself is authorised. Nothing extra needs expiring or deleting;
     - if the connection drops, the owner downloads again.
- **When to change the design:** add a background worker that stores the ZIP and issues an expiring signed URL only if archives exceed ≈ 500 MB or > 2% of streamed downloads fail (for example, once video exists).
- **Limits:**
  - rate-limited per celebration;
  - function duration, memory and response-streaming limits for a 150 MB stream are **PENDING TECHNICAL VALIDATION** in WP10.
- **Rights:** available at any time while the account exists. Linked from every renewal reminder and every pre-removal notice ([INFRASTRUCTURE-AND-COST-MODEL §11](INFRASTRUCTURE-AND-COST-MODEL.md)). A static-HTML copy is not promised in the MVP.

## 6. Keepsake compaction (P3, D36)
- **Trigger:** storage above $150/month. That happens at ≈ 40–50K celebrations/year at steady state ([INFRASTRUCTURE-AND-COST-MODEL §6](INFRASTRUCTURE-AND-COST-MODEL.md)).
- **At the keepsake transition** (90 days after the last event):
  1. Render the final downloads, with no expiry.
  2. Delete the print masters.

  The guest page uses the web variants and doesn't change.
- **Effect:** ≈ 45 MB → ≈ 14 MB per celebration (≈ 70% less long-term storage).
- **Trade-off (documented):** a PDF re-rendered after compaction, for example after a rollback, uses the 1600 px variants, so photo print quality is lower. The final downloads keep the full quality.

## 7. Media lifecycle summary
| Event | What happens to files |
|---|---|
| Photo removed from the draft | `removedAt` is set. The daily cleanup deletes the files, then the row, only when neither the draft nor any retained version (live + 10 most recent) references the asset |
| Republish | New exports on request; the old version's exports expire after 90 days |
| Version pruning (daily) | Pruned versions' export files are deleted first, then their rows |
| Owner or account deletion | After the 30-day restore window, the purge deletes export files → export rows → media files → media rows, then the celebration. The database refuses the reverse order (RESTRICT) |
| Raw upload (2.2) | In `media-private` only; deleted after validation, or by the sweeper after 1 hour if not READY |
| Rejected upload (2.2) | Raw object deleted at once; REJECTED row purged after 7 days |
| Held item (2.2) | Kept in `media-private`, admin-only, not viewed further, never auto-purged, until counsel's procedure applies ⚖️ |
| Approval (2.2) | Web variants copied to `media-public`; `publicVariants` set. Masters stay private |
| Takedown | Public copies deleted at once and `publicVariants` cleared. Private files kept with restricted access for 180 days or as ordered ⚖️; purged if the takedown stands |
| Unpublish | Public copies deleted; private files kept so that republishing works |
| Caches | Deleted public files can stay in CDN and browser caches until their max-age; a short max-age is used in the beta and the delete-to-404 time is measured (S3, 🔍). WhatsApp keeps preview images it has already fetched, and we cannot purge those (disclosed in the privacy notice) |

The full row-level table is [DATABASE-DESIGN §7](DATABASE-DESIGN.md).

## 8. Storage costs and the R2 path
- **Size:** ≈ 45 MB per celebration until keepsake, ≈ 14 MB after compaction.
- **Cost:** about $0.012 per celebration for the first year on Blob ([INFRASTRUCTURE-AND-COST-MODEL §4](INFRASTRUCTURE-AND-COST-MODEL.md)).
- **Trigger for R2:** Vercel CDN + Blob costs above $250/month for 2 consecutive months (≈ 30–40K celebrations/year). R2 then serves media from **its own media domain on Cloudflare DNS**, independent of the share-domain decision.
- **Migration path** (possible because of asset IDs and the storage adapter):
  1. Copy objects to R2.
  2. Switch the URL builder.
  3. Revalidate guest pages in batches through their cache tags.
  4. Delete the Blob copies after verification.

## 9. Video (deferred, D5)
- **Why:** native video would cost ≈ $1.1 per celebration in its first year on Cloudflare Stream, 10–35× the entire variable cost of a celebration ([INFRASTRUCTURE-AND-COST-MODEL §8](INFRASTRUCTURE-AND-COST-MODEL.md)).
- **What to do instead:** if beta families ask for video, the first step is a YouTube/Vimeo link with a lightweight facade.
