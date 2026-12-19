// Photos (L). Off unless PHOTO_UPLOADS_ENABLED=true: PO decision #19 keeps uploads disabled until a
// reviewer procedure exists for the beta. The pipeline is built and tested so that enabling it is a
// configuration change. Public copies are made only when an admin approves a version that uses the
// photo (D52), under unguessable keys.
import "server-only";
import crypto from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { db } from "../../lib/db.ts";
import { env } from "../../lib/env.ts";
import { AppError, invalid } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit } from "../../lib/audit.ts";
import { logWarn } from "../../lib/logger.ts";
import { sha256Hex } from "../../lib/crypto.ts";
import { enforce, POLICIES } from "../../lib/rate-limit.ts";
import { requireRole } from "../auth/access.ts";
import { store } from "./storage.ts";
import type { LocalizedText } from "../content/locales.ts";

export type Width = (typeof LIMITS.variantWidths)[number];
type Variants = Partial<Record<`${Width}` | "master", string>>;

export const uploadsEnabled = () => env().PHOTO_UPLOADS_ENABLED;
function assertEnabled() { if (!uploadsEnabled()) throw new AppError("DISABLED", "Photo uploads are turned off during the closed beta."); }

const ACCEPTED = new Set(["jpeg", "png", "webp"]);
// Declared types the browser may send when initiating. Advisory only: the bytes decide (sniff()).
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Magic-byte signature check (D41): JPEG, PNG or WebP, judged by content, never by name or MIME. */
export function sniff(b: Buffer): "jpeg" | "png" | "webp" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

// Decodes and re-encodes; returns a failure code for anything that is not a safe image.
export async function processImage(raw: Buffer): Promise<{ master: Buffer; variants: Record<Width, Buffer>; width: number; height: number } | { error: string }> {
  const signature = sniff(raw);
  if (!signature) return { error: "UNSUPPORTED_TYPE" };
  let meta: Metadata;
  try { meta = await sharp(raw, { limitInputPixels: LIMITS.uploadMaxPixels, failOn: "error" }).metadata(); }
  catch { return { error: "UNREADABLE" }; }
  if (!meta.format || !ACCEPTED.has(meta.format) || meta.format !== signature) return { error: "UNSUPPORTED_TYPE" };
  if ((meta.pages ?? 1) > 1) return { error: "ANIMATED" };
  if (!meta.width || !meta.height || meta.width > LIMITS.uploadMaxSide || meta.height > LIMITS.uploadMaxSide) return { error: "TOO_LARGE_DIMENSIONS" };
  if (meta.width * meta.height > LIMITS.uploadMaxPixels) return { error: "TOO_MANY_PIXELS" };
  try {
    const base = () => sharp(raw, { limitInputPixels: LIMITS.uploadMaxPixels, failOn: "error" }).rotate().toColourspace("srgb");
    // No .withMetadata()/.keepMetadata(): sharp writes no EXIF, XMP, IPTC or GPS to the outputs.
    const master = await base().resize({ width: LIMITS.masterMaxSide, height: LIMITS.masterMaxSide, fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
    const variants = {} as Record<Width, Buffer>;
    for (const w of LIMITS.variantWidths) variants[w] = await base().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    return { master: master.data, variants, width: master.info.width, height: master.info.height };
  } catch {
    return { error: "PROCESSING_FAILED" };
  }
}

// ---- Upload workflow (MEDIA-AND-EXPORT-ARCHITECTURE §3; docs/MEDIA-STORAGE-LIFECYCLE.md) --------
//   1. initiateUpload: the server checks the feature flag, role, declared size and type, the photo
//      count and the shared upload rate limit, then creates MediaAsset(UPLOADING) with a random,
//      server-chosen raw key. The file name is never used.
//   2. The browser sends the bytes straight to the private store: Vercel Blob with a client token
//      scoped to exactly that key (authorizeBlobUpload), or the local receiver in development.
//      Neither can overwrite an existing object.
//   3. completeUpload (client) or the Blob completion callback or the sweeper: verify the object
//      exists and its size, then finalizeUpload decodes, validates, strips metadata, writes WebP
//      variants and deletes the raw object. Every step is idempotent.

const RAW_PREFIX = "raw/";
export const rawKeyFor = (celebrationId: string, assetId: string) => `${RAW_PREFIX}${celebrationId}/${assetId}-${crypto.randomBytes(16).toString("hex")}`;
const RAW_KEY = /^raw\/[0-9a-f-]{36}\/[0-9a-f-]{36}-[0-9a-f]{32}$/;

export type UploadTicket = { assetId: string; uploadKey: string; mode: "local" | "blob"; uploadUrl: string | null; maxBytes: number; contentTypes: readonly string[] };

export async function initiateUpload(userId: string, celebrationId: string, declared: { size: number; type: string }): Promise<UploadTicket> {
  assertEnabled();
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  const size = Number(declared?.size);
  if (!Number.isInteger(size) || size <= 0) throw invalid("The file is empty.");
  if (size > LIMITS.uploadMaxBytes) throw new AppError("UPLOAD_REJECTED", "Photos can be up to 15 MB.");
  if (!(ACCEPTED_TYPES as readonly string[]).includes(String(declared?.type))) throw new AppError("UPLOAD_REJECTED", "Use a JPEG, PNG or WebP photo.");
  await enforce(POLICIES.uploadUser, userId, "Too many uploads in the last hour. Please try again later.");
  const asset = await db().$transaction(async (tx) => {
    // Serialise initiations per celebration so concurrent requests cannot exceed the photo count.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`media:${celebrationId}`}))`;
    const count = await tx.mediaAsset.count({ where: { celebrationId, removedAt: null, status: { notIn: ["FAILED", "REJECTED"] } } });
    if (count >= LIMITS.photosPerCelebration) throw new AppError("RATE_LIMITED", `You can add up to ${LIMITS.photosPerCelebration} photos.`);
    const a = await tx.mediaAsset.create({ data: { celebrationId, status: "UPLOADING", bytes: size } });
    return tx.mediaAsset.update({ where: { id: a.id }, data: { uploadKey: rawKeyFor(celebrationId, a.id) } });
  });
  const blob = env().STORAGE_DRIVER === "vercel-blob";
  return { assetId: asset.id, uploadKey: asset.uploadKey!, mode: blob ? "blob" : "local", uploadUrl: blob ? null : `/api/media/upload/${asset.id}`, maxBytes: LIMITS.uploadMaxBytes, contentTypes: ACCEPTED_TYPES };
}

async function uploadingAsset(userId: string, assetId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(String(assetId))) throw new AppError("NOT_FOUND", "Not found");
  const a = await db().mediaAsset.findUnique({ where: { id: assetId } });
  if (!a || a.removedAt) throw new AppError("NOT_FOUND", "Not found");
  await requireRole(userId, a.celebrationId, ["OWNER", "EDITOR"]);
  return a;
}

/**
 * Policy for a Vercel Blob client token (handleUpload's onBeforeGenerateToken). The token is scoped
 * to the one raw key the server issued for an UPLOADING asset the user can edit; it expires in 10
 * minutes, cannot overwrite, and the provider enforces the type list and the 15 MB maximum.
 */
export async function authorizeBlobUpload(userId: string, pathname: string, clientPayload: string | null) {
  assertEnabled();
  const a = await uploadingAsset(userId, String(clientPayload ?? ""));
  if (a.status !== "UPLOADING" || !a.uploadKey || pathname !== a.uploadKey || !RAW_KEY.test(pathname)) throw new AppError("FORBIDDEN", "This upload is not allowed.");
  return {
    allowedContentTypes: [...ACCEPTED_TYPES],
    maximumSizeInBytes: LIMITS.uploadMaxBytes,
    validUntil: Date.now() + 10 * 60_000,
    addRandomSuffix: false,
    allowOverwrite: false,
    cacheControlMaxAge: 0,
    ttlDays: 1, // provider-side expiry for raw objects, in case the sweeper misses one
    tokenPayload: JSON.stringify({ assetId: a.id }),
  };
}

/** Blob completion callback (signature verified by handleUpload). Idempotent. */
export async function blobUploadCompleted(pathname: string, tokenPayload: string | null | undefined) {
  let assetId = "";
  try { assetId = String((JSON.parse(tokenPayload ?? "{}") as { assetId?: unknown }).assetId ?? ""); } catch { return; }
  const a = await db().mediaAsset.findUnique({ where: { id: assetId } });
  if (!a || a.uploadKey !== pathname) return;
  await markUploaded(assetId);
  await finalizeUpload(assetId);
}

async function markUploaded(assetId: string) {
  await db().mediaAsset.updateMany({ where: { id: assetId, status: "UPLOADING" }, data: { status: "UPLOADED" } });
}

/** Local/test receiver: the bytes go to the issued raw key only, never overwriting. */
export async function receiveLocalUpload(userId: string, assetId: string, body: Buffer) {
  assertEnabled();
  if (env().STORAGE_DRIVER !== "local") throw new AppError("NOT_FOUND", "Not found");
  const a = await uploadingAsset(userId, assetId);
  if (a.status !== "UPLOADING" || !a.uploadKey) throw new AppError("CONFLICT", "This upload has already been received.");
  if (body.length === 0) throw invalid("The file is empty.");
  if (body.length > LIMITS.uploadMaxBytes) throw new AppError("UPLOAD_REJECTED", "Photos can be up to 15 MB.");
  if (!(await store("private").create(a.uploadKey, body, "application/octet-stream"))) throw new AppError("CONFLICT", "This upload has already been received.");
  await markUploaded(assetId);
}

/** Called by the browser after its upload finished. Verifies the object, then processes it. */
export async function completeUpload(userId: string, assetId: string) {
  const a = await uploadingAsset(userId, assetId);
  if (a.status === "UPLOADING") {
    const info = a.uploadKey ? await store("private").head(a.uploadKey) : null;
    if (!info) throw new AppError("PRECONDITION", "The upload has not arrived yet. Please try again.");
    await markUploaded(assetId);
  }
  return finalizeUpload(assetId);
}

/** Convenience for tests and scripts: the whole local flow in one call. */
export async function uploadPhoto(userId: string, celebrationId: string, raw: Buffer) {
  const t = await initiateUpload(userId, celebrationId, { size: raw.length, type: "image/jpeg" });
  await receiveLocalUpload(userId, t.assetId, raw);
  return completeUpload(userId, t.assetId);
}

const reject = async (assetId: string, rawKey: string, code: string) => {
  await store("private").del([rawKey]);
  logWarn("media.rejected", { code });
  return db().mediaAsset.update({ where: { id: assetId }, data: { status: "REJECTED", failureCode: code, uploadKey: null } });
};

// Idempotent: run by completeUpload, the Blob callback and the sweeper (rows stuck in UPLOADED).
export async function finalizeUpload(assetId: string) {
  const a = await db().mediaAsset.findUniqueOrThrow({ where: { id: assetId } });
  if (a.status !== "UPLOADED" || !a.uploadKey) return a;
  const priv = store("private");
  const raw = await priv.get(a.uploadKey);
  if (!raw) return db().mediaAsset.update({ where: { id: assetId }, data: { status: "FAILED", failureCode: "UPLOAD_MISSING" } });
  if (raw.body.length > LIMITS.uploadMaxBytes) return reject(assetId, a.uploadKey, "TOO_LARGE");
  const sha256 = sha256Hex(raw.body);
  const dup = await db().mediaAsset.findFirst({ where: { celebrationId: a.celebrationId, sha256, status: "READY", removedAt: null, id: { not: a.id } }, select: { id: true } });
  if (dup) return reject(assetId, a.uploadKey, "DUPLICATE");
  const out = await processImage(raw.body);
  if ("error" in out) return reject(assetId, a.uploadKey, out.error);
  const prefix = `media/${a.celebrationId}/${a.id}`;
  const variants: Variants = { master: `${prefix}/master.webp` };
  await priv.put(variants.master!, out.master, "image/webp");
  for (const w of LIMITS.variantWidths) { variants[`${w}`] = `${prefix}/${w}.webp`; await priv.put(variants[`${w}`]!, out.variants[w], "image/webp"); }
  await priv.del([a.uploadKey]);
  return db().mediaAsset.update({ where: { id: assetId }, data: { status: "READY", sha256, bytes: raw.body.length, variants, masterKey: variants.master, width: out.width, height: out.height, uploadKey: null, focalPoint: a.focalPoint ?? { x: 0.5, y: 0.5 }, galleryOrder: a.galleryOrder ?? (await nextGalleryOrder(a.celebrationId)) } });
}

async function nextGalleryOrder(celebrationId: string) {
  const m = await db().mediaAsset.aggregate({ where: { celebrationId, removedAt: null }, _max: { galleryOrder: true } });
  return (m._max.galleryOrder ?? 0) + 1;
}

async function ownAsset(userId: string, assetId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(assetId)) throw new AppError("NOT_FOUND", "Not found");
  const a = await db().mediaAsset.findUnique({ where: { id: assetId } });
  if (!a || a.removedAt) throw new AppError("NOT_FOUND", "Not found");
  await requireRole(userId, a.celebrationId, ["OWNER", "EDITOR"]);
  return a;
}

export async function setPhotoMeta(userId: string, assetId: string, meta: { focal: { x: number; y: number }; alt: LocalizedText | null }) {
  const a = await ownAsset(userId, assetId);
  const c = await db().celebration.findUniqueOrThrow({ where: { id: a.celebrationId }, select: { contentLocales: true } });
  for (const k of Object.keys(meta.alt ?? {})) if (!c.contentLocales.includes(k as never)) throw invalid("Text in a language this celebration does not use");
  await db().mediaAsset.update({ where: { id: assetId }, data: { focalPoint: meta.focal, alt: meta.alt ?? undefined } });
}

export async function setCover(userId: string, assetId: string | null, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  await db().$transaction(async (tx) => {
    await tx.mediaAsset.updateMany({ where: { celebrationId, isCover: true }, data: { isCover: false } });
    if (assetId) {
      const r = await tx.mediaAsset.updateMany({ where: { id: assetId, celebrationId, removedAt: null, status: "READY" }, data: { isCover: true } });
      if (r.count !== 1) throw new AppError("NOT_FOUND", "Not found");
    }
  });
}

export async function reorderGallery(userId: string, celebrationId: string, orderedIds: string[]) {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  const own = await db().mediaAsset.findMany({ where: { celebrationId, removedAt: null }, select: { id: true } });
  const ids = new Set(own.map((o) => o.id));
  if (orderedIds.some((i) => !ids.has(i)) || new Set(orderedIds).size !== orderedIds.length) throw invalid("Unknown photo");
  await db().$transaction(orderedIds.map((id, i) => db().mediaAsset.update({ where: { id }, data: { galleryOrder: i + 1 } })));
}

// Removing hides the photo from the draft at once. Files are purged by the purge job once no
// retained version references the asset (DATABASE-DESIGN §4).
export async function removePhoto(userId: string, assetId: string) {
  const a = await ownAsset(userId, assetId);
  await db().$transaction(async (tx) => {
    await tx.person.updateMany({ where: { photoId: assetId }, data: { photoId: null } });
    await tx.mediaAsset.update({ where: { id: assetId }, data: { removedAt: new Date(), isCover: false, galleryOrder: null } });
    await audit({ type: "USER", id: userId }, { action: "media.remove", targetType: "MediaAsset", targetId: assetId }, tx);
  });
  return a.celebrationId;
}

export async function listPhotos(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  return db().mediaAsset.findMany({ where: { celebrationId, removedAt: null }, orderBy: [{ galleryOrder: "asc" }, { createdAt: "asc" }], select: { id: true, status: true, failureCode: true, width: true, height: true, isCover: true, galleryOrder: true, focalPoint: true, alt: true } });
}

// Private variant bytes for the builder, preview and renderer.
export async function readVariant(assetId: string, width: Width | "master") {
  const a = await db().mediaAsset.findUnique({ where: { id: assetId }, select: { variants: true, status: true } });
  const key = a?.status === "READY" ? (a.variants as Variants | null)?.[width === "master" ? "master" : (`${width}` as `${Width}`)] : undefined;
  return key ? store("private").get(key) : null;
}

export async function readVariantForUser(userId: string, assetId: string, width: Width) {
  if (!/^[0-9a-f-]{36}$/i.test(assetId)) throw new AppError("NOT_FOUND", "Not found");
  const a = await db().mediaAsset.findUnique({ where: { id: assetId }, select: { celebrationId: true } });
  if (!a) throw new AppError("NOT_FOUND", "Not found");
  await requireRole(userId, a.celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  return readVariant(assetId, width);
}

// ---- Public copies (on approval) ----------------------------------------------------------------

export async function publishMediaCopies(assetIds: string[]) {
  const pub = store("public");
  for (const id of assetIds) {
    const a = await db().mediaAsset.findUniqueOrThrow({ where: { id } });
    if (a.status !== "READY") throw new AppError("PRECONDITION", "A photo in this version is not available.");
    if (a.publicVariants) continue;
    const token = crypto.randomBytes(16).toString("hex");
    const out: Variants = {};
    for (const w of LIMITS.variantWidths) {
      const src = await readVariant(id, w);
      if (!src) throw new AppError("PRECONDITION", "A photo file is missing.");
      const key = `p/${token}/${w}.webp`;
      await pub.put(key, src.body, "image/webp", 31536000);
      out[`${w}`] = key;
    }
    await db().mediaAsset.update({ where: { id }, data: { publicVariants: out } });
  }
}

export async function withdrawMediaCopies(assetIds: string[], opts: { exceptLiveVersions?: boolean } = { exceptLiveVersions: true }) {
  const pub = store("public");
  for (const id of assetIds) {
    if (opts.exceptLiveVersions) {
      const stillLive = await db().invitationVersion.count({ where: { mediaAssetIds: { has: id }, liveFor: { is: { status: "PUBLISHED" } } } });
      if (stillLive > 0) continue;
    }
    const a = await db().mediaAsset.findUnique({ where: { id }, select: { publicVariants: true } });
    const keys = Object.values((a?.publicVariants as Variants | null) ?? {}).filter(Boolean) as string[];
    await pub.del(keys);
    await db().$executeRaw`UPDATE "MediaAsset" SET "publicVariants" = NULL WHERE id = ${id}::uuid`;
  }
}

export function publicVariantUrl(publicVariants: unknown, width: Width) {
  const key = (publicVariants as Variants | null)?.[`${width}`];
  return key ? store("public").publicUrl(key) : null;
}
