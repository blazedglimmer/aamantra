"use server";
import { requireUser } from "@/src/modules/auth/session.ts";
import * as media from "@/src/modules/media/service.ts";
import { parseInput, PhotoMetaInput } from "@/src/modules/celebrations/schemas.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";

async function run<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try { const s = await requireUser(); return { ok: true, data: await fn(s.user.id) }; } catch (e) { return toActionError(e); }
}

export const setPhotoMetaAction = async (input: unknown) => run(async (u) => { const m = parseInput(PhotoMetaInput, input); await media.setPhotoMeta(u, m.assetId, { focal: m.focal, alt: m.alt }); });
export const setCoverAction = async (celebrationId: string, assetId: string | null) => run((u) => media.setCover(u, assetId, celebrationId));
export const reorderAction = async (celebrationId: string, ids: string[]) => run((u) => media.reorderGallery(u, celebrationId, Array.isArray(ids) ? ids.map(String) : []));
export const removePhotoAction = async (assetId: string) => run(async (u) => { await media.removePhoto(u, assetId); });
export const initiateUploadAction = async (celebrationId: string, declared: { size: number; type: string }) => run((u) => media.initiateUpload(u, String(celebrationId), { size: Number(declared?.size), type: String(declared?.type ?? "") }));
export const completeUploadAction = async (assetId: string) => run(async (u) => { const a = await media.completeUpload(u, String(assetId)); return { id: a.id, status: a.status, failureCode: a.failureCode }; });
