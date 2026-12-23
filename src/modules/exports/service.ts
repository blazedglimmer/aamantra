// Exports (H, I, J). Two kinds (D39):
//   draft     -> from the current editable content, NO QR (no share URL exists yet), streamed to the
//                user and never stored; audited and rate-limited.
//   published -> from the live approved version, with the QR of the share URL, stored once per
//                (version, kind, locale, rendererVersion) in the private store.
// P3 (A4/A5 page size within ±0.1 pt) currently FAILS on the Chromium print path: the PDFs carry
// Chromium's rounded page box. This is reported by `npm run test:pdf`; it is not hidden or patched here.
import "server-only";
import sharp from "sharp";
import { db } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { audit } from "../../lib/audit.ts";
import { captureError } from "../../lib/observability.ts";
import { invalidate, tags } from "../../lib/cache-tags.ts";
import { enforce, POLICIES } from "../../lib/rate-limit.ts";
import { requireRole } from "../auth/access.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { assembleIdoc, keepPhotos, RENDERER_VERSION, type IDoc } from "../rendering/idoc.ts";
import { printShell } from "../rendering/shells.ts";
import { render, fontDataUri, type Preset } from "../rendering/renderer.ts";
import { qrPixels, qrSvg } from "../rendering/qr.ts";
import type { Locale } from "../content/locales.ts";
import { readVariant } from "../media/service.ts";
import { store } from "../media/storage.ts";
import { recordStat, shareUrlFor } from "../publishing/service.ts";
import { syncPublicFiles } from "../publishing/lifecycle.ts";

import type { ExportKind } from "./kinds.ts";
export { EXPORT_KINDS, EXPORT_LABEL, type ExportKind } from "./kinds.ts";
const PRESET: Record<ExportKind, Preset> = { PDF_A5: "a5", PDF_A4: "a4", PNG_STORY: "story", PNG_PORTRAIT: "portrait", OG: "og" };
const EXT: Record<Preset, { ext: string; type: string }> = { a5: { ext: "pdf", type: "application/pdf" }, a4: { ext: "pdf", type: "application/pdf" }, story: { ext: "png", type: "image/png" }, portrait: { ext: "png", type: "image/png" }, og: { ext: "jpg", type: "image/jpeg" } };

const getAsset = async (id: string) => {
  // The print shell asks for "<assetId>/<width>"; serve private variants only.
  const [assetId, w] = id.split("/");
  const width = Number(w) as 480 | 960 | 1600;
  if (![480, 960, 1600].includes(width)) return null;
  const v = await readVariant(assetId, width);
  return v ? { body: v.body, contentType: v.contentType } : null;
};

async function renderIdoc(full: IDoc, kind: ExportKind, locale: Locale) {
  const preset = PRESET[kind];
  // A photo held by moderation is left out of every file made from now on, like on the guest page.
  const ready = new Set(full.mediaAssetIds.length ? (await db().mediaAsset.findMany({ where: { id: { in: full.mediaAssetIds }, status: "READY" }, select: { id: true } })).map((m) => m.id) : []);
  const idoc = keepPhotos(full, (id) => ready.has(id));
  const html = printShell({ idoc, locale, surface: preset, fontSrc: fontDataUri });
  return render(html, preset, { getAsset });
}

// Shared, atomic render limits (draft and published downloads together): per person and per celebration.
async function rateLimit(userId: string, celebrationId: string) {
  const msg = "A lot of files were made in the last hour. Please try again later.";
  await enforce(POLICIES.renderUser, userId, msg);
  await enforce(POLICIES.renderCelebration, celebrationId, msg);
}

function fileName(base: string, kind: ExportKind, locale: Locale, draft: boolean) {
  const p = EXT[PRESET[kind]];
  return `${base}-${locale}-${PRESET[kind]}${draft ? "-draft" : ""}.${p.ext}`;
}

export async function draftExport(userId: string, celebrationId: string, kind: ExportKind, locale: Locale) {
  if (kind === "OG") throw new AppError("INVALID", "Unknown format");
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  await rateLimit(userId, celebrationId);
  const c = await loadCelebration(celebrationId);
  if (!c.contentLocales.includes(locale)) throw new AppError("INVALID", "This invitation does not use that language.");
  const idoc = assembleIdoc(toSource(c), { shareUrl: null }); // D39: no QR on drafts
  const body = await renderIdoc(idoc, kind, locale);
  await audit({ type: "USER", id: userId }, { action: "export.draft", targetType: "Celebration", targetId: celebrationId, meta: { kind, locale } });
  return { body, contentType: EXT[PRESET[kind]].type, filename: fileName("invitation", kind, locale, true) };
}

export async function liveVersion(celebrationId: string) {
  const inv = await db().invitation.findUnique({ where: { celebrationId }, include: { liveVersion: true, slugs: { where: { status: "ACTIVE" } } } });
  if (!inv?.liveVersion || inv.status === "TAKEN_DOWN" || inv.status === "DRAFT") throw new AppError("PRECONDITION", "Publish the invitation first.");
  const slug = inv.slugs[0]?.slug;
  const shareUrl = slug ? shareUrlFor(slug) : null;
  if (!shareUrl) throw new AppError("PRECONDITION", "The share address is not configured yet, so QR codes and published files cannot be made.");
  return { inv, version: inv.liveVersion, shareUrl, slug: slug! };
}

const artifactKey = (versionId: string, kind: ExportKind, locale: Locale) => ({ versionId_kind_locale_rendererVersion: { versionId, kind, locale, rendererVersion: RENDERER_VERSION } });

// INSERT ... ON CONFLICT DO NOTHING, then read: Prisma's upsert reads first here, so two people asking
// for a new file at the same moment would collide on the unique key.
async function artifactRow(versionId: string, kind: ExportKind, locale: Locale) {
  await db().exportArtifact.createMany({ data: [{ versionId, kind, locale, rendererVersion: RENDERER_VERSION }], skipDuplicates: true });
  return db().exportArtifact.findUniqueOrThrow({ where: artifactKey(versionId, kind, locale) });
}

/** A finished file from the private store, or null if it still has to be made. */
export async function storedExport(versionId: string, kind: ExportKind, locale: Locale, want: "exists"): Promise<true | null>;
export async function storedExport(versionId: string, kind: ExportKind, locale: Locale, want: "body"): Promise<Buffer | null>;
export async function storedExport(versionId: string, kind: ExportKind, locale: Locale, want: "exists" | "body") {
  const a = await db().exportArtifact.findUnique({ where: artifactKey(versionId, kind, locale), select: { status: true, storageKey: true } });
  if (a?.status !== "READY" || !a.storageKey) return null;
  if (want === "exists") return (await store("private").head(a.storageKey)) ? true : null;
  return (await store("private").get(a.storageKey))?.body ?? null;
}

const RENDER_CLAIM_MS = 2 * (LIMITS.exportTimeoutMs + 5000) + 10_000; // two attempts inside render(), plus storage
const RETRY_AFTER_FAILURES_MS = 60 * 60_000;

// One render per file, however many people ask at once: the first caller claims the row, the others wait
// for its result. A claim left behind by a crashed instance expires. After exportMaxAttempts failures
// the file is not tried again for an hour.
async function claimRender(id: string) {
  const now = Date.now();
  const r = await db().exportArtifact.updateMany({
    where: { id, OR: [
      { status: { in: ["PENDING", "FAILED"] }, attempts: { lt: LIMITS.exportMaxAttempts } },
      { status: { in: ["PENDING", "FAILED"] }, updatedAt: { lt: new Date(now - RETRY_AFTER_FAILURES_MS) } },
      { status: "RENDERING", updatedAt: { lt: new Date(now - RENDER_CLAIM_MS) } },
    ] },
    data: { status: "RENDERING" },
  });
  return r.count === 1;
}

export async function publishedExport(userId: string, celebrationId: string, kind: ExportKind, locale: Locale, opts: { count?: boolean } = {}) {
  if (kind === "OG") throw new AppError("INVALID", "Unknown format");
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  const { inv, version, shareUrl, slug } = await liveVersion(celebrationId);
  const idoc0 = version.idoc as unknown as IDoc;
  if (!idoc0.locales.includes(locale)) throw new AppError("INVALID", "This invitation does not use that language.");
  const { ext, type } = EXT[PRESET[kind]];
  const key = `exports/${version.id}/${kind.toLowerCase()}-${locale}-${RENDERER_VERSION}.${ext}`;
  let body = await storedExport(version.id, kind, locale, "body");
  if (!body) {
    await rateLimit(userId, celebrationId);
    const art = await artifactRow(version.id, kind, locale);
    // Marked ready but the file is gone from storage: make it again.
    if (art.status === "READY") await db().exportArtifact.updateMany({ where: { id: art.id, status: "READY", updatedAt: art.updatedAt }, data: { status: "PENDING", attempts: 0 } });
    for (const deadline = Date.now() + RENDER_CLAIM_MS; !body;) {
      if (await claimRender(art.id)) {
        try {
          body = await renderIdoc({ ...idoc0, shareUrl }, kind, locale);
          await store("private").put(key, body, type);
        } catch (e) {
          await db().exportArtifact.updateMany({ where: { id: art.id }, data: { status: "FAILED", attempts: { increment: 1 }, error: "RENDER_FAILED" } });
          throw e;
        }
        // attempts counts failures since the last success. No row left: the content was purged or a photo
        // was put on hold meanwhile, so the stored copy goes too.
        const saved = await db().exportArtifact.updateMany({ where: { id: art.id, status: "RENDERING" }, data: { status: "READY", storageKey: key, bytes: body.length, attempts: 0, error: null, expiresAt: new Date(Date.now() + LIMITS.downloadExportTtlDays * 864e5) } });
        if (!saved.count) { await store("private").del([key]); throw new AppError("CONFLICT", "This invitation has just changed. Please try again."); }
        await audit({ type: "USER", id: userId }, { action: "export.published", targetType: "Invitation", targetId: inv.id, meta: { kind, locale } });
        break;
      }
      const now = await db().exportArtifact.findUnique({ where: { id: art.id }, select: { status: true, attempts: true } });
      if (!now) throw new AppError("CONFLICT", "This invitation has just changed. Please try again.");
      if (now.status === "READY") body = await storedExport(version.id, kind, locale, "body");
      else if (now.status === "FAILED" && now.attempts >= LIMITS.exportMaxAttempts) throw new AppError("RENDER_FAILED", "This file could not be made after several tries. Please try again in an hour.");
      if (!body) {
        if (Date.now() > deadline) throw new AppError("RENDER_FAILED", "The file is taking too long. Please try again.");
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
  if (opts.count !== false) await recordStat(inv.id, "downloads").catch(() => {});
  return { body, contentType: type, filename: fileName(slug, kind, locale, false) };
}

/** After a photo is held: files that show it are removed, so they are made again without it. */
export async function dropExportsWithPhoto(celebrationId: string, assetId: string) {
  const rows = await db().exportArtifact.findMany({ where: { version: { invitation: { celebrationId }, mediaAssetIds: { has: assetId } } }, select: { id: true, kind: true, storageKey: true } });
  for (const a of rows) if (a.storageKey) await store(a.kind === "OG" ? "public" : "private").del([a.storageKey]);
  await db().$transaction([
    db().exportArtifact.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } }),
    db().invitation.updateMany({ where: { celebrationId, ogStatus: { not: null } }, data: { ogStatus: null } }), // settlePublicState asks for a new preview
  ]);
}

export async function qrDownload(userId: string, celebrationId: string, format: "svg" | "png") {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  const { shareUrl, slug } = await liveVersion(celebrationId);
  if (format === "svg") return { body: Buffer.from(qrSvg(shareUrl)), contentType: "image/svg+xml", filename: `${slug}-qr.svg` };
  const { width, height, pixels } = qrPixels(shareUrl, 16);
  const body = await sharp(Buffer.from(pixels), { raw: { width, height, channels: 1 } }).png({ compressionLevel: 9 }).toBuffer();
  return { body, contentType: "image/png", filename: `${slug}-qr.png` };
}

// Link-preview image (WhatsApp/OG), rendered after approval into the PUBLIC store. On failure the
// approval stands (a static fallback applies) and the sweeper retries, up to OG_MAX_ATTEMPTS.
export const OG_MAX_ATTEMPTS = 5;
export async function renderOg(invitationId: string) {
  const inv = await db().invitation.findUnique({ where: { id: invitationId }, include: { liveVersion: true } });
  if (!inv?.liveVersion || inv.status !== "PUBLISHED") return;
  const idoc = inv.liveVersion.idoc as unknown as IDoc;
  const locale = idoc.primaryLocale;
  const art = await artifactRow(inv.liveVersion.id, "OG", locale);
  try {
    if (art.status !== "READY") {
      const body = await renderIdoc(idoc, "OG", locale);
      const key = `og/${inv.liveVersion.id}-${locale}.jpg`;
      await store("public").put(key, body, "image/jpeg", LIMITS.publicMediaMaxAgeSec);
      const saved = await db().exportArtifact.updateMany({ where: { id: art.id }, data: { status: "READY", storageKey: key, bytes: body.length, attempts: { increment: 1 }, error: null } });
      if (!saved.count) { await store("public").del([key]); return; } // taken offline while rendering: leave nothing behind
    }
    await db().invitation.update({ where: { id: invitationId }, data: { ogStatus: "READY" } });
    await syncPublicFiles(inv.celebrationId); // removes it again if the page went offline meanwhile
    await invalidate(tags.invitation(invitationId)); // the page's preview tag now points at the image
  } catch (e) {
    captureError(e, { area: "render", op: "og", attempt: art.attempts + 1 });
    // updateMany: the row is gone if the page went offline while the image was being made.
    await db().exportArtifact.updateMany({ where: { id: art.id }, data: { status: "FAILED", attempts: { increment: 1 }, error: "RENDER_FAILED" } });
    await db().invitation.updateMany({ where: { id: invitationId, status: "PUBLISHED" }, data: { ogStatus: "FAILED" } });
  }
}

export async function ogImageUrl(versionId: string, locale: Locale) {
  const a = await db().exportArtifact.findUnique({ where: { versionId_kind_locale_rendererVersion: { versionId, kind: "OG", locale, rendererVersion: RENDERER_VERSION } }, select: { status: true, storageKey: true } });
  return a?.status === "READY" && a.storageKey ? store("public").publicUrl(a.storageKey) : null;
}
