# Media and export architecture

> Aamantra by Quenori · Planning documents · Approved plan, Revision 2.1 (13 Dec 2026) · Implementation not started
> ⚖️ Pending Indian counsel review · ⚠️ assumption or estimate · 🔍 to verify · Open decisions are marked "Proposed: pending product owner"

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
- **ADR:** ADR-004.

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
- **Status:** UPLOADING → UPLOADED → READY or FAILED. READY requires the variants, not the master, so compaction (§6) stays valid.
- **Referenced by asset ID, never by URL.** Published versions store the asset IDs they use (`mediaAssetIds`). The media module's URL builder turns an ID into the current storage URL, which makes a later move from Blob to R2 possible without touching published data.
- **Storage adapter:** `put`, `url`, `delete` (and `head`). Keys contain the celebration and asset IDs plus a random component, so they are unguessable.

## 3. Upload pipeline
1. **The browser resizes** the photo to ≤ 3600 px and re-encodes it as JPEG.
   - This drops EXIF, including GPS location.
   - iPhone HEIC photos are converted by the browser in the same step.
2. **The browser uploads directly to Blob** with `upload()`. The token comes from `handleUpload`, which checks the session, celebration ownership, content type (JPEG/PNG/WebP) and size, and scopes the path to the celebration.
3. **When `upload()` resolves,** the client calls the **`finalizeUpload` Server Action**, which:
   - sniffs the bytes (never trusts the extension or MIME type);
   - runs `sharp` to write the master and the three variants and compute the blurhash;
   - deletes the raw upload;
   - sets the status to READY.
4. **Backstop and retry:**
   - `onUploadCompleted` marks the asset UPLOADED if the tab closed before step 3.
   - The Cron sweeper processes anything left UPLOADED for more than 10 minutes.
   - A failure sets FAILED with a reason code, and the creator can retry.
- **Local development:** the upload callback must be a public URL, so local development needs a tunnel.
- **Validation:** spike S3 checks bundle size, memory, metadata stripping and HEIC handling (gate F).

## 4. Exports
| Kind | Size | Notes |
|---|---|---|
| PDF_A5 | 419.53 × 595.28 pt | Print patrika; embedded fonts, selectable text, QR, 6 mm safe zone |
| PDF_A4 | 595.28 × 841.89 pt | Print patrika |
| PNG_STORY | 1080 × 1920 | Status/stories; ≤ 1.5 MB, sRGB |
| PNG_PORTRAIT | 1080 × 1350 | Feed and chat sharing |
| OG | 1200 × 630 JPEG, ≤ 250 KB | Link preview, in the primary locale; rendered during publish |

- **Per language:** every export kind except OG is produced in each of the celebration's content languages.
- **Published versions only** (PO decision #16, proposed: keep), so a printed QR code always resolves.
- **Cache:** one row per (version, kind, locale, rendererVersion). A READY artifact is returned at once; otherwise it renders on request (≤ 15 s) with a status row, and duplicate requests coalesce on the unique key. Failures retry up to 3 times, then show a retry option.
- **Expiry:**
  - download exports expire 90 days after creation and re-render on request;
  - the live version's OG never expires; superseded OG images are kept for 90 days;
  - final downloads made by keepsake compaction never expire.
- **Renderer upgrades:** a new `rendererVersion` produces new artifacts on the next request; old ones expire normally.
- **OG failure:** publishing still succeeds with a pre-made static OG for the design and palette (never Satori-rendered Indic text). `ogStatus = PENDING`, and Cron retries.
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
- **Flow:**
  1. The owner requests the archive.
  2. Missing exports are rendered, with progress shown (≈ 1–2 minutes at most ⚠️).
  3. The ZIP is **streamed** from stored files. No archive file is stored, so nothing extra needs expiring or deleting.
- **Limits:** rate-limited per celebration; checked against function duration limits in WP10.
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
| Takedown | Files kept with restricted access for 180 days or as ordered ⚖️; purged if the takedown stands |
| Caches | Deleted files can stay in CDN caches briefly (Blob propagation 🔍). WhatsApp keeps preview images it has already fetched, and we cannot purge those (disclosed in the privacy notice) |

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
