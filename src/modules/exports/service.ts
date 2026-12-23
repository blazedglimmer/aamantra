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
import { zipStore } from "../../lib/zip.ts";
import { enforce, POLICIES } from "../../lib/rate-limit.ts";
import { requireRole } from "../auth/access.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { assembleIdoc, RENDERER_VERSION, type IDoc } from "../rendering/idoc.ts";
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

async function renderIdoc(idoc: IDoc, kind: ExportKind, locale: Locale) {
  const preset = PRESET[kind];
  const html = printShell({ idoc, locale, surface: preset, fontSrc: fontDataUri });
  return render(html, preset, { getAsset });
}

// Shared, atomic per-user render limit (draft and published downloads together).
const rateLimit = (userId: string) => enforce(POLICIES.renderUser, userId, "You have made a lot of downloads in the last hour. Please try again later.");

function fileName(base: string, kind: ExportKind, locale: Locale, draft: boolean) {
  const p = EXT[PRESET[kind]];
  return `${base}-${locale}-${PRESET[kind]}${draft ? "-draft" : ""}.${p.ext}`;
}

export async function draftExport(userId: string, celebrationId: string, kind: ExportKind, locale: Locale) {
  if (kind === "OG") throw new AppError("INVALID", "Unknown format");
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  await rateLimit(userId);
  const c = await loadCelebration(celebrationId);
  if (!c.contentLocales.includes(locale)) throw new AppError("INVALID", "This invitation does not use that language.");
  const idoc = assembleIdoc(toSource(c), { shareUrl: null }); // D39: no QR on drafts
  const body = await renderIdoc(idoc, kind, locale);
  await audit({ type: "USER", id: userId }, { action: "export.draft", targetType: "Celebration", targetId: celebrationId, meta: { kind, locale } });
  return { body, contentType: EXT[PRESET[kind]].type, filename: fileName("invitation", kind, locale, true) };
}

async function liveVersion(celebrationId: string) {
  const inv = await db().invitation.findUnique({ where: { celebrationId }, include: { liveVersion: true, slugs: { where: { status: "ACTIVE" } } } });
  if (!inv?.liveVersion || inv.status === "TAKEN_DOWN" || inv.status === "DRAFT") throw new AppError("PRECONDITION", "Publish the invitation first.");
  const slug = inv.slugs[0]?.slug;
  const shareUrl = slug ? shareUrlFor(slug) : null;
  if (!shareUrl) throw new AppError("PRECONDITION", "The share address is not configured yet, so QR codes and published files cannot be made.");
  return { inv, version: inv.liveVersion, shareUrl, slug: slug! };
}

export async function publishedExport(userId: string, celebrationId: string, kind: ExportKind, locale: Locale) {
  if (kind === "OG") throw new AppError("INVALID", "Unknown format");
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR", "VIEWER"]);
  const { inv, version, shareUrl, slug } = await liveVersion(celebrationId);
  const idoc0 = version.idoc as unknown as IDoc;
  if (!idoc0.locales.includes(locale)) throw new AppError("INVALID", "This invitation does not use that language.");
  const key = `exports/${version.id}/${kind.toLowerCase()}-${locale}-${RENDERER_VERSION}.${EXT[PRESET[kind]].ext}`;
  const art = await db().exportArtifact.upsert({
    where: { versionId_kind_locale_rendererVersion: { versionId: version.id, kind, locale, rendererVersion: RENDERER_VERSION } },
    create: { versionId: version.id, kind, locale, rendererVersion: RENDERER_VERSION },
    update: {},
  });
  let body: Buffer | null = null;
  if (art.status === "READY" && art.storageKey) body = (await store("private").get(art.storageKey))?.body ?? null;
  if (!body) {
    await rateLimit(userId);
    try {
      body = await renderIdoc({ ...idoc0, shareUrl }, kind, locale);
    } catch (e) {
      await db().exportArtifact.update({ where: { id: art.id }, data: { status: "FAILED", attempts: { increment: 1 }, error: "RENDER_FAILED" } });
      throw e;
    }
    await store("private").put(key, body, EXT[PRESET[kind]].type);
    await db().exportArtifact.update({ where: { id: art.id }, data: { status: "READY", storageKey: key, bytes: body.length, attempts: { increment: 1 }, error: null, expiresAt: new Date(Date.now() + LIMITS.downloadExportTtlDays * 864e5) } });
    await audit({ type: "USER", id: userId }, { action: "export.published", targetType: "Invitation", targetId: inv.id, meta: { kind, locale } });
  }
  await recordStat(inv.id, "downloads").catch(() => {});
  return { body, contentType: EXT[PRESET[kind]].type, filename: fileName(slug, kind, locale, false) };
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
  const art = await db().exportArtifact.upsert({
    where: { versionId_kind_locale_rendererVersion: { versionId: inv.liveVersion.id, kind: "OG", locale, rendererVersion: RENDERER_VERSION } },
    create: { versionId: inv.liveVersion.id, kind: "OG", locale, rendererVersion: RENDERER_VERSION }, update: {},
  });
  try {
    if (art.status !== "READY") {
      const body = await renderIdoc(idoc, "OG", locale);
      const key = `og/${inv.liveVersion.id}-${locale}.jpg`;
      await store("public").put(key, body, "image/jpeg", LIMITS.publicMediaMaxAgeSec);
      await db().exportArtifact.update({ where: { id: art.id }, data: { status: "READY", storageKey: key, bytes: body.length, attempts: { increment: 1 }, error: null } });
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

// Keepsake archive: every published file in every language, plus both QR formats.
export async function archiveZip(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER"]);
  const { version, slug } = await liveVersion(celebrationId);
  const idoc = version.idoc as unknown as IDoc;
  const entries: { name: string; data: Buffer }[] = [];
  for (const l of idoc.locales) for (const k of ["PDF_A5", "PDF_A4", "PNG_STORY"] as const) {
    const f = await publishedExport(userId, celebrationId, k, l);
    entries.push({ name: f.filename, data: f.body });
  }
  for (const f of ["svg", "png"] as const) { const q = await qrDownload(userId, celebrationId, f); entries.push({ name: q.filename, data: q.body }); }
  entries.push({ name: "README.txt", data: Buffer.from(`Aamantra keepsake archive\r\nInvitation link: ${shareUrlFor(slug)}\r\nVersion ${version.versionNo}, renderer ${version.rendererVersion}\r\n`) });
  await audit({ type: "USER", id: userId }, { action: "export.archive", targetType: "Celebration", targetId: celebrationId });
  return { body: zipStore(entries), contentType: "application/zip", filename: `${slug}-keepsake.zip` };
}
