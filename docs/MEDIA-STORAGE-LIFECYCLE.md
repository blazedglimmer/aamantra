# Media storage lifecycle

Written 19 Dec 2026. It describes the code as built: `src/modules/media/*`, `app/api/media/*` and
`src/modules/maintenance/jobs.ts`. The plan it implements is MEDIA-AND-EXPORT-ARCHITECTURE §3.

> **Photo uploads are off by default** (`PHOTO_UPLOADS_ENABLED=false`).
> - PO decision #19 (13 Dec 2026): without a counsel-approved reviewer procedure ⚖️, the beta runs
>   without photo uploads.
> - The pipeline below is built and tested, so turning it on is a configuration change once that
>   procedure exists.

## Verification status

| Part | Status |
|---|---|
| Workflow, validation, processing, sweeps (local store) | Implemented; integration-tested (`test/integration/media.test.ts`, `app.test.ts`) |
| Vercel Blob adapter (`blobStore`, `/api/media/blob`, browser `upload()`) | Implemented against `@vercel/blob` 3.0.0's documented API; **not exercised against the provider** (no account; cloud testing not authorised). PENDING TECHNICAL VALIDATION (S3 spike). |
| Browser resize and HEIC conversion | Implemented with `createImageBitmap` and canvas; HEIC works only where the browser itself decodes HEIC (Safari). Not device-tested. |

## Stores and keys

There are two stores, one private and one public (D51). Every key is chosen by the server and checked
against `^[a-z0-9][a-z0-9/_.-]{0,250}$`, with no `..` and no `//`. File names and browser MIME types
are never used.

| Key | Store | Contents | Lifetime |
|---|---|---|---|
| `raw/{celebrationId}/{assetId}-{32 hex random}` | private | The uploaded bytes, unprocessed | Until processed (deleted at once), rejected (deleted at once), or stale (> 1 h, deleted by the sweeper). On Blob also `ttlDays: 1` on the client token. |
| `media/{celebrationId}/{assetId}/{master,480,960,1600}.webp` | private | Re-encoded WebP, no metadata | While the asset exists |
| `p/{32 hex random}/{480,960,1600}.webp` | public | Copies of an approved photo | From approval until takedown, unpublish, a version that drops the photo, or deletion |
| `exports/...`, `og/...` | private / public | Published exports, link previews | Exports expire (prune); OG kept with the version |

## Upload workflow

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as App server
  participant P as Private store
  B->>S: initiateUploadAction(celebrationId, size, type)
  S->>S: flag on? role OWNER/EDITOR? size 1 B–15 MB? type JPEG/PNG/WebP?<br/>shared upload rate limit; photo cap (advisory lock)
  S-->>B: assetId, raw key, mode
  alt Vercel Blob
    B->>S: POST /api/media/blob (token request)
    S->>S: authorizeBlobUpload: session, same asset, UPLOADING, pathname == issued key
    S-->>B: client token (10 min, no overwrite, types, 15 MB)
    B->>P: upload bytes to the issued key
    P-->>S: upload-completed callback (signed) → mark UPLOADED, process
  else Local / test
    B->>S: PUT /api/media/upload/{assetId} (streamed, 15 MB cap)
    S->>P: create(key) — refuses if the key exists
  end
  B->>S: completeUploadAction(assetId)
  S->>P: head(key) — must exist
  S->>S: finalizeUpload: size, SHA-256 dedupe, magic bytes, decode limits,<br/>orientation, sRGB, strip all metadata, WebP variants
  S->>P: write variants; delete raw
```

**Checks, in order.** Any failure sets the asset to `REJECTED` with a reason code, and the raw object
is deleted at once.
1. Size ≤ 15 MB, measured from the stored bytes, not from the declaration.
2. Duplicate of a READY photo in the same celebration (SHA-256): `DUPLICATE`.
3. Magic bytes must be JPEG, PNG or WebP, and must agree with the decoder's format:
   `UNSUPPORTED_TYPE`.
4. Decodable within `limitInputPixels` (40 MP): `UNREADABLE`.
5. One frame only: `ANIMATED`.
6. ≤ 12,000 px a side and ≤ 40 MP: `TOO_LARGE_DIMENSIONS` or `TOO_MANY_PIXELS`.
7. Re-encode:
   - EXIF orientation applied, then sRGB;
   - WebP master ≤ 3600 px plus 480/960/1600;
   - **no metadata written** (EXIF, XMP, IPTC and GPS all dropped).

**Idempotency.**
- `markUploaded` only moves an asset from UPLOADING to UPLOADED.
- `finalizeUpload` does nothing unless the asset is UPLOADED.
- Variant keys are deterministic, so concurrent runs (browser, Blob callback, sweeper) converge on
  the same result.

## Public copies, takedown, deletion

- **Approval** (`preparePublicPhotos` in `publishing/lifecycle.ts`) copies the variants to `p/{random}/`. Nothing is public
  before an admin approves a version that uses the photo (D52).
- **Takedown, unpublish, deletion of the invitation or account, a photo hold, or a later version without
  the photo:** `settlePublicState` deletes the public copies and the link-preview image. If storage fails,
  the sweeper repeats it within 10 minutes.
- **Removing a photo** hides it from the draft at once.
  - Its files are purged 7 days later, provided no retained version references it.
  - `HELD` assets (moderation) are never purged automatically.
- **Deleting a celebration** (purge after 30 days, unless on legal hold) deletes every file before
  the rows go. Slugs are retired, never deleted.

## Scheduled clean-up

| Job (schedule, `vercel.json`) | Media work |
|---|---|
| `sweeper` (every 10 min) | Processes UPLOADED assets older than 10 min (the Blob callback cannot reach local machines). Fails UPLOADING assets older than 60 min and deletes their raw object. Deletes `raw/` objects older than 1 h with no UPLOADING/UPLOADED row. |
| `purge` (daily 03:00 IST) | Deletes REJECTED/FAILED assets after 7 days, and removed assets once no retained version uses them. Skips HELD. |
| `prune` (daily 03:30 IST) | Deletes `p/` objects older than 1 h that no asset refers to (for example, after a failed withdrawal). |

Every run is recorded in `JobRun`. Health is shown at `/admin/system` and `/api/cron/health`.

## Serving

- **Builder and preview:** private variants are served by `/media/{assetId}/{w}` only to members of
  the celebration, with `Cache-Control: private, no-cache`.
- **Guests:** they see only public copies, through `PUBLIC_MEDIA_ORIGIN` (locally `/m/...`).

## Before turning uploads on (deployment prerequisites)

1. Counsel-approved reviewer procedure ⚖️, then a PO decision to lift #19.
2. Create two Blob stores, private and public. Set `STORAGE_DRIVER=vercel-blob`,
   `BLOB_PRIVATE_READ_WRITE_TOKEN`, `BLOB_PUBLIC_READ_WRITE_TOKEN` and `PUBLIC_MEDIA_ORIGIN`.
3. Run the S3 spike against the real provider. Check:
   - the client token rejects a different pathname, an overwrite, a disallowed type and more
     than 15 MB;
   - the completion callback arrives and its signature verifies;
   - `head` and `list` behave as the adapter expects;
   - the browser's `connect-src` origins (`https://vercel.com`, `https://*.blob.vercel-storage.com`)
     are correct.
4. Device tests: HEIC on iPhone Safari; large photos on an entry-level Android.
