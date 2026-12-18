// Photos (L). Off unless PHOTO_UPLOADS_ENABLED=true: PO decision #19 keeps uploads disabled until a
// reviewer procedure exists for the beta. Pipeline: raw upload (private store) -> decode with sharp
// under pixel and side limits, EXIF orientation applied, ALL metadata stripped (GPS included) ->
// WebP master and 480/960/1600 variants (private) -> raw upload deleted. Public copies are made only
// when an admin approves a version that uses the photo (D52), under unguessable keys.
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
import { requireRole } from "../auth/access.ts";
import { store } from "./storage.ts";
import type { LocalizedText } from "../content/locales.ts";

export type Width = (typeof LIMITS.variantWidths)[number];
type Variants = Partial<Record<`${Width}` | "master", string>>;

export const uploadsEnabled = () => env().PHOTO_UPLOADS_ENABLED;
function assertEnabled() { if (!uploadsEnabled()) throw new AppError("DISABLED", "Photo uploads are turned off during the closed beta."); }

const ACCEPTED = new Set(["jpeg", "png", "webp"]);

// Decodes and re-encodes; returns null with a failure code for anything that is not a safe image.
export async function processImage(raw: Buffer): Promise<{ master: Buffer; variants: Record<Width, Buffer>; width: number; height: number } | { error: string }> {
  let meta: Metadata;
  try { meta = await sharp(raw, { limitInputPixels: LIMITS.uploadMaxPixels, failOn: "error" }).metadata(); }
  catch { return { error: "UNREADABLE" }; }
  if (!meta.format || !ACCEPTED.has(meta.format)) return { error: "UNSUPPORTED_TYPE" };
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

export async function uploadPhoto(userId: string, celebrationId: string, raw: Buffer) {
  assertEnabled();
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  if (raw.length === 0) throw invalid("The file is empty.");
  if (raw.length > LIMITS.uploadMaxBytes) throw new AppError("UPLOAD_REJECTED", "Photos can be up to 15 MB.");
  const [count, recent] = await Promise.all([
    db().mediaAsset.count({ where: { celebrationId, removedAt: null, status: { notIn: ["FAILED", "REJECTED"] } } }),
    db().mediaAsset.count({ where: { celebration: { memberships: { some: { userId } } }, createdAt: { gt: new Date(Date.now() - 3600_000) } } }),
  ]);
  if (count >= LIMITS.photosPerCelebration) throw new AppError("RATE_LIMITED", `You can add up to ${LIMITS.photosPerCelebration} photos.`);
  if (recent >= LIMITS.uploadsPerUserPerHour) throw new AppError("RATE_LIMITED", "Too many uploads in the last hour. Please try again later.");

  const asset = await db().mediaAsset.create({ data: { celebrationId, status: "UPLOADING", bytes: raw.length } });
  const uploadKey = `uploads/${celebrationId}/${asset.id}.bin`;
  const priv = store("private");
  await priv.put(uploadKey, raw, "application/octet-stream");
  await db().mediaAsset.update({ where: { id: asset.id }, data: { status: "UPLOADED", uploadKey, sha256: sha256Hex(raw) } });
  return finalizeUpload(asset.id);
}

// Idempotent: also run by the sweeper for rows stuck in UPLOADED.
export async function finalizeUpload(assetId: string) {
  const a = await db().mediaAsset.findUniqueOrThrow({ where: { id: assetId } });
  if (a.status !== "UPLOADED" || !a.uploadKey) return a;
  const priv = store("private");
  const raw = await priv.get(a.uploadKey);
  if (!raw) return db().mediaAsset.update({ where: { id: assetId }, data: { status: "FAILED", failureCode: "UPLOAD_MISSING" } });
  const out = await processImage(raw.body);
  if ("error" in out) {
    await priv.del([a.uploadKey]);
    logWarn("media.rejected", { code: out.error });
    return db().mediaAsset.update({ where: { id: assetId }, data: { status: "REJECTED", failureCode: out.error, uploadKey: null } });
  }
  const prefix = `media/${a.celebrationId}/${a.id}`;
  const variants: Variants = { master: `${prefix}/master.webp` };
  await priv.put(variants.master!, out.master, "image/webp");
  for (const w of LIMITS.variantWidths) { variants[`${w}`] = `${prefix}/${w}.webp`; await priv.put(variants[`${w}`]!, out.variants[w], "image/webp"); }
  await priv.del([a.uploadKey]);
  return db().mediaAsset.update({ where: { id: assetId }, data: { status: "READY", variants, masterKey: variants.master, width: out.width, height: out.height, uploadKey: null, focalPoint: a.focalPoint ?? { x: 0.5, y: 0.5 }, galleryOrder: a.galleryOrder ?? (await nextGalleryOrder(a.celebrationId)) } });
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
