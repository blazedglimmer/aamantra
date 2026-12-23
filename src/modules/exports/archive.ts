// Keepsake archive (D46; MEDIA-AND-EXPORT §5): everything the family made, in one ZIP. Two phases, so no
// request has to render a whole set of files:
//   1. archivePlan() lists the files and says which exist; the page asks for the missing ones one at a
//      time (prepareArchiveFile), showing progress and offering a retry per file;
//   2. openArchive() streams a ZIP of files that already exist. It never renders.
// Works while the invitation is online or offline. Before the first publication there are no finished
// files, so the archive holds the content and photos only. Photos held by moderation are left out.
import "server-only";
import { db } from "../../lib/db.ts";
import { audit } from "../../lib/audit.ts";
import { AppError } from "../../lib/errors.ts";
import { enforce, POLICIES } from "../../lib/rate-limit.ts";
import { captureError } from "../../lib/observability.ts";
import type { ZipEntry } from "../../lib/zip.ts";
import { requireRole } from "../auth/access.ts";
import { loadCelebration, toSource } from "../celebrations/service.ts";
import { LOCALE_INFO, type Locale } from "../content/locales.ts";
import { readVariant } from "../media/service.ts";
import type { IDoc } from "../rendering/idoc.ts";
import { EXPORT_KINDS, EXPORT_LABEL, type ExportKind } from "./kinds.ts";
import { liveVersion, publishedExport, qrDownload, storedExport } from "./service.ts";

export type ArchiveFile = { kind: ExportKind; locale: Locale; label: string; ready: boolean };
export type ArchivePlan = { files: ArchiveFile[]; photos: number };

async function published(celebrationId: string) {
  const inv = await db().invitation.findUnique({ where: { celebrationId }, select: { status: true, liveVersionId: true } });
  if (inv?.status === "TAKEN_DOWN") throw new AppError("FORBIDDEN", "This invitation was taken down, so its files are not available.");
  return inv?.liveVersionId ? liveVersion(celebrationId) : null;
}
const photosOf = (celebrationId: string) => db().mediaAsset.findMany({ where: { celebrationId, status: "READY", removedAt: null }, orderBy: [{ isCover: "desc" }, { galleryOrder: "asc" }, { id: "asc" }], select: { id: true, isCover: true, alt: true } });

export async function archivePlan(userId: string, celebrationId: string): Promise<ArchivePlan> {
  await requireRole(userId, celebrationId);
  const live = await published(celebrationId);
  const files: ArchiveFile[] = [];
  if (live) for (const locale of (live.version.idoc as unknown as IDoc).locales) for (const kind of EXPORT_KINDS)
    files.push({ kind, locale, label: `${EXPORT_LABEL[kind]}, ${LOCALE_INFO[locale].label}`, ready: await storedExport(live.version.id, kind, locale, "exists") !== null });
  return { files, photos: (await photosOf(celebrationId)).length };
}

export async function prepareArchiveFile(userId: string, celebrationId: string, kind: ExportKind, locale: Locale) {
  await requireRole(userId, celebrationId);
  if (!(await published(celebrationId))) throw new AppError("PRECONDITION", "Publish the invitation first.");
  await publishedExport(userId, celebrationId, kind, locale, { count: false });
}

/** Checks everything first, then returns the entries lazily: one file in memory at a time. */
export async function openArchive(userId: string, celebrationId: string): Promise<{ filename: string; entries: AsyncGenerator<ZipEntry> }> {
  const plan = await archivePlan(userId, celebrationId);
  if (plan.files.some((f) => !f.ready)) throw new AppError("PRECONDITION", "Some files still have to be made. Go back and choose “Prepare the archive” again.");
  await enforce(POLICIES.archiveCelebration, celebrationId, "This archive has been downloaded many times in the last hour. Please try again later.");
  const live = await published(celebrationId);
  const photos = await photosOf(celebrationId);
  const source = toSource(await loadCelebration(celebrationId));
  await audit({ type: "USER", id: userId }, { action: "export.archive", targetType: "Celebration", targetId: celebrationId, meta: { files: plan.files.length, photos: photos.length } });

  async function* entries(): AsyncGenerator<ZipEntry> {
    const missing: string[] = [];
    if (live) {
      for (const f of plan.files) {
        const body = await storedExport(live.version.id, f.kind, f.locale, "body");
        const name = `invitation/${f.kind.toLowerCase().replace("_", "-")}-${f.locale}.${f.kind.startsWith("PDF") ? "pdf" : "png"}`;
        if (body) yield { name, data: body }; else missing.push(name);
      }
      for (const f of ["svg", "png"] as const) yield { name: `invitation/qr-code.${f}`, data: (await qrDownload(userId, celebrationId, f)).body };
    }
    const photoFiles: { file: string; cover: boolean; description: unknown }[] = [];
    const names = new Map<string, string>();
    for (const [i, p] of photos.entries()) {
      const v = await readVariant(p.id, "master").catch((e) => { captureError(e, { area: "storage", op: "archive.photo" }); return null; });
      const file = `photos/photo-${String(i + 1).padStart(2, "0")}.${({ "image/webp": "webp", "image/png": "png" } as Record<string, string>)[v?.contentType ?? ""] ?? "jpg"}`;
      if (!v) { missing.push(file); continue; }
      names.set(p.id, file);
      photoFiles.push({ file, cover: p.isCover, description: p.alt });
      yield { name: file, data: v.body };
    }
    // The family's own words, readable without Aamantra. Photo references become file names.
    const content = JSON.parse(JSON.stringify(source, (k, v) => (k === "photos" ? undefined : k === "photoId" ? names.get(v as string) ?? null : v)));
    yield { name: "content.json", data: Buffer.from(JSON.stringify({ format: "aamantra-archive@1", publishedVersion: live?.version.versionNo ?? null, celebration: content, photos: photoFiles }, null, 2)) };
    yield { name: "README.txt", data: Buffer.from([
      "Your Aamantra keepsake archive", "",
      live ? `invitation/   The finished invitation (published version ${live.version.versionNo}): print PDFs, images and the QR code` : "This invitation has not been published yet, so there are no finished files.",
      ...(live ? [`              Link: ${live.shareUrl}`] : []),
      ...(photoFiles.length ? ["photos/       Your photos at the highest resolution we keep"] : []),
      "content.json  Everything you typed, as last saved (may include edits made after publishing)",
      ...(missing.length ? ["", "These files could not be read and are missing. Please download the archive again:", ...missing.map((m) => `  ${m}`)] : []), "",
    ].join("\r\n")) };
  }
  return { filename: `${live?.slug ?? "invitation"}-keepsake.zip`, entries: entries() };
}
